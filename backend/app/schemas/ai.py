from pydantic import BaseModel
from typing import Optional, List, Dict, Any


class CopywriterRequest(BaseModel):
    product_id: int
    content_type: str = "instagram"  # "description" | "instagram" | "tiktok" | "whatsapp"
    tone: str = "elegan"  # "elegan" | "santai" | "persuasif" | "promo"


class CopywriterResponse(BaseModel):
    product_name: str
    content_type: str
    tone: str
    result: str
    hashtags: List[str]
    source: str  # "gemini" | "local-fallback"


class StoreAnalysisResponse(BaseModel):
    summary: str
    highlights: List[str]
    recommendations: List[str]
    metrics: Dict[str, Any]
    source: str


class StoreChatRequest(BaseModel):
    message: str


class StoreChatResponse(BaseModel):
    reply: str
    suggested_products: List[Dict[str, Any]]
    source: str