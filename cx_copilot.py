#!/usr/bin/env python3
from __future__ import annotations

import argparse
import json
import math
import re
from collections import Counter, defaultdict
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Any, Dict, Iterable, List, Optional, Tuple


BN_RANGE = re.compile(r"[\u0980-\u09FF]")
WORD_RE = re.compile(r"[A-Za-z0-9']+")


def parse_timestamp(value: Optional[str]) -> Optional[datetime]:
    if not value:
        return None
    try:
        if value.endswith("Z"):
            return datetime.fromisoformat(value.replace("Z", "+00:00"))
        return datetime.fromisoformat(value)
    except ValueError:
        return None


def detect_language(text: str) -> str:
    if BN_RANGE.search(text):
        if WORD_RE.search(text):
            return "mixed"
        return "bn"
    return "en"


def normalize_text(text: str) -> str:
    return re.sub(r"\s+", " ", text or "").strip()


def now_utc() -> datetime:
    return datetime.now(timezone.utc)


def age_days(ts: Optional[datetime]) -> float:
    if not ts:
        return 0.0
    delta = now_utc() - ts
    return max(delta.total_seconds() / 86400.0, 0.0)


def sentiment_from_rating(rating: Optional[float]) -> Optional[str]:
    if rating is None:
        return None
    if rating <= 2:
        return "negative"
    if rating >= 4:
        return "positive"
    return "neutral"


def simple_sentiment(text: str) -> str:
    lowered = text.lower()
    negatives = ["bad", "poor", "terrible", "problem", "issue", "fail", "slow", "pending", "fraud", "scam"]
    positives = ["good", "great", "love", "excellent", "fast", "easy", "helpful", "thanks"]
    score = 0
    if any(term in lowered for term in negatives):
        score -= 1
    if any(term in lowered for term in positives):
        score += 1
    if score > 0:
        return "positive"
    if score < 0:
        return "negative"
    return "neutral"


def infer_severity(text: str) -> str:
    lowered = text.lower()
    if any(term in lowered for term in ["fraud", "scam", "stuck", "urgent", "blocked", "locked"]):
        return "high"
    if any(term in lowered for term in ["slow", "delay", "pending", "issue", "problem"]):
        return "medium"
    return "low"


def infer_journey_stage(text: str) -> str:
    lowered = text.lower()
    if any(term in lowered for term in ["login", "otp", "sign up", "signup", "register", "activation"]):
        return "onboard"
    if any(term in lowered for term in ["support", "helpline", "call", "complaint", "ticket"]):
        return "support_resolve"
    if any(term in lowered for term in ["close", "cancel", "delete account", "churn"]):
        return "exit_churn"
    if any(term in lowered for term in ["upgrade", "renew", "limit increase", "offer"]):
        return "renew_upgrade"
    if any(term in lowered for term in ["discover", "find", "compare"]):
        return "discover"
    return "use_transact"


def infer_intent(text: str) -> str:
    lowered = text.lower()
    if any(term in lowered for term in ["how", "help", "can i", "please explain"]):
        return "how_to_help"
    if any(term in lowered for term in ["fraud", "scam", "hack"]):
        return "fraud_report"
    if any(term in lowered for term in ["charge", "fee", "pricing"]):
        return "pricing_dispute"
    if any(term in lowered for term in ["feature", "wish", "should add"]):
        return "feature_request"
    if any(term in lowered for term in ["compare", "better than", "worse than"]):
        return "comparison"
    if any(term in lowered for term in ["thanks", "love", "great"]):
        return "praise"
    if any(term in lowered for term in ["?", "why", "what", "where"]):
        return "question"
    return "complaint"


def recency_weight(ts: Optional[datetime]) -> float:
    return math.exp(-age_days(ts) / 30.0)


def engagement_weight(engagement: Optional[Dict[str, Any]]) -> float:
    if not engagement:
        return 1.0
    total = 0
    for key in ["likes", "comments", "shares"]:
        value = engagement.get(key) if isinstance(engagement, dict) else None
        if isinstance(value, (int, float)):
            total += value
    return 1.0 + math.log1p(total)


