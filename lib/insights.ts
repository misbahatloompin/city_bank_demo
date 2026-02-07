import { TaggedItem } from './types';

export const aggregateInsights = (items: TaggedItem[]) => {
  const tagCounts = new Map<string, number>();
  const weeklyTrend: Record<string, number> = {};

  items.forEach((item) => {
    const week = item.timestamp_utc
      ? new Date(item.timestamp_utc).toISOString().slice(0, 10)
      : 'unknown';
    weeklyTrend[week] = (weeklyTrend[week] ?? 0) + 1;

    [item.primary_tag_id, ...item.secondary_tag_ids].forEach((tagId) => {
      tagCounts.set(tagId, (tagCounts.get(tagId) ?? 0) + 1);
    });
  });

  const topTags = Array.from(tagCounts.entries())
    .map(([tagId, count]) => ({ tagId, count }))
    .sort((a, b) => b.count - a.count)
    .slice(0, 10);

  return {
    topTags,
    weeklyTrend: Object.entries(weeklyTrend)
      .map(([week, count]) => ({ week, count }))
      .sort((a, b) => a.week.localeCompare(b.week))
  };
};
