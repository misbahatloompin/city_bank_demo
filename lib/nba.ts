import { TaggedItem, NbaAction } from './types';

const templates: Record<
  string,
  {
    title: string;
    objective: string[];
    actions: string[];
    metrics: string[];
    effort: 'low' | 'medium' | 'high';
    time_to_value: 'short' | 'mid' | 'long';
    root_cause_hypothesis: string;
  }
> = {
  'DX1.3': {
    title: 'OTP/login reliability program',
    objective: ['reduce churn', 'improve onboarding'],
    actions: ['Audit OTP delivery vendors', 'Add in-app OTP status visibility', 'Enable offline login fallback'],
    metrics: ['OTP success rate', 'Login failure rate', 'Onboarding drop-off'],
    effort: 'medium',
    time_to_value: 'mid',
    root_cause_hypothesis: 'OTP delivery reliability and latency create login friction.'
  },
  'DX4.3': {
    title: 'Pending/reversal transparency + auto-reconciliation',
    objective: ['reduce churn', 'improve trust'],
    actions: ['Expose pending transaction timeline', 'Automate reversal notifications', 'Add auto-reconciliation job'],
    metrics: ['Pending transaction SLA', 'Reversal resolution time', 'Complaint volume'],
    effort: 'high',
    time_to_value: 'long',
    root_cause_hypothesis: 'Delayed settlement visibility creates uncertainty.'
  },
  'DX4.1': {
    title: 'Crash/slow performance hardening',
    objective: ['improve product experience'],
    actions: ['Triage crash reports', 'Optimize heavy screens', 'Add client-side caching'],
    metrics: ['Crash-free sessions', 'Screen load time'],
    effort: 'medium',
    time_to_value: 'mid',
    root_cause_hypothesis: 'Performance regressions drive negative app reviews.'
  },
  'SB4.1': {
    title: 'Social care SLA + escalation workflow',
    objective: ['reduce churn', 'protect brand'],
    actions: ['Define 2h response SLA', 'Create escalation playbook', 'Staff peak hours'],
    metrics: ['Response time', 'Resolution rate'],
    effort: 'medium',
    time_to_value: 'short',
    root_cause_hypothesis: 'Delayed support replies amplify dissatisfaction.'
  },
  'SB4.2': {
    title: 'Social care SLA + escalation workflow',
    objective: ['reduce churn', 'protect brand'],
    actions: ['Monitor inbox queue', 'Standardize reply templates', 'Create escalation playbook'],
    metrics: ['Inbox response time', 'Resolution rate'],
    effort: 'medium',
    time_to_value: 'short',
    root_cause_hypothesis: 'DM backlog leads to unresolved complaints.'
  },
  'DX6.3': {
    title: 'Social care SLA + escalation workflow',
    objective: ['reduce churn', 'protect brand'],
    actions: ['Improve status updates', 'Train support on issue triage'],
    metrics: ['Update frequency', 'Ticket closure rate'],
    effort: 'low',
    time_to_value: 'short',
    root_cause_hypothesis: 'Customers lack proactive updates during issues.'
  },
  'PS9.3': {
    title: 'Fees transparency + proactive comms',
    objective: ['reduce churn', 'improve trust'],
    actions: ['Publish fee explainer', 'Push fee alerts before charge', 'Add fee calculator'],
    metrics: ['Fee dispute rate', 'Fee-related sentiment'],
    effort: 'low',
    time_to_value: 'short',
    root_cause_hypothesis: 'Unexpected fees drive negative sentiment.'
  },
  'PS9.4': {
    title: 'Fraud response + security UX improvements',
    objective: ['reduce churn', 'protect brand'],
    actions: ['Add instant card freeze', 'Improve fraud dispute flow', 'Security education posts'],
    metrics: ['Fraud report resolution time', 'Security sentiment'],
    effort: 'high',
    time_to_value: 'mid',
    root_cause_hypothesis: 'Security incidents harm trust and retention.'
  },
  'DX5.1': {
    title: 'Fraud response + security UX improvements',
    objective: ['reduce churn', 'protect brand'],
    actions: ['Add MFA options', 'Enhance login alerts', 'Fraud education content'],
    metrics: ['Security incident rate', 'Login success rate'],
    effort: 'medium',
    time_to_value: 'mid',
    root_cause_hypothesis: 'Authentication gaps create vulnerability perception.'
  },
  'SB2.1': {
    title: 'Education content to reduce confusion + increase acquisition',
    objective: ['acquire customers', 'improve brand'],
    actions: ['Publish onboarding videos', 'Create FAQ series', 'Highlight features weekly'],
    metrics: ['Content engagement', 'Feature adoption'],
    effort: 'low',
    time_to_value: 'short',
    root_cause_hypothesis: 'Prospects need clearer product understanding.'
  },
  'SB2.2': {
    title: 'Education content to reduce confusion + increase acquisition',
    objective: ['acquire customers', 'improve brand'],
    actions: ['Run product webinars', 'Clarify eligibility', 'Promote success stories'],
    metrics: ['Lead conversion rate', 'Engagement rate'],
    effort: 'low',
    time_to_value: 'short',
    root_cause_hypothesis: 'Unclear positioning reduces acquisition.'
  }
};

