import asyncio
import httpx
from typing import Optional
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger("ai_gateway")

settings = get_settings()

MODEL_ROUTING = {
    "simple": {"model": "poolside/laguna-s-2.1:free", "description": "Fast, cheap tasks"},
    "complex": {"model": "nvidia/nemotron-3-ultra-550b-a55b:free", "description": "Complex reasoning"},
    "creative": {"model": "openai/gpt-oss-20b:free", "description": "Creative writing"},
    "analysis": {"model": "nvidia/nemotron-3-ultra-550b-a55b:free", "description": "Deep analysis"},
}

# Free-tier models occasionally hit provider-side capacity limits (e.g.
# "ResourceExhausted" from a specific upstream, or a flat 429 "temporarily
# rate-limited upstream"). Each tier falls through to an alternate free model
# instead of surfacing that as a user-facing error.
FALLBACK_CHAIN = {
    "simple": ["poolside/laguna-s-2.1:free", "cohere/north-mini-code:free"],
    "complex": ["nvidia/nemotron-3-ultra-550b-a55b:free", "cohere/north-mini-code:free"],
    "creative": ["openai/gpt-oss-20b:free", "cohere/north-mini-code:free"],
    "analysis": ["nvidia/nemotron-3-ultra-550b-a55b:free", "cohere/north-mini-code:free"],
}

MODEL_COSTS = {
    "poolside/laguna-s-2.1:free": {"input": 0.0, "output": 0.0},
    "poolside/laguna-xs-2.1:free": {"input": 0.0, "output": 0.0},
    "nvidia/nemotron-3-ultra-550b-a55b:free": {"input": 0.0, "output": 0.0},
    "nvidia/nemotron-3-super-120b-a12b:free": {"input": 0.0, "output": 0.0},
    "openai/gpt-oss-20b:free": {"input": 0.0, "output": 0.0},
    "cohere/north-mini-code:free": {"input": 0.0, "output": 0.0},
}


class AIGateway:
    def __init__(self):
        self.base_url = settings.OPENROUTER_BASE_URL
        self.api_key = settings.OPENROUTER_API_KEY
        self.client = httpx.AsyncClient(
            base_url=self.base_url,
            headers={
                "Authorization": f"Bearer {self.api_key}",
                "Content-Type": "application/json",
                "HTTP-Referer": "https://raip.local",
                "X-Title": "RAIP Intelligence Platform",
            },
            timeout=100.0,
        )

    async def route_and_query(
        self,
        messages: list[dict],
        task_type: str = "simple",
        model_override: Optional[str] = None,
        temperature: float = 0.3,
        max_tokens: int = 2000,
    ) -> dict:
        chain = [model_override] if model_override else FALLBACK_CHAIN.get(
            task_type, [MODEL_ROUTING.get(task_type, MODEL_ROUTING["simple"])["model"]]
        )

        last_error: Optional[Exception] = None
        for model_index, model in enumerate(chain):
            payload = {
                "model": model,
                "messages": messages,
                "temperature": temperature,
                "max_tokens": max_tokens,
            }

            logger.info("ai_request", model=model, task_type=task_type, message_count=len(messages))

            max_retries = 3
            for attempt in range(max_retries):
                try:
                    response = await self.client.post("/chat/completions", json=payload)
                    if response.status_code == 429 and attempt < max_retries - 1:
                        wait = 2 ** attempt * 2
                        logger.info("ai_rate_limited", model=model, attempt=attempt, wait_s=wait)
                        await asyncio.sleep(wait)
                        continue
                    response.raise_for_status()
                    data = response.json()

                    if not data.get("choices"):
                        if attempt < max_retries - 1:
                            wait = 2 ** attempt * 2
                            logger.info("ai_empty_response", model=model, attempt=attempt, wait_s=wait, body=str(data)[:200])
                            await asyncio.sleep(wait)
                            continue
                        last_error = RuntimeError(f"Model '{model}' returned no choices: {str(data)[:200]}")
                        break

                    content = data["choices"][0]["message"].get("content") or ""
                    usage = data.get("usage", {})

                    input_tokens = usage.get("prompt_tokens", 0)
                    output_tokens = usage.get("completion_tokens", 0)
                    cost = self._calculate_cost(model, input_tokens, output_tokens)

                    return {
                        "content": content,
                        "model": model,
                        "tokens": {"input": input_tokens, "output": output_tokens, "total": input_tokens + output_tokens},
                        "cost": cost,
                        "finish_reason": data["choices"][0].get("finish_reason"),
                    }
                except httpx.HTTPStatusError as e:
                    logger.error("ai_error", status=e.response.status_code, model=model)
                    last_error = e
                    break
                except Exception as e:
                    logger.error("ai_error", error=str(e), model=model)
                    last_error = e
                    break

            if model_index < len(chain) - 1:
                logger.info("ai_falling_back", failed_model=model, next_model=chain[model_index + 1])

        raise last_error or RuntimeError(f"All models in chain failed for task_type '{task_type}'")

    async def simple_query(self, prompt: str, system_prompt: Optional[str] = None) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        messages.append({"role": "user", "content": prompt})
        result = await self.route_and_query(messages, task_type="simple")
        return result["content"]

    async def complex_query(self, prompt: str, context: str = "", system_prompt: Optional[str] = None) -> str:
        messages = []
        if system_prompt:
            messages.append({"role": "system", "content": system_prompt})
        if context:
            messages.append({"role": "system", "content": f"Context:\n{context}"})
        messages.append({"role": "user", "content": prompt})
        result = await self.route_and_query(messages, task_type="complex")
        return result["content"]

    def _calculate_cost(self, model: str, input_tokens: int, output_tokens: int) -> float:
        costs = MODEL_COSTS.get(model, {"input": 0.0, "output": 0.0})
        return round(
            (input_tokens * costs["input"] + output_tokens * costs["output"]) / 1_000_000,
            6,
        )

    async def close(self):
        await self.client.aclose()
