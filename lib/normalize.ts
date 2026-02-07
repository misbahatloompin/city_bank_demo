import { z } from "zod";
import type { Channel, NormalizedItem, SourceSet } from "./types";

const engagementSchema = z.object({
  likes: z.coerce.number().default(0),
  comments: z.coerce.number().default(0),
  shares: z.coerce.number().default(0),
});

const normalizedSchema = z.object({
  item_id: z.string(),
  bank: z.string(),
  source_set: z.string(),
  channel: z.string(),
  touchpoint: z.string(),
  timestamp_utc: z.string().nullable(),
  text: z.string(),
  rating: z.number().nullable(),
  engagement: engagementSchema.nullable(),
  language_hint: z.string().nullable(),
  permalink: z.string().nullable(),
  author_type: z.string().nullable(),
  raw_metadata: z.record(z.unknown()).nullable(),
});

export interface NormalizeOptions {
  bank: string;
  sourceSet: SourceSet;
  channel: Channel;
  defaultTouchpoint: string;
}

export function parseJsonArray(raw: string): unknown[] {
  const parsed = JSON.parse(raw);
  if (Array.isArray(parsed)) {
    return parsed;
  }
  if (parsed && typeof parsed === "object" && Array.isArray((parsed as { items?: unknown[] }).items)) {
    return (parsed as { items: unknown[] }).items;
  }
  throw new Error("JSON must be an array or contain an items[] field.");
}

export function parseCsv(raw: string): Record<string, string>[] {
  const lines = raw.trim().split(/\r?\n/);
  const header = lines.shift();
  if (!header) {
    return [];
  }
  const headers = header.split(",").map((value) => value.trim());
  return lines.map((line) => {
    const values = line.split(",").map((value) => value.trim());
    return headers.reduce<Record<string, string>>((acc, key, idx) => {
      acc[key] = values[idx] ?? "";
      return acc;
    }, {});
  });
}

export function normalizeItems(rawItems: unknown[], options: NormalizeOptions): NormalizedItem[] {
  return rawItems.map((item, index) => {
    const record = item as Record<string, unknown>;
    const timestamp =
      (record.timestamp_utc as string) ||
      (record.timestamp as string) ||
      (record.date as string) ||
      null;
    const engagement = record.engagement
      ? engagementSchema.parse(record.engagement)
      : record.likes || record.comments || record.shares
        ? engagementSchema.parse({
            likes: record.likes ?? 0,
            comments: record.comments ?? 0,
            shares: record.shares ?? 0,
          })
        : null;

    const normalized: NormalizedItem = {
      item_id: String(record.item_id ?? record.id ?? `${options.sourceSet}-${options.bank}-${index}`),
      bank: String(record.bank ?? options.bank),
      source_set: options.sourceSet,
      channel: (record.channel as Channel) ?? options.channel,
      touchpoint: String(record.touchpoint ?? options.defaultTouchpoint),
      timestamp_utc: timestamp,
      text: String(record.text ?? record.review ?? record.message ?? ""),
      rating: record.rating ? Number(record.rating) : null,
      engagement,
      language_hint: (record.language_hint as string) ?? null,
      permalink: (record.permalink as string) ?? (record.url as string) ?? null,
      author_type: (record.author_type as string) ?? null,
      raw_metadata: record.raw_metadata ? (record.raw_metadata as Record<string, unknown>) : record,
    };

    return normalizedSchema.parse(normalized) as NormalizedItem;
  });
}
