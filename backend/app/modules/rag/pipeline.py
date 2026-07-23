import uuid
from typing import Optional
from app.modules.ai_gateway.gateway import AIGateway
from app.modules.vector_store.chroma_store import vector_store
from app.core.logging import get_logger

logger = get_logger("rag_pipeline")


class RAGPipeline:
    def __init__(self):
        self.ai_gateway = AIGateway()
        self.vector_store = vector_store

    async def ingest(
        self,
        documents: list[str],
        metadatas: list[dict],
        collection_name: str,
        source_id: str,
    ) -> dict:
        ids = [str(uuid.uuid4()) for _ in documents]
        enriched_metas = []
        for m in metadatas:
            meta = {**m, "source_id": source_id}
            enriched_metas.append(meta)

        result = await self.vector_store.add_documents(
            collection_name=collection_name,
            documents=documents,
            metadatas=enriched_metas,
            ids=ids,
        )
        return result

    async def query(
        self,
        question: str,
        collection_name: str = "default",
        n_results: int = 5,
        system_prompt: Optional[str] = None,
        task_type: str = "complex",
        where: Optional[dict] = None,
    ) -> dict:
        retrieved_docs = await self.vector_store.search(
            collection_name=collection_name,
            query=question,
            n_results=n_results,
            where=where,
        )

        context = "\n\n---\n\n".join([
            f"[Source: {doc['metadata'].get('source_name', 'unknown')}]\n{doc['content']}"
            for doc in retrieved_docs
        ])

        if not system_prompt:
            system_prompt = """You are an AI intelligence analyst. Answer questions based ONLY on the provided context.
If the context doesn't contain enough information, say so clearly.
Always cite your sources using [Source: name] format.
Provide actionable business insights when possible."""

        rag_prompt = f"""Based on the following context, answer the question.

Context:
{context}

Question: {question}

Provide a detailed, accurate answer with source citations."""

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": rag_prompt},
        ]

        result = await self.ai_gateway.route_and_query(
            messages=messages,
            task_type=task_type,
        )

        return {
            "answer": result["content"],
            "sources": [
                {
                    "content": doc["content"][:200],
                    "metadata": doc["metadata"],
                    "relevance_score": 1 - doc["distance"],
                }
                for doc in retrieved_docs
            ],
            "model_used": result["model"],
            "tokens": result["tokens"],
            "cost": result["cost"],
        }

    async def multi_collection_query(
        self,
        question: str,
        collections: list[str],
        n_results: int = 3,
        system_prompt: Optional[str] = None,
    ) -> dict:
        all_docs = []
        for coll in collections:
            docs = await self.vector_store.search(
                collection_name=coll,
                query=question,
                n_results=n_results,
            )
            all_docs.extend(docs)

        all_docs.sort(key=lambda x: x.get("distance", 1))
        top_docs = all_docs[:n_results * 2]

        context = "\n\n---\n\n".join([
            f"[Collection: {doc['metadata'].get('collection', 'unknown')} | Source: {doc['metadata'].get('source_name', 'unknown')}]\n{doc['content']}"
            for doc in top_docs
        ])

        if not system_prompt:
            system_prompt = """You are an AI intelligence analyst with access to multiple data sources.
Synthesize information from all sources to provide comprehensive business insights.
Always cite sources and indicate which data source each insight comes from."""

        messages = [
            {"role": "system", "content": system_prompt},
            {"role": "user", "content": f"Context from multiple sources:\n{context}\n\nQuestion: {question}"},
        ]

        result = await self.ai_gateway.route_and_query(messages=messages, task_type="analysis")
        return {
            "answer": result["content"],
            "sources": [{"content": d["content"][:200], "metadata": d["metadata"]} for d in top_docs],
            "model_used": result["model"],
            "tokens": result["tokens"],
            "cost": result["cost"],
        }
