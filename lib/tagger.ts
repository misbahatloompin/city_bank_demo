import type { TagAssignment, TagDefinition, TaggedItem } from "./types";

const BN_RANGE = /[\u0980-\u09FF]/;
const WORD_RE = /[A-Za-z0-9']+/g;

const sentimentLexicon = {
  positive: ["good", "great", "love", "excellent", "fast", "easy", "helpful", "thanks"],
  negative: ["bad", "poor", "terrible", "problem", "issue", "fail", "slow", "pending", "fraud", "scam"],
};

const heuristicMap: Record<string, string[]> = {
  "DX1.3": ["otp not received", "otp", "one time password", "login code"],
  "DX4.3": ["pending", "reversal", "money stuck", "stuck", "failed transfer"],
  "DX4.1": ["crash", "slow", "lag", "hang", "freeze"],
  "SB4.2": ["inbox", "dm", "message us", "pm"],
  "SB4.1": ["no response", "no reply", "ignored", "unanswered"],
  "DX6.3": ["case closed", "ticket closed", "sla", "not resolved"],
  "PS9.3": ["fee", "charge", "pricing"],
  "PS9.4": ["fraud", "scam", "unauthorized", "hack"],
  "DX5.1": ["security", "account locked", "blocked"],
  "SB2.1": ["how to", "guide", "tutorial"],
  "SB2.2": ["feature", "benefit", "offer"],
};

export function detectLanguage(text: string): "bn" | "en" | "mixed" {
  if (BN_RANGE.test(text)) {
    return WORD_RE.test(text) ? "mixed" : "bn";
  }
  return "en";
}

function matchRegex(text: string, pattern: string): boolean {
  if (!pattern) return false;
  try {
    const regex = new RegExp(pattern, "i");
    return regex.test(text);
  } catch {
    return false;
  }
}

function semanticMatch(tag: TagDefinition, text: string): boolean {
  const lowered = text.toLowerCase();
  const heuristics = heuristicMap[tag.tag_id] ?? [];
  if (heuristics.some((term) => lowered.includes(term))) {
    return true;
  }
  const words = tag.tag_name.toLowerCase().match(WORD_RE) ?? [];
  return words.some((word) => word.length > 3 && lowered.includes(word));
}

function resolveConflicts(candidates: TagDefinition[]): TagDefinition[] {
  const ids = new Set(candidates.map((tag) => tag.tag_id));
  return candidates.filter((tag) => {
    if (!tag.disambiguation_conflicts?.length) return true;
    const conflicts = tag.disambiguation_conflicts.filter((conflict) => ids.has(conflict));
    if (conflicts.length === 0) return true;
    if (tag.disambiguation_rule?.toLowerCase().includes("prefer")) {
      return true;
    }
    return conflicts.every((conflict) => tag.tag_id.length >= conflict.length);
  });
}

function applyOverrides(tagIds: string[], item: TaggedItem): string[] {
  const author = item.author_type;
  const sourceSet = item.source_set;
  const text = item.text.toLowerCase();
  if ((author === "brand" || sourceSet === "target_facebook_owned") && text.includes("maintenance")) {
    return ["SB3.1"];
  }
  if (text.includes("downtime") || text.includes("down")) {
    if (author === "brand") return ["SB3.1"];
    return ["DX4.2"];
  }
  if (text.includes("no update") || text.includes("lack of update")) {
    return ["DX6.2"];
  }
  if (author === "brand" && (text.includes("fraud") || text.includes("scam"))) {
    return ["SB2.3"];
  }
  if (author === "customer" && (text.includes("fraud") || text.includes("scam"))) {
    return ["PS9.4"];
  }
  return tagIds;
}

export function tagItem(
  item: TaggedItem,
  tags: TagDefinition[],
  maxTags = 4,
  mode: "strict_regex" | "hybrid_regex_semantic" = "hybrid_regex_semantic",
): TaggedItem {
  const text = item.text ?? "";
  const language = item.language_hint ?? detectLanguage(text);
  const candidates: { tag: TagDefinition; confidence: number; evidence: string; terms: string[] }[] = [];

  tags.forEach((tag) => {
    const matched = language === "bn" ? matchRegex(text, tag.synonyms_regex_bn) : matchRegex(text, tag.synonyms_regex_en);
    if (matched) {
      candidates.push({ tag, confidence: 0.85, evidence: "regex", terms: [tag.tag_id] });
      return;
    }
    if (mode === "hybrid_regex_semantic" && semanticMatch(tag, text)) {
      candidates.push({ tag, confidence: 0.65, evidence: "semantic", terms: [tag.tag_id] });
    }
  });

  const resolved = resolveConflicts(candidates.map((candidate) => candidate.tag));
  const resolvedIds = applyOverrides(resolved.map((tag) => tag.tag_id), item);
  const filtered = candidates.filter((candidate) => resolvedIds.includes(candidate.tag.tag_id));
  filtered.sort((a, b) => b.confidence - a.confidence);

  const evidenceTerms = Array.from(new Set(filtered.flatMap((candidate) => candidate.terms)));
  if (filtered.length > 1) {
    evidenceTerms.push("multiple_evidence");
  }
  const assignments: TagAssignment[] = filtered.slice(0, maxTags).map((candidate, index) => ({
    tag_id: candidate.tag.tag_id,
    role: index === 0 ? "primary" : "secondary",
    confidence: Math.min(candidate.confidence + (filtered.length > 1 ? 0.05 : 0), 0.95),
  }));

  return {
    ...item,
    language_hint: language,
    tags: assignments.length ? assignments : [{ tag_id: "UNSPECIFIED", role: "primary", confidence: 0.3 }],
    evidence: {
      matched_regex: filtered.filter((candidate) => candidate.evidence === "regex").map((candidate) => candidate.tag.tag_id),
      matched_terms: evidenceTerms,
    },
  };
}

export function tagItems(
  items: TaggedItem[],
  tags: TagDefinition[],
  maxTags = 4,
  mode: "strict_regex" | "hybrid_regex_semantic" = "hybrid_regex_semantic",
): TaggedItem[] {
  return items.map((item) => tagItem(item, tags, maxTags, mode));
}

export function inferSentiment(item: TaggedItem): TaggedItem["sentiment"] {
  if (item.rating !== null) {
    if (item.rating <= 2) return "negative";
    if (item.rating === 3) return "neutral";
    return "positive";
  }
  const lowered = item.text.toLowerCase();
  const positive = sentimentLexicon.positive.some((term) => lowered.includes(term));
  const negative = sentimentLexicon.negative.some((term) => lowered.includes(term));
  if (positive && !negative) return "positive";
  if (negative && !positive) return "negative";
  return "neutral";
}

export function inferSeverity(item: TaggedItem): TaggedItem["severity"] {
  const lowered = item.text.toLowerCase();
  if (["fraud", "unauthorized", "stuck", "locked", "blocked"].some((term) => lowered.includes(term))) {
    return "high";
  }
  if (["unable", "failed", "slow", "pending"].some((term) => lowered.includes(term))) {
    return "medium";
  }
  return "low";
}

export function inferJourneyStage(item: TaggedItem): TaggedItem["journey_stage"] {
  const tagIds = item.tags.map((tag) => tag.tag_id);
  if (tagIds.some((tag) => tag.startsWith("DX1"))) return "onboard";
  if (tagIds.some((tag) => tag.startsWith("DX6") || tag.startsWith("SB4"))) return "support_resolve";
  if (item.text.toLowerCase().includes("close") || item.text.toLowerCase().includes("uninstall")) return "exit_churn";
  return "use_transact";
}

export function inferIntent(item: TaggedItem): TaggedItem["intent"] {
  const text = item.text.toLowerCase();
  if (text.includes("?")) return "question";
  if (text.includes("feature") || text.includes("wish")) return "feature_request";
  if (text.includes("fraud") || text.includes("scam")) return "fraud_report";
  if (text.includes("fee") || text.includes("charge")) return "pricing_dispute";
  if (text.includes("compare")) return "comparison";
  if (text.includes("thanks") || text.includes("love")) return "praise";
  return "complaint";
}

export function enrichTags(items: TaggedItem[], tags: TagDefinition[], mode?: "strict_regex" | "hybrid_regex_semantic") {
  return tagItems(
    items.map((item) => ({
      ...item,
      sentiment: inferSentiment(item),
      severity: inferSeverity(item),
      journey_stage: "use_transact",
      intent: inferIntent(item),
      evidence: { matched_regex: [], matched_terms: [] },
      tags: [],
    })),
    tags,
    4,
    mode,
  ).map((item) => ({
    ...item,
    sentiment: inferSentiment(item),
    severity: inferSeverity(item),
    journey_stage: inferJourneyStage(item),
    intent: inferIntent(item),
  }));
}
