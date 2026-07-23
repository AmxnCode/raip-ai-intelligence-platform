from typing import Optional
from app.modules.ai_gateway.gateway import AIGateway
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger("evaluation")
settings = get_settings()


class EvaluationEngine:
    def __init__(self):
        self.ai_gateway = AIGateway()

    async def evaluate(
        self,
        question: str,
        answer: str,
        sources: list[dict],
        context: Optional[str] = None,
    ) -> dict:
        groundedness = await self._check_groundedness(answer, sources, context)
        hallucination = await self._detect_hallucination(answer, sources)
        confidence = await self._assess_confidence(answer, question)
        citation_coverage = self._check_citations(answer, sources)
        source_verification = await self._verify_sources(answer, sources)

        quality_score = self._compute_quality(groundedness, hallucination, confidence, citation_coverage)

        is_accepted = (
            groundedness >= settings.GROUNDEDNESS_THRESHOLD
            and hallucination <= settings.HALLUCINATION_THRESHOLD
            and confidence >= settings.CONFIDENCE_THRESHOLD
        )

        logger.info(
            "evaluation_complete",
            groundedness=groundedness,
            hallucination=hallucination,
            confidence=confidence,
            quality=quality_score,
            accepted=is_accepted,
        )

        return {
            "groundedness_score": groundedness,
            "hallucination_score": hallucination,
            "confidence_score": confidence,
            "citation_coverage": citation_coverage,
            "quality_score": quality_score,
            "is_accepted": is_accepted,
            "source_verification": source_verification,
        }

    async def _check_groundedness(self, answer: str, sources: list[dict], context: Optional[str] = None) -> float:
        source_texts = "\n".join([s.get("content", "") for s in sources])
        prompt = f"""Rate how well the answer is grounded in the provided sources on a scale of 0.0 to 1.0.
0.0 = completely unsupported by sources
1.0 = every claim is directly supported by sources

Sources:
{source_texts}

Answer:
{answer}

Return ONLY a number between 0.0 and 1.0:"""

        response = await self.ai_gateway.simple_query(prompt)
        return self._parse_score(response, default=0.5)

    async def _detect_hallucination(self, answer: str, sources: list[dict]) -> float:
        source_texts = "\n".join([s.get("content", "") for s in sources])
        prompt = f"""Rate the hallucination level of the answer on a scale of 0.0 to 1.0.
0.0 = no hallucination (all claims verifiable in sources)
1.0 = heavily hallucinated (most claims not in sources)

Sources:
{source_texts}

Answer:
{answer}

Return ONLY a number between 0.0 and 1.0:"""

        response = await self.ai_gateway.simple_query(prompt)
        return self._parse_score(response, default=0.5)

    async def _assess_confidence(self, answer: str, question: str) -> float:
        prompt = f"""Rate your confidence that this answer correctly addresses the question.
Scale: 0.0 to 1.0

Question: {question}
Answer: {answer}

Return ONLY a number between 0.0 and 1.0:"""

        response = await self.ai_gateway.simple_query(prompt)
        return self._parse_score(response, default=0.5)

    def _check_citations(self, answer: str, sources: list[dict]) -> float:
        import re
        citations = re.findall(r'\[Source:\s*(.+?)\]', answer)
        if not sources:
            return 1.0
        if not citations:
            return 0.0
        unique_citations = set(c.lower().strip() for c in citations)
        source_names = set(s.get("metadata", {}).get("source_name", "").lower() for s in sources)
        matched = unique_citations.intersection(source_names)
        return min(1.0, len(matched) / max(1, len(sources)))

    async def _verify_sources(self, answer: str, sources: list[dict]) -> dict:
        return {
            "total_sources": len(sources),
            "sources_used_in_answer": len(set(
                s.get("metadata", {}).get("source_name", "")
                for s in sources
                if s.get("metadata", {}).get("source_name", "").lower() in answer.lower()
            )),
            "source_quality_scores": [
                {
                    "source": s.get("metadata", {}).get("source_name", "unknown"),
                    "relevance": s.get("relevance_score", 0),
                }
                for s in sources[:5]
            ],
        }

    def _compute_quality(self, groundedness: float, hallucination: float, confidence: float, citations: float) -> float:
        return round(
            groundedness * 0.35
            + (1 - hallucination) * 0.25
            + confidence * 0.25
            + citations * 0.15,
            4,
        )

    def _parse_score(self, text: str, default: float = 0.5) -> float:
        import re
        numbers = re.findall(r'0?\.\d+|1\.0|0', text.strip())
        if numbers:
            try:
                return float(numbers[0])
            except ValueError:
                pass
        return default


evaluation_engine = EvaluationEngine()
