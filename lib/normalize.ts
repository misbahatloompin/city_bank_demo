import Papa from 'papaparse';
import { z } from 'zod';
import { CanonicalItem, Channel, SourceSet } from './types';

const engagementSchema = z
  .object({
    likes: z.number().optional().default(0),
    comments: z.number().optional().default(0),
    shares: z.number().optional().default(0)
  })
  .transform((val) => ({
    likes: Number(val.likes ?? 0),
    comments: Number(val.comments ?? 0),
    shares: Number(val.shares ?? 0)
  }));

const canonicalSchema = z.object({
  item_id: z.string(),
  bank: z.string(),
  source_set: z.enum(['target_reviews', 'competitor_reviews', 'target_facebook_owned', 'facebook_earned']),
  channel: z.enum(['google_play', 'apple_app_store', 'facebook_owned', 'facebook_earned']),
  touchpoint: z.string(),
  timestamp_utc: z.string().nullable(),
  text: z.string(),
  rating: z.number().nullable(),
  engagement: engagementSchema.nullable(),
  language_hint: z.enum(['bn', 'en', 'mixed']).nullable(),
  permalink: z.string().nullable(),
  author_type: z.enum(['customer', 'brand', 'unknown']).nullable(),
  raw_metadata: z.record(z.unknown()).nullable()
});

const csvColumnMap: Record<string, keyof CanonicalItem> = {
  item_id: 'item_id',
  bank: 'bank',
  source_set: 'source_set',
  channel: 'channel',
  touchpoint: 'touchpoint',
  timestamp_utc: 'timestamp_utc',
  text: 'text',
  rating: 'rating',
  likes: 'engagement',
  comments: 'engagement',
  shares: 'engagement',
  language_hint: 'language_hint',
  permalink: 'permalink',
  author_type: 'author_type'
};

const toEngagement = (row: Record<string, unknown>): CanonicalItem['engagement'] => {
  const likes = Number(row.likes ?? row.like_count ?? 0);
  const comments = Number(row.comments ?? row.comment_count ?? 0);
  const shares = Number(row.shares ?? row.share_count ?? 0);
  if (Number.isNaN(likes) && Number.isNaN(comments) && Number.isNaN(shares)) {
    return null;
  }
  return { likes: Number(likes) || 0, comments: Number(comments) || 0, shares: Number(shares) || 0 };
};

const normalizeRow = (
  row: Record<string, unknown>,
  defaults: {
    source_set: SourceSet;
    channel: Channel;
    bank: string;
    touchpoint: string;
  },
  index: number
): CanonicalItem => {
  const rawMetadata: Record<string, unknown> = { ...row };
  const mapped: Partial<CanonicalItem> = {};

  Object.entries(row).forEach(([key, value]) => {
    const normalizedKey = key.trim().toLowerCase();
    const target = csvColumnMap[normalizedKey];
    if (!target) return;
    if (target === 'engagement') return;
    (mapped as Record<string, unknown>)[target] = value;
  });

  const itemId = String(mapped.item_id ?? row.id ?? row.review_id ?? `${defaults.source_set}-${index}`);
  const ratingValue = mapped.rating ?? row.score ?? row.stars;
  const rating = ratingValue === undefined || ratingValue === null || ratingValue === '' ? null : Number(ratingValue);
  const languageHintRaw = String(mapped.language_hint ?? row.language ?? '').toLowerCase();
  const languageHint = languageHintRaw.includes('bn')
    ? 'bn'
    : languageHintRaw.includes('en')
      ? 'en'
      : languageHintRaw.includes('mix')
        ? 'mixed'
        : null;

  return canonicalSchema.parse({
    item_id: itemId,
    bank: String(mapped.bank ?? defaults.bank),
    source_set: String(mapped.source_set ?? defaults.source_set),
    channel: String(mapped.channel ?? defaults.channel),
    touchpoint: String(mapped.touchpoint ?? defaults.touchpoint),
    timestamp_utc: mapped.timestamp_utc ? new Date(String(mapped.timestamp_utc)).toISOString() : null,
    text: String(mapped.text ?? row.body ?? row.review ?? row.message ?? ''),
    rating,
    engagement: toEngagement(row),
    language_hint: languageHint,
    permalink: mapped.permalink ? String(mapped.permalink) : (row.permalink ? String(row.permalink) : null),
    author_type: mapped.author_type
      ? (String(mapped.author_type) as CanonicalItem['author_type'])
      : row.author_type
        ? (String(row.author_type) as CanonicalItem['author_type'])
        : null,
    raw_metadata: rawMetadata
  });
};

export const parseDataset = (
  fileContent: string,
  defaults: {
    source_set: SourceSet;
    channel: Channel;
    bank: string;
    touchpoint: string;
  }
): CanonicalItem[] => {
  const trimmed = fileContent.trim();
  const items: CanonicalItem[] = [];
  if (trimmed.startsWith('[')) {
    const parsed = JSON.parse(trimmed) as Record<string, unknown>[];
    parsed.forEach((row, index) => {
      items.push(normalizeRow(row, defaults, index));
    });
  } else {
    const parsed = Papa.parse<Record<string, unknown>>(trimmed, { header: true, skipEmptyLines: true });
    parsed.data.forEach((row, index) => {
      items.push(normalizeRow(row, defaults, index));
    });
  }
  return items;
};