const estimateLift = (impact: number) => Math.min(15, Math.round(impact / 10));

export const generateNbas = (items: TaggedItem[]): NbaAction[] => {
  const clusters = new Map<
    string,
    { count: number; severity: number; recency: number; engagement: number; negative: number; examples: TaggedItem[] }
  >();

  items.forEach((item) => {
    const key = item.primary_tag_id;
    const entry = clusters.get(key) ?? {
      count: 0,
      severity: 0,
      recency: 0,
      engagement: 0,
      negative: 0,
      examples: []
    };
    entry.count += 1;
    entry.severity += item.severity === 'high' ? 2 : item.severity === 'medium' ? 1.5 : 1;
    entry.recency += item.timestamp_utc ? Math.exp(-(Date.now() - new Date(item.timestamp_utc).getTime()) / (1000 * 60 * 60 * 24 * 30)) : 0.5;
    const engagementTotal = (item.engagement?.likes ?? 0) + (item.engagement?.comments ?? 0) + (item.engagement?.shares ?? 0);
    entry.engagement += 1 + Math.log(1 + engagementTotal);
    entry.negative += item.sentiment === 'negative' ? 1 : 0;
    if (entry.examples.length < 5) entry.examples.push(item);
    clusters.set(key, entry);
  });

  const actions: NbaAction[] = [];

  clusters.forEach((cluster, tagId) => {
    const template = templates[tagId];
    if (!template) return;
    const negativityRate = cluster.negative / cluster.count;
    const impact = cluster.count * (cluster.severity / cluster.count) * (cluster.recency / cluster.count) * (cluster.engagement / cluster.count) * negativityRate;
    const PXS_lift_est = estimateLift(impact);
    const BXS_lift_est = estimateLift(impact * 0.7);
    const churn_reduction_est = Math.min(30, Math.round(impact));
    const score = Math.min(100, 0.5 * churn_reduction_est + 0.3 * PXS_lift_est + 0.2 * BXS_lift_est);

    actions.push({
      nba_id: `NBA-${tagId}`,
      title: template.title,
      objective: template.objective,
      primary_tags: [tagId],
      channels_impacted: Array.from(new Set(cluster.examples.map((item) => item.channel))),
      root_cause_hypothesis: template.root_cause_hypothesis,
      recommended_actions: template.actions,
      metrics_to_track: template.metrics,
      expected_impact: {
        PXS_lift_est,
        BXS_lift_est,
        churn_risk_reduction_est_pct: churn_reduction_est
      },
      effort: template.effort,
      time_to_value: template.time_to_value,
      example_item_ids: cluster.examples.map((item) => item.item_id).slice(0, 5),
      example_quotes: cluster.examples.map((item) => item.text.slice(0, 140)).slice(0, 3),
      score
    });
  });

  return actions.sort((a, b) => b.score - a.score).slice(0, 10);
};
