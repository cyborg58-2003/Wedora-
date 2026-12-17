import os
from typing import List, Optional
from fastapi import FastAPI, Header, HTTPException
from pydantic import BaseModel
from dotenv import load_dotenv

load_dotenv()

INTERNAL_API_KEY = os.getenv("AI_API_KEY", "wedora-internal-ai-secret-change-me")

app = FastAPI(
    title="Wedora AI Microservice",
    version="0.1.0",
    description="Recommendation scoring (M4), Chatbot NLP (M8), Dynamic Pricing (M8), and Review Sentiment/Moderation (M10).",
)


def verify_internal_key(x_api_key: Optional[str]):
    if INTERNAL_API_KEY and x_api_key != INTERNAL_API_KEY:
        raise HTTPException(status_code=401, detail="Invalid internal API key")


class HallCandidate(BaseModel):
    hall_id: int
    estimated_total: float
    capacity: int
    distance_km: float
    avg_rating: float = 0.0
    sentiment_score: float = 0.5
    response_rate: float = 1.0


class SearchPreferences(BaseModel):
    budget: float
    guests: int
    max_km: float = 25.0


class RankRequest(BaseModel):
    halls: List[HallCandidate]
    preferences: SearchPreferences


class SentimentRequest(BaseModel):
    text: str


class PriceSuggestionRequest(BaseModel):
    hall_id: int
    base_price: float
    is_weekend_or_holiday: bool
    is_wedding_season: bool
    occupancy_rate: float
    historical_bookings: int = 0


class ChatRequest(BaseModel):
    session_id: Optional[str] = None
    message: str


@app.get("/health")
def health():
    return {"status": "ok", "service": "wedora-ai"}


@app.post("/api/v1/recommendations/rank")
def rank_halls(payload: RankRequest, x_api_key: Optional[str] = Header(default=None)):
    """Weighted content-based hall ranking per SRDS Section 5.6.5."""
    verify_internal_key(x_api_key)
    prefs = payload.preferences
    results = []
    for h in payload.halls:
        if h.capacity < prefs.guests:
            continue
        budget_fit = 1.0 - min(1.0, abs(h.estimated_total - prefs.budget) / max(prefs.budget, 1.0))
        capacity_fit = 1.0 - min(1.0, (h.capacity - prefs.guests) / max(h.capacity, 1))
        distance_fit = 1.0 - min(1.0, h.distance_km / max(prefs.max_km, 1.0))
        quality = 0.6 * (h.avg_rating / 5.0) + 0.4 * h.sentiment_score
        score = (
            0.30 * budget_fit
            + 0.20 * capacity_fit
            + 0.20 * distance_fit
            + 0.25 * quality
            + 0.05 * h.response_rate
        )
        factors = {
            "budget fit": budget_fit,
            "capacity fit": capacity_fit,
            "nearby location": distance_fit,
            "high rating & sentiment": quality,
        }
        top_reasons = sorted(factors, key=factors.get, reverse=True)[:2]
        results.append(
            {
                "hall_id": h.hall_id,
                "score": round(score, 4),
                "reasons": top_reasons,
            }
        )
    results.sort(key=lambda r: r["score"], reverse=True)
    return {"ranked_halls": results}