def severity_weight(severity: str) -> float:
    return {"low": 0.5, "medium": 1.0, "high": 1.5}.get(severity, 1.0)


def sentiment_value(sentiment: str) -> float:
    return {"positive": 1.0, "neutral": 0.0, "negative": -1.0}.get(sentiment, 0.0)


def normalize_items(
    raw_items: Iterable[Dict[str, Any]],
    bank: str,
    source_set: str,
    channel: str,
    default_touchpoint: str,
) -> List[Dict[str, Any]]:
    normalized: List[Dict[str, Any]] = []
    for idx, item in enumerate(raw_items):
        text = normalize_text(item.get("text") or item.get("review") or item.get("message") or "")
        ts = item.get("timestamp_utc") or item.get("timestamp") or item.get("date")
        normalized.append(
            {
                "item_id": str(item.get("item_id") or item.get("id") or f"{source_set}-{bank}-{idx}"),
                "bank": item.get("bank") or bank,
                "source_set": source_set,
                "channel": item.get("channel") or channel,
                "touchpoint": item.get("touchpoint") or default_touchpoint,
                "timestamp_utc": ts,
                "text": text,
                "rating": item.get("rating"),
                "engagement": item.get("engagement"),
                "language_hint": item.get("language_hint"),
                "url": item.get("url") or item.get("permalink"),
                "author_type": item.get("author_type"),
                "raw_metadata": item.get("raw_metadata") or {},
            }
        )
    return normalized


@dataclass
class Tag:
    tag_id: str
    theme_id: str
    category_id: str
    tag_name: str
    synonyms_en: str
    synonyms_bn: str
    conflicts: List[str]
    disambiguation_rule: str
    group_product_experience: bool
    group_brand_experience: bool
    group_churn_risk: bool
    group_acquisition_opportunity: bool


def load_tags(tag_dict: Iterable[Dict[str, Any]]) -> List[Tag]:
    tags: List[Tag] = []
    for entry in tag_dict:
        tags.append(
            Tag(
                tag_id=entry.get("tag_id"),
                theme_id=entry.get("theme_id", ""),
                category_id=entry.get("category_id", ""),
                tag_name=entry.get("subcategory") or entry.get("tag_name") or "",
                synonyms_en=entry.get("synonyms_regex_en") or "",
                synonyms_bn=entry.get("synonyms_regex_bn") or "",
                conflicts=entry.get("disambiguation_conflicts") or [],
                disambiguation_rule=entry.get("disambiguation_rule") or "",
                group_product_experience=bool(entry.get("group_product_experience")),
                group_brand_experience=bool(entry.get("group_brand_experience")),
                group_churn_risk=bool(entry.get("group_churn_risk")),
                group_acquisition_opportunity=bool(entry.get("group_acquisition_opportunity")),
            )
        )
    return tags


def compile_tag_regex(tag: Tag, language: str) -> Optional[re.Pattern]:
    pattern = tag.synonyms_en if language == "en" else tag.synonyms_bn
    if not pattern:
        return None
    try:
        return re.compile(pattern, re.IGNORECASE)
    except re.error:
        return None


def semantic_terms(tag: Tag) -> List[str]:
    words = WORD_RE.findall(tag.tag_name.lower())
    return [word for word in words if len(word) > 3]


def disambiguate(tags: List[Tag], candidate_ids: List[str]) -> List[str]:
    remaining = set(candidate_ids)
    for tag in tags:
        if tag.tag_id not in remaining:
            continue
        conflicts = set(tag.conflicts)
        if not conflicts:
            continue
        intersect = conflicts & remaining
        if not intersect:
            continue
        if "prefer" in tag.disambiguation_rule.lower():
            if tag.tag_id in remaining:
                remaining -= intersect
        else:
            for conflict_id in intersect:
                if len(tag.tag_id) >= len(conflict_id):
                    remaining.discard(conflict_id)
                else:
                    remaining.discard(tag.tag_id)
    return list(remaining)


