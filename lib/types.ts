export type SourceSet =
  | 'target_reviews'
  | 'competitor_reviews'
  | 'target_facebook_owned'
  | 'facebook_earned';

export type Channel = 'google_play' | 'apple_app_store' | 'facebook_owned' | 'facebook_earned';

export type CanonicalItem = {
  item_id: string;
  bank: string;
  source_set: SourceSet;
  channel: Channel;
  touchpoint: string;
  timestamp_utc: string | null;
  text: string;
  rating: number | null;
  engagement: { likes: number; comments: number; shares: number } | null;
  language_hint: 'bn' | 'en' | 'mixed' | null;
  permalink: string | null;
  author_type: 'customer' | 'brand' | 'unknown' | null;
  raw_metadata: Record<string, unknown> | null;
};

export type TagDictionary = {
  tags: TagDefinition[];
  version?: string;
};

export type TagDefinition = {
  theme_id: string;
  category_id: string;
  tag_id: string;
  tag_name: string;
  synonyms_regex_en?: string;
  synonyms_regex_bn?: string;
  disambiguation_conflicts?: string[];
  disambiguation_rule?: string;
  group_product_experience?: boolean;
  group_brand_experience?: boolean;
  group_churn_risk?: boolean;
  group_acquisition_opportunity?: boolean;
};

export type TagEvidence = {
  matched_regex: string[];
  matched_terms: string[];
  disambiguation_rule?: string;
  heuristic?: string;
};

export type TaggedItem = CanonicalItem & {
  primary_tag_id: string;
  secondary_tag_ids: string[];
  tag_confidence: Record<string, number>;
  sentiment: 'positive' | 'neutral' | 'negative';
  severity: 'low' | 'medium' | 'high';
  journey_stage: 'discover' | 'onboard' | 'use_transact' | 'support_resolve' | 'renew_upgrade' | 'exit_churn';
  intent:
    | 'praise'
    | 'complaint'
    | 'question'
    | 'feature_request'
    | 'fraud_report'
    | 'pricing_dispute'
    | 'comparison'
    | 'how_to_help';
  evidence: Record<string, TagEvidence>;
};

export type ScoreByChannel = {
  channel: Channel;
  pxs: number;
  bxs: number;
  weight: number;
};

export type ScoreSummary = {
  bank: string;
  overall: { pxs: number; bxs: number; churnIndex: number };
  byChannel: ScoreByChannel[];
  ratingIndex?: number | null;
  combinedAppScore?: number | null;
  diagnostics: Record<string, unknown>;
};

export type NbaAction = {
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
  effort: 'low' | 'medium' | 'high';
  time_to_value: 'short' | 'mid' | 'long';
  example_item_ids: string[];
  example_quotes: string[];
  score: number;
};
