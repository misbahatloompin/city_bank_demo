import { CanonicalItem, TagDictionary } from './types';
import { tagItems } from './tagger';
import { aggregateInsights } from './insights';
import { computeScores } from './scoring';
import { generateNbas } from './nba';

export const runReviewsPipeline = (items: CanonicalItem[], dictionary: TagDictionary) => {
  const tagged = tagItems(items, dictionary);
  const insights = aggregateInsights(tagged);
  const scores = computeScores(tagged, dictionary);
  const nbas = generateNbas(tagged);
  return { tagged, insights, scores, nbas };
};

export const runFacebookPipeline = (items: CanonicalItem[], dictionary: TagDictionary) => {
  const tagged = tagItems(items, dictionary);
  const insights = aggregateInsights(tagged);
  const scores = computeScores(tagged, dictionary);
  const nbas = generateNbas(tagged);
  return { tagged, insights, scores, nbas };
};
