import { CanonicalItem, TagDictionary, TagEvidence, TaggedItem, TagDefinition } from './types';

const sentimentLexicon = {
  positive: ['love', 'great', 'excellent', 'fast', 'easy', 'helpful', 'smooth', 'awesome', 'good', 'nice'],
  negative: ['hate', 'bad', 'poor', 'slow', 'terrible', 'crash', 'error', 'issue', 'problem', 'worst', 'unusable']
};

const heuristicMap: Array<{ pattern: RegExp; tag_id: string; evidence: string }> = [
  { pattern: /otp|one time password|login code/i, tag_id: 'DX1.3', evidence: 'OTP/login issue' },
  { pattern: /pending|reversal|reversed|stuck|failed transfer|money stuck/i, tag_id: 'DX4.3', evidence: 'Pending/reversal' },
  { pattern: /inbox|dm|direct message|message us/i, tag_id: 'SB4.2', evidence: 'Inbox/DM support' },
  { pattern: /crash|freeze|lag|slow/i, tag_id: 'DX4.1', evidence: 'App performance' },
  { pattern: /fraud|scam|unauthorized/i, tag_id: 'PS9.4', evidence: 'Fraud report' }
];

const severityHighPatterns = /fraud|unauthorized|money stuck|stuck|pending|reversal|account locked|hacked/i;
const severityMediumPatterns = /cannot|unable|failed|not working|issue|problem|crash|error/i;

const intentPatterns = {
  praise: /thanks|love|great|awesome|good/i,
  complaint: /complain|worst|bad|hate|terrible|not working|issue/i,
  question: /\?$/,
  feature_request: /should add|feature request|wish|please add/i,
  fraud_report: /fraud|scam|unauthorized|hacked/i,
  pricing_dispute: /fee|charge|pricing|cost/i,
  comparison: /better than|worse than|compare/i,
  how_to_help: /how do i|help|support/i
};

const journeyStageMap: Array<{ pattern: RegExp; stage: TaggedItem['journey_stage'] }> = [
  { pattern: /signup|register|otp|login/i, stage: 'onboard' },
  { pattern: /support|inbox|dm|help/i, stage: 'support_resolve' },
  { pattern: /uninstall|close account|delete/i, stage: 'exit_churn' }
];

const tagSpecificOverrides = (
  item: CanonicalItem,
  candidateTags: TagDefinition[]
): TagDefinition[] => {
  const lowerText = item.text.toLowerCase();
  if ((item.author_type === 'brand' || item.source_set === 'target_facebook_owned') && /downtime|maintenance/i.test(lowerText)) {
    return candidateTags.filter((tag) => tag.tag_id === 'SB3.1');
  }
  if (/downtime|maintenance/i.test(lowerText)) {
    return candidateTags.filter((tag) => tag.tag_id === 'DX4.2');
  }
  if (/update|release/i.test(lowerText) && /not enough|lack|quality/i.test(lowerText)) {
    return candidateTags.filter((tag) => tag.tag_id === 'DX6.2');
  }
  if (item.author_type === 'brand' && /fraud|scam|security/i.test(lowerText)) {
    return candidateTags.filter((tag) => tag.tag_id === 'SB2.3');
  }
  if (item.author_type !== 'brand' && /fraud|scam|unauthorized/i.test(lowerText)) {
    return candidateTags.filter((tag) => tag.tag_id === 'PS9.4');
  }
  return candidateTags;
};

const resolveDisambiguation = (candidateTags: TagDefinition[], text: string): TagDefinition[] => {
  const resolved = [...candidateTags];
  candidateTags.forEach((tag) => {
    if (!tag.disambiguation_conflicts || !tag.disambiguation_rule) return;
    const conflict = candidateTags.find((other) =>
      tag.disambiguation_conflicts?.includes(other.tag_id)
    );
    if (conflict) {
      if (new RegExp(tag.disambiguation_rule, 'i').test(text)) {
        const index = resolved.findIndex((item) => item.tag_id === conflict.tag_id);
        if (index >= 0) resolved.splice(index, 1);
      }
    }
  });
  return resolved;
};

