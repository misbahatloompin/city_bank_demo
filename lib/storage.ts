import { PrismaClient } from '@prisma/client';
import { CanonicalItem, TaggedItem, TagDictionary, ScoreSummary, NbaAction } from './types';

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

export const prisma =
  globalForPrisma.prisma ??
  new PrismaClient({
    log: ['error']
  });

if (process.env.NODE_ENV !== 'production') globalForPrisma.prisma = prisma;

export const storeTagDictionary = async (dictionary: TagDictionary, version: string) => {
  return prisma.tagDictionary.create({
    data: { version, json: dictionary }
  });
};

export const storeItems = async (items: CanonicalItem[]) => {
  const stored = await prisma.$transaction(
    items.map((item) =>
      prisma.item.create({
        data: {
          itemId: item.item_id,
          bank: item.bank,
          sourceSet: item.source_set,
          channel: item.channel,
          touchpoint: item.touchpoint,
          timestampUtc: item.timestamp_utc ? new Date(item.timestamp_utc) : null,
          text: item.text,
          rating: item.rating,
          engagement: item.engagement,
          languageHint: item.language_hint,
          permalink: item.permalink,
          authorType: item.author_type,
          rawMetadata: item.raw_metadata
        }
      })
    )
  );
  return stored;
};

export const storeTags = async (tagged: Array<TaggedItem & { dbId: string }>) => {
  const operations = tagged.flatMap((item) => {
    const primary = prisma.itemTag.create({
      data: {
        itemId: item.dbId,
        tagId: item.primary_tag_id,
        role: 'primary',
        confidence: item.tag_confidence[item.primary_tag_id] ?? 0.8,
        evidence: item.evidence[item.primary_tag_id] ?? {}
      }
    });
    const secondary = item.secondary_tag_ids.map((tagId) =>
      prisma.itemTag.create({
        data: {
          itemId: item.dbId,
          tagId,
          role: 'secondary',
          confidence: item.tag_confidence[tagId] ?? 0.8,
          evidence: item.evidence[tagId] ?? {}
        }
      })
    );
    return [primary, ...secondary];
  });
  await prisma.$transaction(operations);
};

export const createAnalysisRun = async (
  targetBank: string,
  competitors: string[],
  params: Record<string, unknown>,
  itemIds: string[]
) => {
  return prisma.analysisRun.create({
    data: {
      targetBank,
      competitors,
      params,
      items: {
        create: itemIds.map((itemId) => ({ itemId }))
      }
    }
  });
};

export const storeScores = async (runId: string, summaries: ScoreSummary[]) => {
  const operations = summaries.flatMap((summary) =>
    summary.byChannel.map((channel) =>
      prisma.scoreSnapshot.create({
        data: {
          runId,
          bank: summary.bank,
          channel: channel.channel,
          pxs: channel.pxs,
          bxs: channel.bxs,
          churnIndex: summary.overall.churnIndex,
          diagnostics: summary.diagnostics
        }
      })
    )
  );
  await prisma.$transaction(operations);
};

export const storeNbas = async (runId: string, bank: string, actions: NbaAction[]) => {
  await prisma.$transaction(
    actions.map((action) =>
      prisma.nba.create({
        data: {
          runId,
          bank,
          nba: action
        }
      })
    )
  );
};
