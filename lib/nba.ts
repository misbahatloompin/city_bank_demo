import type { TagDefinition, TaggedItem } from "./types";
import { engagementWeight, itemWeight, recencyWeight } from "./scoring";

const templateMap: Record<string, string> = {
  "DX1.3": "OTP/login reliability program",
  "DX4.3": "Pending/reversal transparency + auto-reconciliation",
  "DX4.1": "Crash/slow performance hardening",
  "SB4.1": "Social care SLA + escalation workflow",
  "SB4.2": "Social care SLA + escalation workflow",
  "DX6.3": "Social care SLA + escalation workflow",
  "PS9.3": "Fees transparency + proactive comms",
  "PS9.4": "Fraud response + security UX improvements",
  "DX5.1": "Fraud response + security UX improvements",
  "SB2.1": "Education content to reduce confusion + increase acquisition",
  "SB2.2": "Education content to reduce confusion + increase acquisition",
};

export interface NbaEntry {
  nba_id: string;
  title: string;
  objective: string[];
  primary_tags: string[];
  channels_impacted: string[];
  root_cause_hypothesis: string;
  recommended_actions: string[];
  metrics_to_track: string[];
  expected_impact: {
    PXS_lift_est: number;
    BXS_lift_est: number;
    churn_risk_reduction_est_pct: number;
  };
  effort: "low" | "medium" | "high";
  time_to_value: "short" | "mid" | "long";
  example_item_ids: string[];
  example_quotes: string[];
  rank_score: number;
}

function clusterImpact(items: TaggedItem[]) {
  const stats = new Map<string, { volume: number; severity: number; recency: number; engagement: number; negative: number }>();
  items.forEach((item) => {
    item.tags.forEach((tag) => {
      const entry = stats.get(tag.tag_id) ?? {
        volume: 0,
        severity: 0,
        recency: 0,
        engagement: 0,
        negative: 0,
      };
      entry.volume += 1;
      entry.severity += itemWeight(item);
      entry.recency += recencyWeight(item.timestamp_utc);
      entry.engagement += engagementWeight(item);
      if (item.sentiment === "negative") entry.negative += 1;
      stats.set(tag.tag_id, entry);
    });
  });
  return Array.from(stats.entries()).map(([tagId, entry]) => {
    const negativityRate = entry.negative / entry.volume;
    const impact = entry.volume * (entry.severity / entry.volume) * (entry.recency / entry.volume) * (entry.engagement / entry.volume) * negativityRate;
    return { tag_id: tagId, impact, negativityRate };
  });
}

export function generateNbas(
  items: TaggedItem[],
  tags: TagDefinition[],
  count: number,
  channels: string[],
): NbaEntry[] {
  const impacts = clusterImpact(items).sort((a, b) => b.impact - a.impact);
  const tagMap = new Map(tags.map((tag) => [tag.tag_id, tag]));

  const nbas = impacts.slice(0, count).map((impact, idx) => {
    const template = templateMap[impact.tag_id] ?? "Experience improvement initiative";
    const exampleItems = items.filter((item) => item.tags.some((tag) => tag.tag_id === impact.tag_id)).slice(0, 5);
    const pxsLift = Math.min(10, impact.impact);
    const bxsLift = Math.min(8, impact.impact * 0.6);
    const churnReduction = Math.min(30, impact.impact * 2);
    const rankScore = 0.5 * churnReduction + 0.3 * pxsLift + 0.2 * bxsLift;
    return {
      nba_id: `NBA-${idx + 1}`,
      title: template,
      objective: ["reduce churn", "improve product experience", "improve brand experience"],
      primary_tags: [impact.tag_id],
      channels_impacted: channels,
      root_cause_hypothesis: `Primary pain linked to ${tagMap.get(impact.tag_id)?.tag_name ?? impact.tag_id}.`,
      recommended_actions: [
        "Create cross-functional owner and weekly metrics review.",
        "Ship targeted fixes and update status in-app and on social.",
        "Monitor recovery in negative share and response SLA.",
      ],
      metrics_to_track: ["negative_share", "PXS", "BXS", "churn_risk_index"],
      expected_impact: {
        PXS_lift_est: Number(pxsLift.toFixed(2)),
        BXS_lift_est: Number(bxsLift.toFixed(2)),
        churn_risk_reduction_est_pct: Number(churnReduction.toFixed(2)),
      },
      effort: impact.impact > 8 ? "high" : impact.impact > 4 ? "medium" : "low",
      time_to_value: impact.impact > 8 ? "long" : impact.impact > 4 ? "mid" : "short",
      example_item_ids: exampleItems.map((item) => item.item_id),
      example_quotes: exampleItems.map((item) => item.text).slice(0, 3),
      rank_score: Number(rankScore.toFixed(2)),
    };
  });

  return nbas.sort((a, b) => b.rank_score - a.rank_score);
}