const computeSentiment = (text: string, rating: number | null): TaggedItem['sentiment'] => {
  if (rating !== null) {
    if (rating <= 2) return 'negative';
    if (rating === 3) return 'neutral';
    if (rating >= 4) return 'positive';
  }
  const lower = text.toLowerCase();
  const positive = sentimentLexicon.positive.some((term) => lower.includes(term));
  const negative = sentimentLexicon.negative.some((term) => lower.includes(term));
  if (positive && !negative) return 'positive';
  if (negative && !positive) return 'negative';
  return 'neutral';
};

const computeSeverity = (text: string): TaggedItem['severity'] => {
  if (severityHighPatterns.test(text)) return 'high';
  if (severityMediumPatterns.test(text)) return 'medium';
  return 'low';
};

const computeJourneyStage = (text: string, primaryTag: string): TaggedItem['journey_stage'] => {
  for (const entry of journeyStageMap) {
    if (entry.pattern.test(text)) return entry.stage;
  }
  if (primaryTag.startsWith('DX1')) return 'onboard';
  if (primaryTag.startsWith('DX6') || primaryTag.startsWith('SB4')) return 'support_resolve';
  if (/uninstall|close/i.test(text)) return 'exit_churn';
  return 'use_transact';
};

const computeIntent = (text: string): TaggedItem['intent'] => {
  const lower = text.toLowerCase();
  const entry = Object.entries(intentPatterns).find(([, pattern]) => pattern.test(lower));
  return (entry?.[0] as TaggedItem['intent']) ?? 'complaint';
};

const scoreConfidence = (base: number, extraEvidence: number): number => {
  return Math.min(0.95, base + Math.min(extraEvidence, 0.1));
};

export const tagItems = (items: CanonicalItem[], dictionary: TagDictionary): TaggedItem[] => {
  const tags = dictionary.tags;

  return items.map((item) => {
    const lowerText = item.text.toLowerCase();
    const candidateTags: TagDefinition[] = [];
    const evidence: Record<string, TagEvidence> = {};

    tags.forEach((tag) => {
      const matchedRegex: string[] = [];
      const matchedTerms: string[] = [];
      const regexList = [tag.synonyms_regex_en, tag.synonyms_regex_bn].filter(Boolean) as string[];
      regexList.forEach((regexSource) => {
        try {
          const regex = new RegExp(regexSource, 'i');
          if (regex.test(lowerText)) {
            matchedRegex.push(regexSource);
            matchedTerms.push(regexSource);
          }
        } catch {
          return;
        }
      });
      if (matchedRegex.length > 0) {
        candidateTags.push(tag);
        evidence[tag.tag_id] = { matched_regex: matchedRegex, matched_terms: matchedTerms };
      }
    });

    if (candidateTags.length === 0) {
      heuristicMap.forEach((entry) => {
        if (entry.pattern.test(lowerText)) {
          const tag = tags.find((tag) => tag.tag_id === entry.tag_id);
          if (tag) {
            candidateTags.push(tag);
            evidence[tag.tag_id] = {
              matched_regex: [],
              matched_terms: [entry.evidence],
              heuristic: entry.evidence
            };
          }
        }
      });
    }

    const overridden = tagSpecificOverrides(item, candidateTags);
    const resolved = resolveDisambiguation(overridden, lowerText);

    const primary = resolved[0] ?? tags[0];
    const secondary = resolved.slice(1, 4).map((tag) => tag.tag_id);

    const tagConfidence: Record<string, number> = {};
    resolved.forEach((tag) => {
      const base = evidence[tag.tag_id]?.heuristic ? 0.65 : 0.85;
      const extraEvidence = evidence[tag.tag_id]?.matched_terms.length ? 0.05 : 0;
      tagConfidence[tag.tag_id] = scoreConfidence(base, extraEvidence);
    });

    const sentiment = computeSentiment(lowerText, item.rating);
    const severity = computeSeverity(lowerText);
    const journeyStage = computeJourneyStage(lowerText, primary.tag_id);
    const intent = computeIntent(lowerText);

    return {
      ...item,
      primary_tag_id: primary.tag_id,
      secondary_tag_ids: secondary,
      tag_confidence: tagConfidence,
      sentiment,
      severity,
      journey_stage: journeyStage,
      intent,
      evidence
    };
  });
};
