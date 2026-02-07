import { writeFileSync } from "node:fs";

const tagDictionary = {
  tags: [
    {
      theme_id: "DX",
      category_id: "DX1",
      tag_id: "DX1.3",
      tag_name: "OTP issues",
      synonyms_regex_en: "otp|one time password",
      synonyms_regex_bn: "",
      disambiguation_conflicts: [],
      disambiguation_rule: "",
      group_product_experience: true,
      group_brand_experience: false,
      group_churn_risk: true,
      group_acquisition_opportunity: false,
    },
    {
      theme_id: "SB",
      category_id: "SB4",
      tag_id: "SB4.2",
      tag_name: "Inbox request",
      synonyms_regex_en: "inbox|dm|pm",
      synonyms_regex_bn: "",
      disambiguation_conflicts: [],
      disambiguation_rule: "",
      group_product_experience: false,
      group_brand_experience: true,
      group_churn_risk: false,
      group_acquisition_opportunity: false,
    },
  ],
};

const reviews = [
  { id: "r1", bank: "City Bank", rating: 2, text: "OTP not received, can't login", timestamp_utc: new Date().toISOString() },
  { id: "r2", bank: "City Bank", rating: 5, text: "Great app", timestamp_utc: new Date().toISOString() },
];

const facebookOwned = [
  { id: "f1", bank: "City Bank", text: "Maintenance update tonight", author_type: "brand", timestamp_utc: new Date().toISOString() },
];

const facebookEarned = [
  { id: "e1", text: "City Bank inbox please", timestamp_utc: new Date().toISOString() },
];

writeFileSync("sample-tag-dictionary.json", JSON.stringify(tagDictionary, null, 2));
writeFileSync("sample-target-reviews.json", JSON.stringify(reviews, null, 2));
writeFileSync("sample-target-facebook-owned.json", JSON.stringify(facebookOwned, null, 2));
writeFileSync("sample-facebook-earned.json", JSON.stringify(facebookEarned, null, 2));

console.log("Sample files generated.");
