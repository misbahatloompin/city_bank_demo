export type SourceSet =
  | "target_reviews"
  | "competitor_reviews"
  | "target_facebook_owned"
  | "facebook_earned";

export type Channel = "google_play" | "apple_app_store" | "facebook_owned" | "facebook_earned";

export type LanguageHint = "bn" | "en" | "mixed" | null;

export type AuthorType = "customer" | "brand" | "unknown" | null;

export interface NormalizedItem {
  item_id: string;
  bank: string;
  source_set: SourceSet;
  channel: Channel;
  touchpoint: string;
  timestamp_utc: string | null;
  text: string;
  rating: number | null;
  engagement: { likes: number; comments: number; shares: number } | null;
  language_hint: LanguageHint;
  permalink: string | null;
  author_type: AuthorType;
  raw_metadata: Record<string, unknown> | null;
}

export interface TagDefinition {
  theme_id: string;
  category_id: string;
  tag_id: string;
  tag_name: string;
  synonyms_regex_en: string;
  synonyms_regex_bn: string;
  disambiguation_conflicts: string[];
  disambiguation_rule: string;
  group_product_experience: boolean;
  group_brand_experience: boolean;
  group_churn_risk: boolean;
  group_acquisition_opportunity: boolean;
}

export interface TagAssignment {
  tag_id: string;
  role: "primary" | "secondary";
  confidence: number;
}

export interface TaggedItem extends NormalizedItem {
  tags: TagAssignment[];
  sentiment: "positive" | "neutral" | "negative";
  severity: "low" | "medium" | "high";
  journey_stage: "discover" | "onboard" | "use_transact" | "support_resolve" | "renew_upgrade" | "exit_churn";
  intent:
    | "praise"
    | "complaint"
    | "question"
    | "feature_request"
    | "fraud_report"
    | "pricing_dispute"
    | "comparison"
    | "how_to_help";
  evidence: {
    matched_regex: string[];
    matched_terms: string[];
  };
}

export interface PipelineParams {
  targetBank: string;
  competitorBanks: string[];
  timeWindow?: { start: string; end: string } | { lastDays: number };
  channels?: Channel[];
}
