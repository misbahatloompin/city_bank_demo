import { PrismaClient } from "@prisma/client";
import type { TaggedItem } from "./types";

declare global {
  // eslint-disable-next-line no-var
  var prisma: PrismaClient | undefined;
}

export const prisma = globalThis.prisma ?? new PrismaClient();
if (process.env.NODE_ENV !== "production") globalThis.prisma = prisma;

export async function saveTaggedItems(items: TaggedItem[]) {
  for (const item of items) {
    const saved = await prisma.item.upsert({
      where: { itemId: item.item_id },
      update: {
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
        rawMetadata: item.raw_metadata,
      },
      create: {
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
        rawMetadata: item.raw_metadata,
      },
    });

    await prisma.itemTag.deleteMany({ where: { itemId: saved.id } });
    if (item.tags.length) {
      await prisma.itemTag.createMany({
        data: item.tags.map((tag) => ({
          itemId: saved.id,
          tagId: tag.tag_id,
          role: tag.role,
          confidence: tag.confidence,
          evidence: item.evidence,
        })),
      });
    }
  }
}
