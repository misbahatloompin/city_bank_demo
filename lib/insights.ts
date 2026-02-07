import type { TagDefinition, TaggedItem } from "./types";
import { engagementWeight, negativeDrivers, recencyWeight } from "./scoring";

export function ratingsDistribution(items: TaggedItem[]) {
  const dist = new Map<number, number>();
  items.forEach((item) => {
    if (item.rating === null) return;
    const rating = Math.round(item.rating);
    dist.set(rating, (dist.get(rating) ?? 0) + 1);
  });
  return Array.from({ length: 5 }).map((_, idx) => ({
    rating: idx + 1,
    count: dist.get(idx + 1) ?? 0,
  }));
}

export function weeklyTrend(items: TaggedItem[]) {
  const buckets = new Map<string, number>();
  items.forEach((item) => {
    if (!item.timestamp_utc) return;
    const date = new Date(item.timestamp_utc);
    const year = date.getUTCFullYear();
    const week = Math.ceil((date.getUTCDate() + 6 - date.getUTCDay()) / 7);
    const key = `${year}-W${String(week).padStart(2, "0")}`;
    buckets.set(key, (buckets.get(key) ?? 0) + 1);
  });
  return Array.from(buckets.entries()).map(([week, count]) => ({ week, count }));
}

export function tagLeaderboard(items: TaggedItem[], tags: TagDefinition[]) {
  const tagMap = new Map(tags.map((tag) => [tag.tag_id, tag]));
  const counts = new Map<string, { count: number; negative: number }>();
  items.forEach((item) => {
    item.tags.forEach((tag) => {
      const entry = counts.get(tag.tag_id) ?? { count: 0, negative: 0 };
      entry.count += 1;
      if (item.sentiment === "negative") entry.negative += 1;
      counts.set(tag.tag_id, entry);
    });
  });
  const total = Array.from(counts.values()).reduce((sum, value) => sum + value.count, 0) || 1;
  return Array.from(counts.entries()).map(([tagId, stats]) => ({
    tag_id: tagId,
    tag_name: tagMap.get(tagId)?.tag_name ?? tagId,
    count: stats.count,
    share: stats.count / total,
    negative_share: stats.negative / stats.count,
  }));
}

export function insightsReviews(items: TaggedItem[], tags: TagDefinition[]) {
  return {
    ratings_distribution: ratingsDistribution(items),
    review_volume_weekly: weeklyTrend(items),
    tag_leaderboard: tagLeaderboard(items, tags),
    negative_drivers: negativeDrivers(items, tags),
  };
}

export function insightsFacebook(items: TaggedItem[], tags: TagDefinition[]) {
  const weighted = new Map<string, number>();
  items.forEach((item) => {
    const weight = engagementWeight(item);
    item.tags.forEach((tag) => {
      weighted.set(tag.tag_id, (weighted.get(tag.tag_id) ?? 0) + weight);
    });
  });
  return {
    weighted_tags: Array.from(weighted.entries()).map(([tagId, score]) => ({ tag_id: tagId, score })),
    negative_drivers: negativeDrivers(items, tags),
    recency_average: items.length
      ? items.reduce((sum, item) => sum + recencyWeight(item.timestamp_utc), 0) / items.length
      : 0,
  };
}
