import { writeFileSync, mkdirSync } from 'fs';
import path from 'path';

const outDir = path.join(process.cwd(), 'sample-data');
mkdirSync(outDir, { recursive: true });

const tagDictionary = {
  version: 'sample-v1',
  tags: [
    {
      theme_id: 'DX1',
      category_id: 'Auth',
      tag_id: 'DX1.3',
      tag_name: 'OTP/Authentication',
      synonyms_regex_en: 'otp|one time password|login code',
      synonyms_regex_bn: '',
      disambiguation_conflicts: [],
      disambiguation_rule: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'DX4',
      category_id: 'Payments',
      tag_id: 'DX4.3',
      tag_name: 'Pending/Reversal',
      synonyms_regex_en: 'pending|reversal|reversed|stuck',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'DX4',
      category_id: 'Performance',
      tag_id: 'DX4.1',
      tag_name: 'App performance',
      synonyms_regex_en: 'crash|slow|lag|freeze',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'SB4',
      category_id: 'Support',
      tag_id: 'SB4.2',
      tag_name: 'Inbox/DM support',
      synonyms_regex_en: 'inbox|dm|direct message',
      synonyms_regex_bn: '',
      group_product_experience: false,
      group_brand_experience: true,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'SB3',
      category_id: 'Downtime',
      tag_id: 'SB3.1',
      tag_name: 'Official downtime announcement',
      synonyms_regex_en: 'maintenance|downtime',
      synonyms_regex_bn: '',
      group_product_experience: false,
      group_brand_experience: true,
      group_churn_risk: false,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'DX4',
      category_id: 'Downtime',
      tag_id: 'DX4.2',
      tag_name: 'User downtime complaint',
      synonyms_regex_en: 'downtime|maintenance|outage',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'DX6',
      category_id: 'Updates',
      tag_id: 'DX6.2',
      tag_name: 'Lack of updates',
      synonyms_regex_en: 'no updates|update quality',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'SB2',
      category_id: 'Fraud awareness',
      tag_id: 'SB2.3',
      tag_name: 'Fraud awareness post',
      synonyms_regex_en: 'fraud awareness|stay safe|security tips',
      synonyms_regex_bn: '',
      group_product_experience: false,
      group_brand_experience: true,
      group_churn_risk: false,
      group_acquisition_opportunity: true
    },
    {
      theme_id: 'PS9',
      category_id: 'Fraud',
      tag_id: 'PS9.4',
      tag_name: 'Fraud report',
      synonyms_regex_en: 'fraud|scam|unauthorized',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'PS9',
      category_id: 'Fees',
      tag_id: 'PS9.3',
      tag_name: 'Fees dispute',
      synonyms_regex_en: 'fee|charge|pricing',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: false,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'SB2',
      category_id: 'Education',
      tag_id: 'SB2.1',
      tag_name: 'Product education',
      synonyms_regex_en: 'how to|guide|tutorial',
      synonyms_regex_bn: '',
      group_product_experience: false,
      group_brand_experience: true,
      group_churn_risk: false,
      group_acquisition_opportunity: true
    },
    {
      theme_id: 'SB2',
      category_id: 'Education',
      tag_id: 'SB2.2',
      tag_name: 'Feature education',
      synonyms_regex_en: 'learn more|education',
      synonyms_regex_bn: '',
      group_product_experience: false,
      group_brand_experience: true,
      group_churn_risk: false,
      group_acquisition_opportunity: true
    },
    {
      theme_id: 'DX6',
      category_id: 'Support',
      tag_id: 'DX6.3',
      tag_name: 'Support updates',
      synonyms_regex_en: 'support update|status update',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: true,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    },
    {
      theme_id: 'DX5',
      category_id: 'Security',
      tag_id: 'DX5.1',
      tag_name: 'Security UX',
      synonyms_regex_en: 'security|verification',
      synonyms_regex_bn: '',
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false
    }
  ]
};

const targetReviews = [
  {
    item_id: 'tr-1',
    bank: 'City Bank',
    source_set: 'target_reviews',
    channel: 'google_play',
    touchpoint: 'MobileApp_Main',
    timestamp_utc: new Date().toISOString(),
    text: 'OTP not received and login failed. Worst experience.',
    rating: 1,
    engagement: null,
    language_hint: 'en',
    permalink: null,
    author_type: 'customer',
    raw_metadata: { store: 'google_play' }
  },
  {
    item_id: 'tr-2',
    bank: 'City Bank',
    source_set: 'target_reviews',
    channel: 'google_play',
    touchpoint: 'MobileApp_Main',
    timestamp_utc: new Date().toISOString(),
    text: 'App performance is great. Love the new update!',
    rating: 5,
    engagement: null,
    language_hint: 'en',
    permalink: null,
    author_type: 'customer',
    raw_metadata: { store: 'google_play' }
  }
];

const competitorReviews = [
  {
    item_id: 'cr-1',
    bank: 'Rival Bank',
    source_set: 'competitor_reviews',
    channel: 'google_play',
    touchpoint: 'MobileApp_Main',
    timestamp_utc: new Date().toISOString(),
    text: 'Pending transfer took too long. Money stuck.',
    rating: 2,
    engagement: null,
    language_hint: 'en',
    permalink: null,
    author_type: 'customer',
    raw_metadata: { store: 'google_play' }
  }
];

const facebookOwned = [
  {
    item_id: 'fo-1',
    bank: 'City Bank',
    source_set: 'target_facebook_owned',
    channel: 'facebook_owned',
    touchpoint: 'FacebookPage',
    timestamp_utc: new Date().toISOString(),
    text: 'We are performing scheduled maintenance tonight. Thank you for your patience.',
    rating: null,
    engagement: { likes: 10, comments: 2, shares: 1 },
    language_hint: 'en',
    permalink: 'https://facebook.com/post/1',
    author_type: 'brand',
    raw_metadata: { type: 'post' }
  },
  {
    item_id: 'fo-2',
    bank: 'City Bank',
    source_set: 'target_facebook_owned',
    channel: 'facebook_owned',
    touchpoint: 'FacebookPage',
    timestamp_utc: new Date().toISOString(),
    text: 'Fraud awareness: never share your OTP with anyone.',
    rating: null,
    engagement: { likes: 30, comments: 4, shares: 3 },
    language_hint: 'en',
    permalink: 'https://facebook.com/post/2',
    author_type: 'brand',
    raw_metadata: { type: 'post' }
  }
];

const facebookEarned = [
  {
    item_id: 'fe-1',
    bank: 'City Bank',
    source_set: 'facebook_earned',
    channel: 'facebook_earned',
    touchpoint: 'FacebookMention',
    timestamp_utc: new Date().toISOString(),
    text: 'Money stuck after transfer. Please respond in inbox.',
    rating: null,
    engagement: { likes: 3, comments: 1, shares: 0 },
    language_hint: 'en',
    permalink: 'https://facebook.com/post/3',
    author_type: 'customer',
    raw_metadata: { type: 'comment' }
  }
];

writeFileSync(path.join(outDir, 'tag_dictionary.json'), JSON.stringify(tagDictionary, null, 2));
writeFileSync(path.join(outDir, 'target_reviews.json'), JSON.stringify(targetReviews, null, 2));
writeFileSync(path.join(outDir, 'competitor_reviews.json'), JSON.stringify(competitorReviews, null, 2));
writeFileSync(path.join(outDir, 'target_facebook_owned.json'), JSON.stringify(facebookOwned, null, 2));
writeFileSync(path.join(outDir, 'facebook_earned.json'), JSON.stringify(facebookEarned, null, 2));

console.log('Sample data written to sample-data/.');
