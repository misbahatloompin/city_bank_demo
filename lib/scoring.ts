import type { TagDefinition, TaggedItem } from "./types";

const sentimentValue = {
  positive: 1,
  neutral: 0,
  negative: -1,
} as const;

const severityWeight = {
  low: 1.0,
  medium: 1.5,
  high: 2.0,
} as const;

export function recencyWeight(timestamp: string | null): number {
  if (!timestamp) return 0.5;
  const ts = new Date(timestamp);
  const ageDays = (Date.now() - ts.getTime()) / (1000 * 60 * 60 * 24);
  return Math.exp(-ageDays / 30);
}

export function engagementWeight(item: TaggedItem): number {
  if (item.channel === "facebook_owned" || item.channel === "facebook_earned") {
    const total = (item.engagement?.likes ?? 0) + (item.engagement?.comments ?? 0) + (item.engagement?.shares ?? 0);
    return 1 + Math.log(1 + total);
  }
  return 1;
}

export function itemWeight(item: TaggedItem): number {
  return severityWeight[item.severity] * recencyWeight(item.timestamp_utc) * engagementWeight(item);
}

function splitShares(item: TaggedItem, tags: TagDefinition[]) {
  const tagMap = new Map(tags.map((tag) => [tag.tag_id, tag]));
  const productTags = item.tags.filter((tag) => tagMap.get(tag.tag_id)?.group_product_experience);
  const brandTags = item.tags.filter((tag) => tagMap.get(tag.tag_id)?.group_brand_experience);
  const total = productTags.length + brandTags.length;
  if (total === 0) {
    return { productShare: 0, brandShare: 0 };
  }
  if (productTags.length && !brandTags.length) return { productShare: 1, brandShare: 0 };
  if (brandTags.length && !productTags.length) return { productShare: 0, brandShare: 1 };
  return {
    productShare: productTags.length / total,
    brandShare: brandTags.length / total,
  };
}

export function computeScoresByBank(items: TaggedItem[], tags: TagDefinition[]) {
  const byBank = new Map<string, TaggedItem[]>();
  items.forEach((item) => {
    const list = byBank.get(item.bank) ?? [];
    list.push(item);
    byBank.set(item.bank, list);
  });

  const result: Record<string, { pxs: number; bxs: number; weight: number }> = {};

  byBank.forEach((bankItems, bank) => {
    let productSum = 0;
    let productWeight = 0;
    let brandSum = 0;
    let brandWeight = 0;
    bankItems.forEach((item) => {
      const weight = itemWeight(item);
      const { productShare, brandShare } = splitShares(item, tags);
      productSum += sentimentValue[item.sentiment] * weight * productShare;
      productWeight += weight * productShare;
      brandSum += sentimentValue[item.sentiment] * weight * brandShare;
      brandWeight += weight * brandShare;
    });
    const rawProduct = productWeight ? productSum / productWeight : 0;
    const rawBrand = brandWeight ? brandSum / brandWeight : 0;
    result[bank] = {
      pxs: (rawProduct + 1) * 50,
      bxs: (rawBrand + 1) * 50,
      weight: productWeight + brandWeight,
    };
  });

  return result;
}

export function ratingIndex(items: TaggedItem[]): number | null {
  const ratings = items.map((item) => item.rating).filter((rating): rating is number => rating !== null);
  if (!ratings.length) return null;
  const avg = ratings.reduce((sum, rating) => sum + rating, 0) / ratings.length;
  return ((avg - 1) / 4) * 100;
}

export function combinedAppScore(pxs: number, ratingIdx: number | null): number | null {
  if (ratingIdx === null) return null;
  return 0.6 * ratingIdx + 0.4 * pxs;
}

export function churnRiskIndex(items: TaggedItem[], tags: TagDefinition[]): number {
  const tagMap = new Map(tags.map((tag) => [tag.tag_id, tag]));
  const risky = items.filter(
    (item) =>
      item.sentiment === "negative" &&
      ["medium", "high"].includes(item.severity) &&
      item.tags.some((tag) => tagMap.get(tag.tag_id)?.group_churn_risk),
  );
  return items.length ? risky.length / items.length : 0;
}

export function negativeDrivers(items: TaggedItem[], tags: TagDefinition[]) {
  const tagMap = new Map(tags.map((tag) => [tag.tag_id, tag]));
  const buckets = new Map<string, { count: number; sev: number; rec: number; eng: number; neg: number }>();
  items.forEach((item) => {
    const weight = itemWeight(item);
    const rec = recencyWeight(item.timestamp_utc);
    const eng = engagementWeight(item);
    item.tags.forEach((tag) => {
      const entry = buckets.get(tag.tag_id) ?? { count: 0, sev: 0, rec: 0, eng: 0, neg: 0 };
      entry.count += 1;
      entry.sev += severityWeight[item.severity];
      entry.rec += rec;
      entry.eng += eng;
      if (item.sentiment === "negative") entry.neg += 1;
      buckets.set(tag.tag_id, entry);
    });
  });
  return Array.from(buckets.entries()).map(([tagId, stats]) => ({
    tag_id: tagId,
    tag_name: tagMap.get(tagId)?.tag_name ?? tagId,
    score: stats.neg * (stats.sev / stats.count) * (stats.rec / stats.count) * (stats.eng / stats.count),
  }));
}
