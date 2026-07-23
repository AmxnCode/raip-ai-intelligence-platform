from pydantic import BaseModel, EmailStr, Field
from typing import Optional, List, Any
from datetime import datetime
from enum import Enum


class DepartmentType(str, Enum):
    RND = "r_and_d"
    MARKETING = "marketing"
    SALES = "sales"
    EXECUTIVE = "executive"
    SOCIAL_LISTENING = "social_listening"
    PERFORMANCE_MARKETING = "performance_marketing"


class UserCreate(BaseModel):
    email: str
    password: str
    full_name: Optional[str] = None
    department: Optional[DepartmentType] = None


class UserResponse(BaseModel):
    id: str
    email: str
    full_name: Optional[str]
    department: Optional[DepartmentType]
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True


class Token(BaseModel):
    access_token: str
    token_type: str = "bearer"


class DataSourceCreate(BaseModel):
    name: str
    source_type: str
    department: Optional[DepartmentType] = None


class DataSourceResponse(BaseModel):
    id: str
    name: str
    source_type: str
    row_count: Optional[int]
    status: str
    department: Optional[DepartmentType]
    created_at: datetime

    class Config:
        from_attributes = True


class DataValidationResult(BaseModel):
    is_valid: bool
    total_rows: int
    valid_rows: int
    errors: List[dict]
    warnings: List[dict]
    schema_matches: bool


class QueryRequest(BaseModel):
    question: str
    department: DepartmentType
    model_preference: Optional[str] = None
    context_filters: Optional[dict] = None


class QueryResponse(BaseModel):
    id: str
    answer: str
    sources: List[dict]
    model_used: str
    evaluation_scores: dict
    latency_ms: float
    confidence: float

    class Config:
        from_attributes = True


class PromptTemplateCreate(BaseModel):
    name: str
    department: DepartmentType
    template: str


class PromptTemplateResponse(BaseModel):
    id: str
    name: str
    department: DepartmentType
    template: str
    version: int
    is_active: bool
    performance_score: float

    class Config:
        from_attributes = True


class EvaluationResponse(BaseModel):
    groundedness_score: float
    hallucination_score: float
    confidence_score: float
    citation_coverage: float
    quality_score: float
    is_accepted: bool
    source_verification: dict


class InsightSummary(BaseModel):
    total_queries: int
    avg_confidence: float
    avg_latency_ms: float
    total_cost: float
    top_departments: List[dict]
    recent_queries: List[QueryResponse]
