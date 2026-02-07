import { TaggedItem, TagDictionary, ScoreSummary, ScoreByChannel } from './types';

const sentimentValue = {
  positive: 1,
  neutral: 0,
  negative: -1
};

const severityWeight = {
  low: 1.0,
  medium: 1.5,
  high: 2.0
};

const recencyWeight = (timestampUtc: string | null): number => {
  if (!timestampUtc) return 0.5;
  const ageMs = Date.now() - new Date(timestampUtc).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  return Math.exp(-ageDays / 30);
};

const engagementWeight = (item: TaggedItem): number => {
  if (item.channel === 'facebook_owned' || item.channel === 'facebook_earned') {
    const total = (item.engagement?.likes ?? 0) + (item.engagement?.comments ?? 0) + (item.engagement?.shares ?? 0);
    return 1 + Math.log(1 + total);
  }
  return 1;
};

const computeShares = (item: TaggedItem, dictionary: TagDictionary) => {
  const tagIds = [item.primary_tag_id, ...item.secondary_tag_ids];
  const tagObjects = dictionary.tags.filter((tag) => tagIds.includes(tag.tag_id));
  const productTags = tagObjects.filter((tag) => tag.group_product_experience);
  const brandTags = tagObjects.filter((tag) => tag.group_brand_experience);
  if (productTags.length && brandTags.length) {
    const total = productTags.length + brandTags.length;
    return { productShare: productTags.length / total, brandShare: brandTags.length / total };
  }
  if (productTags.length) return { productShare: 1, brandShare: 0 };
  if (brandTags.length) return { productShare: 0, brandShare: 1 };
  return { productShare: 1, brandShare: 0 };
};

const scaleScore = (raw: number): number => (raw + 1) * 50;

export const computeScores = (
  items: TaggedItem[],
  dictionary: TagDictionary
): ScoreSummary[] => {
  const banks = Array.from(new Set(items.map((item) => item.bank)));

  return banks.map((bank) => {
    const bankItems = items.filter((item) => item.bank === bank);
    const channels = Array.from(new Set(bankItems.map((item) => item.channel)));
    const byChannel: ScoreByChannel[] = [];

    channels.forEach((channel) => {
      const channelItems = bankItems.filter((item) => item.channel === channel);
      let productNumerator = 0;
      let productDenominator = 0;
      let brandNumerator = 0;
      let brandDenominator = 0;
      let weightSum = 0;

      channelItems.forEach((item) => {
        const recency = recencyWeight(item.timestamp_utc);
        const engagement = engagementWeight(item);
        const severity = severityWeight[item.severity];
        const weight = recency * engagement * severity;
        const sentiment = sentimentValue[item.sentiment];
        const { productShare, brandShare } = computeShares(item, dictionary);
        if (productShare > 0) {
          productNumerator += sentiment * weight * productShare;
          productDenominator += weight * productShare;
        }
        if (brandShare > 0) {
          brandNumerator += sentiment * weight * brandShare;
          brandDenominator += weight * brandShare;
        }
        weightSum += weight;
      });

      const rawProduct = productDenominator === 0 ? 0 : productNumerator / productDenominator;
      const rawBrand = brandDenominator === 0 ? 0 : brandNumerator / brandDenominator;

      byChannel.push({
        channel,
        pxs: scaleScore(rawProduct),
        bxs: scaleScore(rawBrand),
        weight: weightSum
      });
    });

    const totalWeight = byChannel.reduce((sum, item) => sum + item.weight, 0) || 1;
    const pxsOverall =
      byChannel.reduce((sum, item) => sum + item.pxs * item.weight, 0) / totalWeight;
    const bxsOverall =
      byChannel.reduce((sum, item) => sum + item.bxs * item.weight, 0) / totalWeight;

    const ratings = bankItems.map((item) => item.rating).filter((rating): rating is number => rating !== null);
    const avgRating = ratings.length ? ratings.reduce((sum, r) => sum + r, 0) / ratings.length : null;
    const ratingIndex = avgRating !== null ? ((avgRating - 1) / 4) * 100 : null;
    const reviewsPxs =
      byChannel.find((entry) => entry.channel === 'google_play' || entry.channel === 'apple_app_store')
        ?.pxs ?? null;
    const combinedAppScore =
      ratingIndex !== null && reviewsPxs !== null ? 0.6 * ratingIndex + 0.4 * reviewsPxs : null;

    const churnCandidates = bankItems.filter((item) =>
      dictionary.tags
        .filter((tag) => tag.group_churn_risk)
        .some((tag) => [item.primary_tag_id, ...item.secondary_tag_ids].includes(tag.tag_id))
    );
    const churnDenominator = bankItems.length || 1;
    const churnIndex =
      (churnCandidates.filter(
        (item) => item.sentiment === 'negative' && (item.severity === 'medium' || item.severity === 'high')
      ).length /
        churnDenominator) *
      100;

    const diagnostics = {
      top_negative_product_tags: computeTopTags(bankItems, dictionary, true),
      top_negative_brand_tags: computeTopTags(bankItems, dictionary, false)
    };

    return {
      bank,
      overall: { pxs: pxsOverall, bxs: bxsOverall, churnIndex },
      byChannel,
      ratingIndex,
      combinedAppScore,
      diagnostics
    };
  });
};

const computeTopTags = (items: TaggedItem[], dictionary: TagDictionary, product: boolean) => {
  const tagMap = new Map<string, { count: number; weight: number }>();
  items
    .filter((item) => item.sentiment === 'negative')
    .forEach((item) => {
      const tagIds = [item.primary_tag_id, ...item.secondary_tag_ids];
      tagIds.forEach((tagId) => {
        const tag = dictionary.tags.find((entry) => entry.tag_id === tagId);
        if (!tag) return;
        if (product && !tag.group_product_experience) return;
        if (!product && !tag.group_brand_experience) return;
        const severity = severityWeight[item.severity];
        const recency = recencyWeight(item.timestamp_utc);
        const engagement = engagementWeight(item);
        const existing = tagMap.get(tagId) ?? { count: 0, weight: 0 };
        tagMap.set(tagId, {
          count: existing.count + 1,
          weight: existing.weight + severity * recency * engagement
        });
      });
    });

  return Array.from(tagMap.entries())
    .map(([tagId, value]) => ({ tagId, impact: value.count * value.weight }))
    .sort((a, b) => b.impact - a.impact)
    .slice(0, 5);
};