@app.post("/api/v1/pricing/suggest")
def suggest_price(payload: PriceSuggestionRequest, x_api_key: Optional[str] = Header(default=None)):
    """Dynamic price band suggestion per SRDS Section 5.6.6."""
    verify_internal_key(x_api_key)
    if payload.historical_bookings < 10:
        return {
            "hall_id": payload.hall_id,
            "demand_level": "Unknown",
            "suggested_price": round(payload.base_price, -2),
            "price_range": [round(payload.base_price * 0.95, -2), round(payload.base_price * 1.05, -2)],
            "low_confidence": True,
            "reason": "Fewer than 10 historical bookings; using baseline.",
        }

    if payload.is_weekend_or_holiday and payload.is_wedding_season and payload.occupancy_rate > 0.80:
        low, high, level, reason = 0.15, 0.25, "Very High", "Peak wedding season weekend with >80% occupancy"
    elif (payload.is_weekend_or_holiday or payload.is_wedding_season) and 0.50 <= payload.occupancy_rate <= 0.80:
        low, high, level, reason = 0.05, 0.15, "High", "High weekend/seasonal demand (50%-80% occupancy)"
    elif not payload.is_weekend_or_holiday and not payload.is_wedding_season and payload.occupancy_rate < 0.30:
        low, high, level, reason = -0.20, -0.10, "Low", "Off-season weekday with low occupancy (<30%)"
    else:
        low, high, level, reason = 0.0, 0.0, "Normal", "Standard demand (30%-50% occupancy)"

    mid = (low + high) / 2.0
    return {
        "hall_id": payload.hall_id,
        "demand_level": level,
        "suggested_price": round(payload.base_price * (1.0 + mid), -2),
        "price_range": [
            round(payload.base_price * (1.0 + low), -2),
            round(payload.base_price * (1.0 + high), -2),
        ],
        "low_confidence": False,
        "reason": reason,
    }


@app.post("/api/v1/reviews/analyze")
def analyze_review(payload: SentimentRequest, x_api_key: Optional[str] = Header(default=None)):
    """Baseline sentiment & abuse check stub (SRDS Section 5.6.7 — plug in Hugging Face Transformers)."""
    verify_internal_key(x_api_key)
    text_lower = payload.text.lower()
    abusive_terms = ("scam", "fraud", "idiot", "stupid", "worst", "fake")
    toxicity = 0.8 if any(term in text_lower for term in abusive_terms) else 0.05
    fake_score = 0.7 if len(payload.text.strip()) < 8 else 0.1
    positive_terms = ("great", "excellent", "clean", "best", "good", "amazing", "loved")
    sentiment_score = 0.85 if any(term in text_lower for term in positive_terms) else 0.55
    return {
        "sentiment_label": "positive" if sentiment_score >= 0.6 else "neutral",
        "sentiment_score": sentiment_score,
        "toxicity_score": toxicity,
        "fake_score": fake_score,
        "flagged": toxicity > 0.5 or fake_score > 0.6,
    }


@app.post("/api/v1/chatbot/message")
def chat_message(payload: ChatRequest, x_api_key: Optional[str] = Header(default=None)):
    """Rule-based NLU intent router stub (SRDS Section 5.6.9)."""
    verify_internal_key(x_api_key)
    msg = payload.message.lower()
    if "availab" in msg or "free" in msg or "date" in msg:
        intent, confidence, reply = "check_availability", 0.85, "Please share the hall name and event date so I can check availability."
    elif "cancel" in msg or "refund" in msg:
        intent, confidence, reply = "cancellation_policy", 0.90, "Default refund policy: 30+ days 80%, 15-29 days 50%, 7-14 days 25%, under 7 days 0%."
    elif "price" in msg or "budget" in msg or "cost" in msg:
        intent, confidence, reply = "price_estimate", 0.85, "You can use the Smart Event Budget Estimator with your guest count, menu tier, and services for an exact PKR estimate."
    elif "package" in msg or "menu" in msg:
        intent, confidence, reply = "package_info", 0.85, "Each hall offers Silver, Gold, and Platinum catering tiers along with custom service packages."
    elif "book" in msg:
        intent, confidence, reply = "booking_steps", 0.85, "Select a hall and free slot, lock it with a 30-minute hold, complete advance payment, and accept your digital contract."
    else:
        intent, confidence, reply = "fallback", 0.40, "Sorry, I am not sure. Please contact the hall owner or support."

    return {
        "session_id": payload.session_id,
        "intent": intent,
        "confidence": confidence,
        "reply": reply,
    }