def tag_item(
    item: Dict[str, Any],
    tags: List[Tag],
    tagging_mode: str,
    max_tags: int,
) -> Dict[str, Any]:
    text = item.get("text") or ""
    language = item.get("language_hint") or detect_language(text)
    candidates: List[Tuple[str, float, List[str], List[str]]] = []
    matched_regex: List[str] = []
    matched_terms: List[str] = []
    for tag in tags:
        regex = compile_tag_regex(tag, "bn" if language == "bn" else "en")
        matched = False
        if regex and regex.search(text):
            matched = True
            matched_regex.append(tag.tag_id)
            candidates.append((tag.tag_id, 0.9, [tag.tag_id], []))
        if tagging_mode == "hybrid_regex_semantic" and not matched:
            terms = semantic_terms(tag)
            if terms and any(term in text.lower() for term in terms):
                matched_terms.extend(terms)
                candidates.append((tag.tag_id, 0.6, [], terms))
    candidate_ids = [tag_id for tag_id, *_ in candidates]
    candidate_ids = disambiguate(tags, candidate_ids)
    filtered = [c for c in candidates if c[0] in candidate_ids]
    filtered.sort(key=lambda x: x[1], reverse=True)
    selected = filtered[: max_tags]
    tags_payload = []
    for idx, (tag_id, confidence, _, _) in enumerate(selected):
        tags_payload.append(
            {
                "tag_id": tag_id,
                "role": "primary" if idx == 0 else "secondary",
                "confidence": round(confidence, 2),
            }
        )
    sentiment = sentiment_from_rating(item.get("rating")) or simple_sentiment(text)
    return {
        **item,
        "tags": tags_payload,
        "sentiment": sentiment,
        "severity": infer_severity(text),
        "journey_stage": infer_journey_stage(text),
        "intent": infer_intent(text),
        "language_hint": language,
        "evidence": {"matched_regex": matched_regex, "matched_terms": list(set(matched_terms))},
    }


def tag_items(
    items: List[Dict[str, Any]],
    tags: List[Tag],
    tagging_mode: str,
    max_tags: int,
) -> List[Dict[str, Any]]:
    return [tag_item(item, tags, tagging_mode, max_tags) for item in items]


def ratings_distribution(items: List[Dict[str, Any]]) -> Dict[str, Any]:
    ratings = [item.get("rating") for item in items if item.get("rating") is not None]
    dist = Counter(int(rating) for rating in ratings)
    total = sum(dist.values())
    avg = round(sum(ratings) / total, 2) if total else None
    return {
        "distribution": [{"rating": rating, "count": dist.get(rating, 0)} for rating in range(1, 6)],
        "average_rating": avg,
    }


