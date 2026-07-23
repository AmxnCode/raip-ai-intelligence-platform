import faiss
import numpy as np
from typing import Optional
from sentence_transformers import SentenceTransformer
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger("faiss_store")
settings = get_settings()


class FAISSStore:
    def __init__(self):
        self.model = SentenceTransformer(settings.EMBEDDING_MODEL)
        self.collections: dict[str, dict] = {}

    def _get_collection(self, name: str) -> dict:
        if name not in self.collections:
            dim = self.model.get_sentence_embedding_dimension()
            index = faiss.IndexFlatIP(dim)
            self.collections[name] = {
                "index": index,
                "documents": [],
                "metadatas": [],
                "ids": [],
            }
        return self.collections[name]

    async def add_documents(
        self,
        collection_name: str,
        documents: list[str],
        metadatas: list[dict],
        ids: list[str],
    ) -> dict:
        col = self._get_collection(collection_name)
        embeddings = self.model.encode(documents, normalize_embeddings=True)
        embeddings_np = np.array(embeddings, dtype="float32")
        col["index"].add(embeddings_np)
        col["documents"].extend(documents)
        col["metadatas"].extend(metadatas)
        col["ids"].extend(ids)
        logger.info("faiss_docs_added", collection=collection_name, count=len(documents))
        return {"added": len(documents), "collection": collection_name}

    async def search(
        self,
        collection_name: str,
        query: str,
        n_results: int = 5,
        where: Optional[dict] = None,
    ) -> list[dict]:
        col = self._get_collection(collection_name)
        if col["index"].ntotal == 0:
            return []

        query_embedding = self.model.encode([query], normalize_embeddings=True)
        query_np = np.array(query_embedding, dtype="float32")
        n_results = min(n_results, col["index"].ntotal)
        distances, indices = col["index"].search(query_np, n_results)

        results = []
        for dist, idx in zip(distances[0], indices[0]):
            if idx < len(col["documents"]):
                results.append({
                    "content": col["documents"][idx],
                    "metadata": col["metadatas"][idx],
                    "id": col["ids"][idx],
                    "distance": float(1 - dist),
                })
        return results

    async def delete_collection(self, name: str):
        if name in self.collections:
            del self.collections[name]
            logger.info("faiss_collection_deleted", name=name)

    def list_collections(self) -> list[str]:
        return list(self.collections.keys())


faiss_store = FAISSStore()
