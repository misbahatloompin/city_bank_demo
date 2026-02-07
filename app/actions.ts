'use server';

import { z } from 'zod';
import { parseDataset } from '../lib/normalize';
import { runFacebookPipeline, runReviewsPipeline } from '../lib/pipelines';
import { computeScores } from '../lib/scoring';
import {
  createAnalysisRun,
  prisma,
  storeItems,
  storeScores,
  storeTagDictionary,
  storeTags,
  storeNbas
} from '../lib/storage';
import { TagDictionary } from '../lib/types';

const fileSchema = z.instanceof(File);

const uploadSchema = z.object({
  targetBank: z.string().min(1),
  competitorBanks: z.string().optional(),
  timeWindow: z.string().optional(),
  channels: z.string().optional()
});

const readFile = async (file: File | null) => {
  if (!file) return null;
  return file.text();
};

export const runAnalysis = async (formData: FormData) => {
  const params = uploadSchema.parse({
    targetBank: formData.get('targetBank'),
    competitorBanks: formData.get('competitorBanks')?.toString(),
    timeWindow: formData.get('timeWindow')?.toString(),
    channels: formData.get('channels')?.toString()
  });

  const tagFile = fileSchema.parse(formData.get('tagDictionary'));
  const tagJson = JSON.parse(await tagFile.text()) as TagDictionary;
  await storeTagDictionary(tagJson, tagJson.version ?? new Date().toISOString());

  const datasets = [
    {
      key: 'targetReviews',
      source_set: 'target_reviews',
      channel: 'google_play',
      touchpoint: 'MobileApp_Main',
      bank: params.targetBank
    },
    {
      key: 'competitorReviews',
      source_set: 'competitor_reviews',
      channel: 'google_play',
      touchpoint: 'MobileApp_Main',
      bank: params.competitorBanks?.split(',')[0]?.trim() || 'Competitor'
    },
    {
      key: 'targetFacebookOwned',
      source_set: 'target_facebook_owned',
      channel: 'facebook_owned',
      touchpoint: 'FacebookPage',
      bank: params.targetBank
    },
    {
      key: 'facebookEarned',
      source_set: 'facebook_earned',
      channel: 'facebook_earned',
      touchpoint: 'FacebookMention',
      bank: params.targetBank
    }
  ] as const;

  const items: ReturnType<typeof parseDataset> = [];

  for (const dataset of datasets) {
    const file = formData.get(dataset.key) as File | null;
    if (!file) continue;
    const content = await readFile(file);
    if (!content) continue;
    items.push(
      ...parseDataset(content, {
        source_set: dataset.source_set,
        channel: dataset.channel,
        bank: dataset.bank,
        touchpoint: dataset.touchpoint
      })
    );
  }

  const storedItems = await storeItems(items);
  const itemMap = new Map(storedItems.map((item) => [item.itemId, item]));

  const reviewItems = items.filter((item) =>
    ['target_reviews', 'competitor_reviews'].includes(item.source_set)
  );
  const facebookItems = items.filter((item) =>
    ['target_facebook_owned', 'facebook_earned'].includes(item.source_set)
  );

  const reviewsPipeline = runReviewsPipeline(reviewItems, tagJson);
  const facebookPipeline = runFacebookPipeline(facebookItems, tagJson);

  const tagged = [...reviewsPipeline.tagged, ...facebookPipeline.tagged];
  const taggedWithDb = tagged.map((item) => {
    const stored = itemMap.get(item.item_id);
    if (!stored) throw new Error('Item storage mismatch');
    return { ...item, dbId: stored.id };
  });

  await storeTags(taggedWithDb);

  await prisma.$transaction(
    taggedWithDb.map((item) =>
      prisma.item.update({
        where: { id: item.dbId },
        data: {
          rawMetadata: {
            ...(item.raw_metadata ?? {}),
            sentiment: item.sentiment,
            severity: item.severity,
            journey_stage: item.journey_stage,
            intent: item.intent,
            primary_tag_id: item.primary_tag_id,
            secondary_tag_ids: item.secondary_tag_ids,
            confidence: item.tag_confidence
          }
        }
      })
    )
  );

  const run = await createAnalysisRun(
    params.targetBank,
    params.competitorBanks ? params.competitorBanks.split(',').map((b) => b.trim()) : [],
    params,
    storedItems.map((item) => item.id)
  );

  const scores = computeScores(tagged, tagJson);
  await storeScores(run.id, scores);

  const actions = [...reviewsPipeline.nbas, ...facebookPipeline.nbas].filter(
    (action, index, all) =>
      all.findIndex((candidate) => candidate.nba_id === action.nba_id) === index
  );
  await storeNbas(run.id, params.targetBank, actions);

  const insights = {
    reviews: { ...reviewsPipeline.insights, scores: reviewsPipeline.scores },
    facebook: { ...facebookPipeline.insights, scores: facebookPipeline.scores }
  };

  await prisma.analysisRun.update({
    where: { id: run.id },
    data: { params: { ...params, insights } }
  });

  return { runId: run.id };
};

const tagOverrideSchema = z.object({
  itemId: z.string(),
  primaryTag: z.string()
});

export const overrideTag = async (formData: FormData) => {
  const { itemId, primaryTag } = tagOverrideSchema.parse({
    itemId: formData.get('itemId'),
    primaryTag: formData.get('primaryTag')
  });

  await prisma.itemTag.deleteMany({ where: { itemId } });
  await prisma.itemTag.create({
    data: {
      itemId,
      tagId: primaryTag,
      role: 'primary',
      confidence: 0.9,
      evidence: { override: true }
    }
  });

  return { ok: true };
};