def weekly_trend(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    buckets: Dict[str, int] = defaultdict(int)
    for item in items:
        ts = parse_timestamp(item.get("timestamp_utc"))
        if not ts:
            continue
        week = ts.date().isocalendar()[:2]
        label = f"{week[0]}-W{week[1]:02d}"
        buckets[label] += 1
    return [{"week": week, "count": count} for week, count in sorted(buckets.items())]


def tag_leaderboard(items: List[Dict[str, Any]], tags: List[Tag]) -> List[Dict[str, Any]]:
    tag_lookup = {tag.tag_id: tag for tag in tags}
    counts: Counter[str] = Counter()
    negatives: Counter[str] = Counter()
    severity_sum: Counter[str] = Counter()
    for item in items:
        sentiment = item.get("sentiment")
        severity = item.get("severity")
        for tag_info in item.get("tags", []):
            tag_id = tag_info["tag_id"]
            counts[tag_id] += 1
            if sentiment == "negative":
                negatives[tag_id] += 1
            severity_sum[tag_id] += severity_weight(severity)
    leaderboard = []
    for tag_id, count in counts.most_common():
        negative_share = negatives[tag_id] / count if count else 0
        avg_severity = severity_sum[tag_id] / count if count else 0
        tag = tag_lookup.get(tag_id)
        leaderboard.append(
            {
                "tag_id": tag_id,
                "tag_name": tag.tag_name if tag else "",
                "count": count,
                "share": count / max(sum(counts.values()), 1),
                "negative_share": round(negative_share, 2),
                "avg_severity": round(avg_severity, 2),
            }
        )
    return leaderboard


def top_negative_drivers(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
    scores: Counter[str] = Counter()
    for item in items:
        if item.get("sentiment") != "negative":
            continue
        severity = severity_weight(item.get("severity"))
        recency = recency_weight(parse_timestamp(item.get("timestamp_utc")))
        for tag_info in item.get("tags", []):
            scores[tag_info["tag_id"]] += severity * recency
    return [{"tag_id": tag_id, "score": round(score, 3)} for tag_id, score in scores.most_common()]


def filter_by_tag_prefix(items: List[Dict[str, Any]], prefix: str) -> List[Dict[str, Any]]:
    return [
        item
        for item in items
        if any(tag["tag_id"].startswith(prefix) for tag in item.get("tags", []))
    ]


def competitor_gaps(
    target_items: List[Dict[str, Any]],
    competitor_items: List[Dict[str, Any]],
) -> List[Dict[str, Any]]:
    def negative_share(items: List[Dict[str, Any]]) -> Dict[str, float]:
        counts = Counter()
        negatives = Counter()
        for item in items:
            for tag in item.get("tags", []):
                tag_id = tag["tag_id"]
                counts[tag_id] += 1
                if item.get("sentiment") == "negative":
                    negatives[tag_id] += 1
        return {tag_id: negatives[tag_id] / counts[tag_id] for tag_id in counts}

    target_neg = negative_share(target_items)
    comp_neg = negative_share(competitor_items)
    gaps = []
    for tag_id, target_share in target_neg.items():
        competitor_share = comp_neg.get(tag_id)
        if competitor_share is None:
            continue
        if target_share > competitor_share:
            gaps.append(
                {
                    "tag_id": tag_id,
                    "target_negative_share": round(target_share, 2),
                    "competitor_negative_share": round(competitor_share, 2),
                    "gap": round(target_share - competitor_share, 2),
                }
            )
    gaps.sort(key=lambda x: x["gap"], reverse=True)
    return gaps


def scores_by_bank(items: List[Dict[str, Any]], tags: List[Tag]) -> Dict[str, Dict[str, float]]:
    tag_map = {tag.tag_id: tag for tag in tags}
    totals: Dict[str, Dict[str, float]] = defaultdict(lambda: {"product": 0.0, "brand": 0.0, "weight": 0.0})
    for item in items:
        bank = item.get("bank", "unknown")
        sentiment = sentiment_value(item.get("sentiment"))
        severity = severity_weight(item.get("severity"))
        recency = recency_weight(parse_timestamp(item.get("timestamp_utc")))
        engagement = engagement_weight(item.get("engagement"))
        base_weight = severity * recency * engagement
        for tag_info in item.get("tags", []):
            tag = tag_map.get(tag_info["tag_id"])
            if not tag:
                continue
            if tag.group_product_experience:
                totals[bank]["product"] += sentiment * base_weight
            if tag.group_brand_experience:
                totals[bank]["brand"] += sentiment * base_weight
            totals[bank]["weight"] += base_weight
    results: Dict[str, Dict[str, float]] = {}
    for bank, values in totals.items():
        weight = values["weight"] or 1.0
        pxs = 50 + 50 * (values["product"] / weight)
        bxs = 50 + 50 * (values["brand"] / weight)
        results[bank] = {"PXS": round(max(min(pxs, 100), 0), 2), "BXS": round(max(min(bxs, 100), 0), 2)}
    return results


def rating_index(items: List[Dict[str, Any]]) -> Optional[float]:
    ratings = [item.get("rating") for item in items if item.get("rating") is not None]
    if not ratings:
        return None
    avg_rating = sum(ratings) / len(ratings)
    return round((avg_rating - 1) / 4 * 100, 2)


def combined_app_score(pxs: float, rating_idx: Optional[float]) -> Optional[float]:
    if rating_idx is None:
        return None
    return round(0.6 * rating_idx + 0.4 * pxs, 2)


def build_nbas(
    items: List[Dict[str, Any]],
    tags: List[Tag],
    count: int,
    channels: List[str],
    objective_prefix: str,
    include_playbook: bool = False,
) -> List[Dict[str, Any]]:
    tag_map = {tag.tag_id: tag for tag in tags}
    driver_scores = top_negative_drivers(items)
    nbas = []
    for driver in driver_scores[:count]:
        tag = tag_map.get(driver["tag_id"])
        if not tag:
            continue
        entry = {
            "objective": f"{objective_prefix} {tag.tag_name}".strip(),
            "primary_tags": [driver["tag_id"]],
            "channels_impacted": channels,
            "metrics_to_track": ["negative_share", "PXS", "BXS"],
        }
        if include_playbook:
            entry["operational_playbook_steps"] = [
                "Acknowledge within SLA",
                "Provide resolution timeline",
                "Share public status update when relevant",
            ]
            entry["sla_targets"] = {"response_24h": 0.8, "response_48h": 0.95}
        nbas.append(entry)
    return nbas


def churn_risk_index(items: List[Dict[str, Any]], tags: List[Tag]) -> float:
    tag_map = {tag.tag_id: tag for tag in tags}
    total = len(items) or 1
    churn = 0
    for item in items:
        if item.get("sentiment") != "negative":
            continue
        if item.get("severity") not in {"medium", "high"}:
            continue
        if any(tag_map.get(tag["tag_id"], Tag("", "", "", "", "", "", [], "", False, False, False, False)).group_churn_risk for tag in item.get("tags", [])):
            churn += 1
    return round(churn / total, 3)


def summarize_examples(items: List[Dict[str, Any]], max_per_tag: int = 2) -> Dict[str, List[str]]:
    quotes: Dict[str, List[str]] = defaultdict(list)
    for item in items:
        for tag in item.get("tags", []):
            tag_id = tag["tag_id"]
            if len(quotes[tag_id]) < max_per_tag and item.get("text"):
                quotes[tag_id].append(item["text"][:180])
    return quotes


def build_insights_reviews(
    target_items: List[Dict[str, Any]],
    competitor_items: List[Dict[str, Any]],
    tags: List[Tag],
) -> Dict[str, Any]:
    items_by_bank: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for item in target_items + competitor_items:
        items_by_bank[item["bank"]].append(item)
    ratings_by_bank = []
    for bank, items in items_by_bank.items():
        ratings = ratings_distribution(items)
        ratings_by_bank.append({"bank": bank, **ratings})
    return {
        "summary": {"banks_covered": list(items_by_bank.keys()), "total_reviews": len(target_items) + len(competitor_items)},
        "tables": {
            "ratings_by_bank": ratings_by_bank,
            "tag_leaderboard": tag_leaderboard(target_items + competitor_items, tags),
            "negative_drivers": top_negative_drivers(target_items + competitor_items),
            "onboarding_blockers": tag_leaderboard(filter_by_tag_prefix(target_items, "DX1"), tags),
            "reliability_issues": tag_leaderboard(filter_by_tag_prefix(target_items, "DX4"), tags),
            "competitor_gaps": competitor_gaps(target_items, competitor_items),
        },
        "trends": {"review_volume_weekly": weekly_trend(target_items + competitor_items)},
        "example_quotes": summarize_examples(target_items + competitor_items),
    }


def build_insights_facebook(
    owned_items: List[Dict[str, Any]],
    earned_items: List[Dict[str, Any]],
    tags: List[Tag],
) -> Dict[str, Any]:
    def weighted_leaderboard(items: List[Dict[str, Any]]) -> List[Dict[str, Any]]:
        scores = Counter()
        neg_scores = Counter()
        for item in items:
            weight = engagement_weight(item.get("engagement"))
            for tag in item.get("tags", []):
                scores[tag["tag_id"]] += weight
                if item.get("sentiment") == "negative":
                    neg_scores[tag["tag_id"]] += weight
        return [
            {
                "tag_id": tag_id,
                "weighted_engagement": round(score, 2),
                "weighted_negative": round(neg_scores[tag_id], 2),
            }
            for tag_id, score in scores.most_common()
        ]

    return {
        "owned": {
            "tag_leaderboard": weighted_leaderboard(owned_items),
            "negative_tags": weighted_leaderboard([item for item in owned_items if item.get("sentiment") == "negative"]),
        },
        "earned": {
            "tag_leaderboard": weighted_leaderboard(earned_items),
            "negative_tags": weighted_leaderboard([item for item in earned_items if item.get("sentiment") == "negative"]),
        },
        "comparisons": {
            "earned_sentiment_by_bank": [
                {
                    "bank": bank,
                    "negative_share": round(
                        sum(1 for item in items if item.get("sentiment") == "negative") / max(len(items), 1),
                        2,
                    ),
                }
                for bank, items in group_by_bank(earned_items).items()
            ]
        },
        "example_threads": summarize_examples(owned_items + earned_items),
    }


def group_by_bank(items: List[Dict[str, Any]]) -> Dict[str, List[Dict[str, Any]]]:
    grouped: Dict[str, List[Dict[str, Any]]] = defaultdict(list)
    for item in items:
        grouped[item.get("bank", "unknown")].append(item)
    return grouped


def resolve_bank_mentions(items: List[Dict[str, Any]], banks: List[str]) -> List[Dict[str, Any]]:
    resolved: List[Dict[str, Any]] = []
    patterns = {bank: re.compile(re.escape(bank), re.IGNORECASE) for bank in banks}
    for item in items:
        text = item.get("text") or ""
        mentions = [bank for bank, pattern in patterns.items() if pattern.search(text)]
        if not mentions:
            item["bank"] = item.get("bank") or "unknown"
            item["mention_candidates"] = []
            resolved.append(item)
            continue
        if len(mentions) == 1:
            item["bank"] = mentions[0]
            item["mention_candidates"] = mentions
            resolved.append(item)
            continue
        for bank in mentions:
            derived = dict(item)
            derived["bank"] = bank
            derived["mention_candidates"] = mentions
            resolved.append(derived)
    return resolved


def compute_scores_reviews(items: List[Dict[str, Any]], tags: List[Tag]) -> Dict[str, Any]:
    scores = scores_by_bank(items, tags)
    output = {}
    for bank, values in scores.items():
        rating_idx = rating_index([item for item in items if item.get("bank") == bank])
        output[bank] = {
            "PXS_reviews": values["PXS"],
            "BXS_reviews": values["BXS"],
            "rating_index": rating_idx,
            "combined_app_score": combined_app_score(values["PXS"], rating_idx),
        }
    return output


def compute_scores_facebook(items: List[Dict[str, Any]], tags: List[Tag]) -> Dict[str, Any]:
    scores = scores_by_bank(items, tags)
    return {bank: {"PXS_facebook": values["PXS"], "BXS_facebook": values["BXS"]} for bank, values in scores.items()}


def compute_scores_overall(
    reviews: List[Dict[str, Any]],
    facebook: List[Dict[str, Any]],
    tags: List[Tag],
) -> Dict[str, Any]:
    overall = {}
    banks = set([item.get("bank") for item in reviews + facebook])
    review_scores = scores_by_bank(reviews, tags)
    fb_scores = scores_by_bank(facebook, tags)
    for bank in banks:
        r = review_scores.get(bank, {"PXS": 50, "BXS": 50})
        f = fb_scores.get(bank, {"PXS": 50, "BXS": 50})
        weight_reviews = len([item for item in reviews if item.get("bank") == bank])
        weight_fb = len([item for item in facebook if item.get("bank") == bank])
        total = weight_reviews + weight_fb or 1
        pxs = (r["PXS"] * weight_reviews + f["PXS"] * weight_fb) / total
        bxs = (r["BXS"] * weight_reviews + f["BXS"] * weight_fb) / total
        overall[bank] = {
            "PXS_overall": round(pxs, 2),
            "BXS_overall": round(bxs, 2),
            "confidence": round(min(total / 50, 1), 2),
        }
    return overall


def merge_driver_summary(items: List[Dict[str, Any]], tags: List[Tag], positive: bool) -> List[Dict[str, Any]]:
    tag_map = {tag.tag_id: tag for tag in tags}
    counts = Counter()
    for item in items:
        if (item.get("sentiment") == "positive") != positive:
            continue
        for tag in item.get("tags", []):
            counts[tag["tag_id"]] += 1
    summary = []
    for tag_id, count in counts.most_common(10):
        tag = tag_map.get(tag_id)
        summary.append({"tag_id": tag_id, "tag_name": tag.tag_name if tag else "", "count": count})
    return summary


def build_overall_nbas(
    reviews: List[Dict[str, Any]],
    facebook: List[Dict[str, Any]],
    tags: List[Tag],
    count: int,
) -> List[Dict[str, Any]]:
    combined = reviews + facebook
    drivers = top_negative_drivers(combined)
    nbas = []
    for driver in drivers[:count]:
        tag_id = driver["tag_id"]
        nbas.append(
            {
                "objective": f"Reduce churn risk from {tag_id}",
                "primary_tags": [tag_id],
                "workflow_source": "both",
                "estimated_pxs_lift": round(driver["score"] * 2, 2),
                "estimated_bxs_lift": round(driver["score"], 2),
                "churn_risk_reduction": round(driver["score"] / 10, 3),
            }
        )
    return nbas


def build_summary(
    target_bank: str,
    competitor_banks: List[str],
    scores_overall: Dict[str, Any],
    reviews_insights: Dict[str, Any],
    facebook_insights: Dict[str, Any],
    nbas: List[Dict[str, Any]],
) -> Dict[str, Any]:
    top_competitor = competitor_banks[0] if competitor_banks else None
    return {
        "current_state": {
            "target_bank": target_bank,
            "target_scores": scores_overall.get(target_bank),
            "top_competitor": top_competitor,
            "competitor_scores": scores_overall.get(top_competitor) if top_competitor else None,
        },
        "top_pain_points": reviews_insights["tables"]["negative_drivers"][:5],
        "top_opportunities": facebook_insights["owned"]["tag_leaderboard"][:5],
        "top_nbas": nbas[:5],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Banking CX analytics copilot")
    parser.add_argument("input_json", help="Path to input JSON payload")
    parser.add_argument("output_json", help="Path to output JSON")
    args = parser.parse_args()

    with open(args.input_json, "r", encoding="utf-8") as handle:
        payload = json.load(handle)

    tag_dict = payload.get("TAG_DICTIONARY_JSON", [])
    tags = load_tags(tag_dict)

    target_bank = payload.get("TARGET_BANK", "TargetBank")
    competitor_banks = payload.get("COMPETITOR_BANKS", [])
    tagging_mode = payload.get("TAGGING_MODE", "hybrid_regex_semantic")
    max_tags = payload.get("MAX_TAGS_PER_ITEM", 4)
    nba_count = payload.get("X", 10)

    target_reviews = normalize_items(
        payload.get("TARGET_REVIEWS", []), target_bank, "target_reviews", "google_play", "MobileApp_Main"
    )
    competitor_reviews = []
    for bank in competitor_banks:
        competitor_reviews.extend(
            normalize_items(payload.get("COMPETITOR_REVIEWS", []), bank, "competitor_reviews", "google_play", "MobileApp_Main")
        )

    target_owned = normalize_items(
        payload.get("TARGET_FACEBOOK_OWNED", []), target_bank, "target_facebook_owned", "facebook_owned", "FacebookPage"
    )
    earned = normalize_items(
        payload.get("EARNED_FACEBOOK_PAGES", []),
        target_bank,
        "facebook_earned",
        "facebook_earned",
        "FacebookPage",
    )
    earned_resolved = resolve_bank_mentions(earned, [target_bank] + competitor_banks)

    tagged_reviews = tag_items(target_reviews + competitor_reviews, tags, tagging_mode, max_tags)
    tagged_facebook = tag_items(target_owned + earned_resolved, tags, tagging_mode, max_tags)

    reviews_by_bank = group_by_bank(tagged_reviews)
    tagged_target_reviews = reviews_by_bank.get(target_bank, [])
    tagged_competitor_reviews = [item for item in tagged_reviews if item.get("bank") != target_bank]

    insights_reviews = build_insights_reviews(tagged_target_reviews, tagged_competitor_reviews, tags)
    insights_facebook = build_insights_facebook(
        [item for item in tagged_facebook if item.get("source_set") == "target_facebook_owned"],
        [item for item in tagged_facebook if item.get("source_set") == "facebook_earned"],
        tags,
    )

    scores_reviews = compute_scores_reviews(tagged_reviews, tags)
    scores_facebook = compute_scores_facebook(tagged_facebook, tags)
    scores_overall = compute_scores_overall(tagged_reviews, tagged_facebook, tags)

    nbas_reviews = build_nbas(tagged_reviews, tags, nba_count, ["google_play", "apple_app_store"], "Fix")
    nbas_facebook = build_nbas(
        tagged_facebook,
        tags,
        nba_count,
        ["facebook_owned", "facebook_earned"],
        "Improve",
        include_playbook=True,
    )
    nbas_overall = build_overall_nbas(tagged_reviews, tagged_facebook, tags, nba_count)

    output = {
        "TAGGED_OUTPUT": {"TAGGED_REVIEWS": tagged_reviews, "TAGGED_FACEBOOK": tagged_facebook},
        "INSIGHTS_OUTPUT": {
            "INSIGHTS_REVIEWS_JSON": insights_reviews,
            "INSIGHTS_FACEBOOK_JSON": insights_facebook,
        },
        "SCORES_OUTPUT": {
            "SCORES_REVIEWS_JSON": scores_reviews,
            "SCORES_FACEBOOK_JSON": scores_facebook,
            "SCORES_OVERALL_JSON": scores_overall,
        },
        "NBA_OUTPUT": {
            "NBAS_REVIEWS_JSON": nbas_reviews,
            "NBAS_FACEBOOK_JSON": nbas_facebook,
            "NBAS_OVERALL_JSON": nbas_overall,
        },
        "SUMMARY": build_summary(
            target_bank,
            competitor_banks,
            scores_overall,
            insights_reviews,
            insights_facebook,
            nbas_overall,
        ),
        "NOTES": {
            "missing_fields": [
                "engagement" if not any(item.get("engagement") for item in tagged_facebook) else None,
                "rating" if not any(item.get("rating") for item in tagged_reviews) else None,
            ],
            "ambiguities": [item.get("item_id") for item in tagged_facebook if item.get("bank") == "unknown"],
            "low_confidence_tags": [
                {"item_id": item["item_id"], "tag_id": tag["tag_id"]}
                for item in tagged_reviews + tagged_facebook
                for tag in item.get("tags", [])
                if tag["confidence"] < 0.5
            ],
        },
    }

    with open(args.output_json, "w", encoding="utf-8") as handle:
        json.dump(output, handle, ensure_ascii=False, indent=2)

    print(json.dumps(output["SUMMARY"], ensure_ascii=False, indent=2))
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
