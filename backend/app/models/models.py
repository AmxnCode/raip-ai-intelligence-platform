import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, DateTime, Text, Float, Boolean, JSON, ForeignKey, Integer, Enum as SAEnum
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from app.core.database import Base
import enum


class DataSourceType(str, enum.Enum):
    CSV = "csv"
    EXCEL = "excel"
    JSON = "json"
    API = "api"
    MANUAL = "manual"


class InsightStatus(str, enum.Enum):
    PENDING = "pending"
    PROCESSING = "processing"
    COMPLETED = "completed"
    FAILED = "failed"


class DepartmentType(str, enum.Enum):
    RND = "r_and_d"
    MARKETING = "marketing"
    SALES = "sales"
    EXECUTIVE = "executive"
    SOCIAL_LISTENING = "social_listening"
    PERFORMANCE_MARKETING = "performance_marketing"


class User(Base):
    __tablename__ = "users"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    email = Column(String(255), unique=True, nullable=False, index=True)
    hashed_password = Column(String(255), nullable=False)
    full_name = Column(String(255))
    department = Column(SAEnum(DepartmentType))
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    queries = relationship("Query", back_populates="user")


class DataSource(Base):
    __tablename__ = "data_sources"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    source_type = Column(SAEnum(DataSourceType), nullable=False)
    file_path = Column(String(500))
    schema_definition = Column(JSON)
    row_count = Column(Integer)
    status = Column(String(50), default="active")
    department = Column(SAEnum(DepartmentType))
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), onupdate=lambda: datetime.now(timezone.utc))
    chunks = relationship("DataChunk", back_populates="source")


class DataChunk(Base):
    __tablename__ = "data_chunks"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_id = Column(UUID(as_uuid=True), ForeignKey("data_sources.id"))
    chunk_index = Column(Integer)
    content = Column(Text)
    metadata = Column(JSON)
    embedding_id = Column(String(255))
    source = relationship("DataSource", back_populates="chunks")


class PromptTemplate(Base):
    __tablename__ = "prompt_templates"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(255), nullable=False)
    department = Column(SAEnum(DepartmentType))
    template = Column(Text, nullable=False)
    version = Column(Integer, default=1)
    is_active = Column(Boolean, default=True)
    performance_score = Column(Float, default=0.0)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))


class Query(Base):
    __tablename__ = "queries"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id"))
    question = Column(Text, nullable=False)
    department = Column(SAEnum(DepartmentType))
    model_used = Column(String(100))
    response = Column(Text)
    sources = Column(JSON)
    evaluation_scores = Column(JSON)
    latency_ms = Column(Float)
    token_count = Column(Integer)
    cost = Column(Float)
    status = Column(SAEnum(InsightStatus), default=InsightStatus.PENDING)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    user = relationship("User", back_populates="queries")


class EvaluationResult(Base):
    __tablename__ = "evaluation_results"
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    query_id = Column(UUID(as_uuid=True), ForeignKey("queries.id"))
    groundedness_score = Column(Float)
    hallucination_score = Column(Float)
    confidence_score = Column(Float)
    citation_coverage = Column(Float)
    quality_score = Column(Float)
    source_verification = Column(JSON)
    is_accepted = Column(Boolean)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
