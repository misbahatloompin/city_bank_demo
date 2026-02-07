"use server";

import { z } from "zod";
import { normalizeItems, parseCsv, parseJsonArray } from "@/lib/normalize";
import { enrichTags } from "@/lib/tagger";
import { computeScoresByBank, churnRiskIndex, ratingIndex, combinedAppScore } from "@/lib/scoring";
import { insightsReviews, insightsFacebook } from "@/lib/insights";
import { generateNbas } from "@/lib/nba";
import { prisma, saveTaggedItems } from "@/lib/storage";
import type { TagDefinition, TaggedItem } from "@/lib/types";

const uploadSchema = z.object({
  targetBank: z.string().min(1),
  competitorBanks: z.string().optional(),
  taggingMode: z.enum(["strict_regex", "hybrid_regex_semantic"]).default("hybrid_regex_semantic"),
  timeWindow: z.string().optional(),
});

async function readUpload(file: File | null) {
  if (!file) return null;
  const text = await file.text();
  if (file.name.endsWith(".csv")) {
    return parseCsv(text);
  }
  return parseJsonArray(text);
}

function toTaggedItems(items: TaggedItem[], tags: TagDefinition[], mode: "strict_regex" | "hybrid_regex_semantic") {
  return enrichTags(items, tags, mode);
}

export async function runAnalysis(_: unknown, formData: FormData) {
  const parsed = uploadSchema.parse({
    targetBank: formData.get("targetBank"),
    competitorBanks: formData.get("competitorBanks"),
    taggingMode: formData.get("taggingMode"),
    timeWindow: formData.get("timeWindow"),
  });

  const tagDictionaryFile = formData.get("tagDictionary") as File | null;
  if (!tagDictionaryFile) {
    return { error: "TAG_DICTIONARY_JSON is required." };
  }

  const tagDictionaryJson = JSON.parse(await tagDictionaryFile.text()) as { tags: TagDefinition[] };
  const tags = tagDictionaryJson.tags ?? [];

  const targetReviewsRaw = await readUpload(formData.get("targetReviews") as File | null);
  const competitorReviewsRaw = await readUpload(formData.get("competitorReviews") as File | null);
  const targetFacebookRaw = await readUpload(formData.get("targetFacebookOwned") as File | null);
  const earnedFacebookRaw = await readUpload(formData.get("facebookEarned") as File | null);

  if (!targetReviewsRaw || !targetFacebookRaw || !earnedFacebookRaw) {
    return { error: "Target reviews, Facebook owned, and Facebook earned inputs are required." };
  }

  const competitorBanks = parsed.competitorBanks?.split(",").map((bank) => bank.trim()).filter(Boolean) ?? [];

  const targetReviews = normalizeItems(targetReviewsRaw, {
    bank: parsed.targetBank,
    sourceSet: "target_reviews",
    channel: "google_play",
    defaultTouchpoint: "MobileApp_Main",
  });

  const competitorReviews = competitorReviewsRaw
    ? normalizeItems(competitorReviewsRaw, {
        bank: competitorBanks[0] ?? "Competitor",
        sourceSet: "competitor_reviews",
        channel: "google_play",
        defaultTouchpoint: "MobileApp_Main",
      })
    : [];

  const targetFacebook = normalizeItems(targetFacebookRaw, {
    bank: parsed.targetBank,
    sourceSet: "target_facebook_owned",
    channel: "facebook_owned",
    defaultTouchpoint: "FacebookPage",
  });

  const facebookEarned = normalizeItems(earnedFacebookRaw, {
    bank: parsed.targetBank,
    sourceSet: "facebook_earned",
    channel: "facebook_earned",
    defaultTouchpoint: "FacebookPage",
  });

  const reviewsTagged = toTaggedItems(
    [...targetReviews, ...competitorReviews] as TaggedItem[],
    tags,
    parsed.taggingMode,
  );
  const facebookTagged = toTaggedItems([...targetFacebook, ...facebookEarned] as TaggedItem[], tags, parsed.taggingMode);

  await saveTaggedItems([...reviewsTagged, ...facebookTagged]);

  const reviewScores = computeScoresByBank(reviewsTagged, tags);
  const facebookScores = computeScoresByBank(facebookTagged, tags);
  const combinedScores = computeScoresByBank([...reviewsTagged, ...facebookTagged], tags);

  const run = await prisma.analysisRun.create({
    data: {
      targetBank: parsed.targetBank,
      competitors: competitorBanks,
      params: parsed,
    },
  });

  await prisma.tagDictionary.create({
    data: { version: new Date().toISOString(), json: tagDictionaryJson },
  });

  const scoreRecords = [
    ...Object.entries(reviewScores).map(([bank, score]) => ({
      runId: run.id,
      bank,
      channel: "reviews",
      pxs: score.pxs,
      bxs: score.bxs,
      churnIndex: churnRiskIndex(reviewsTagged.filter((item) => item.bank === bank), tags),
      diagnostics: {
        ratingIndex: ratingIndex(reviewsTagged.filter((item) => item.bank === bank)),
        combinedAppScore: combinedAppScore(score.pxs, ratingIndex(reviewsTagged.filter((item) => item.bank === bank))),
      },
    })),
    ...Object.entries(facebookScores).map(([bank, score]) => ({
      runId: run.id,
      bank,
      channel: "facebook",
      pxs: score.pxs,
      bxs: score.bxs,
      churnIndex: churnRiskIndex(facebookTagged.filter((item) => item.bank === bank), tags),
      diagnostics: {},
    })),
    ...Object.entries(combinedScores).map(([bank, score]) => ({
      runId: run.id,
      bank,
      channel: "overall",
      pxs: score.pxs,
      bxs: score.bxs,
      churnIndex: churnRiskIndex([...reviewsTagged, ...facebookTagged].filter((item) => item.bank === bank), tags),
      diagnostics: {},
    })),
  ];

  if (scoreRecords.length) {
    await prisma.scoreSnapshot.createMany({ data: scoreRecords });
  }

  const reviewInsights = insightsReviews(reviewsTagged, tags);
  const facebookInsights = insightsFacebook(facebookTagged, tags);

  const nbas = generateNbas([...reviewsTagged, ...facebookTagged], tags, 10, [
    "google_play",
    "apple_app_store",
    "facebook_owned",
    "facebook_earned",
  ]);
  await prisma.nba.createMany({
    data: nbas.map((nba) => ({ runId: run.id, bank: parsed.targetBank, nba })),
  });

  return {
    runId: run.id,
    reviewInsights,
    facebookInsights,
    reviewScores,
    facebookScores,
    combinedScores,
  };
}
