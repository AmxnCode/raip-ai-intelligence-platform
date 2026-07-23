import chromadb
from typing import Optional
from app.core.config import get_settings
from app.core.logging import get_logger

logger = get_logger("vector_store")

settings = get_settings()


class VectorStore:
    def __init__(self):
        self.client = chromadb.PersistentClient(path=settings.CHROMA_PERSIST_DIR)

    def get_or_create_collection(self, name: str, metadata: Optional[dict] = None):
        return self.client.get_or_create_collection(
            name=name,
            metadata=metadata or {"hnsw:space": "cosine"},
        )

    async def add_documents(
        self,
        collection_name: str,
        documents: list[str],
        metadatas: list[dict],
        ids: list[str],
    ) -> dict:
        collection = self.get_or_create_collection(collection_name)
        collection.add(documents=documents, metadatas=metadatas, ids=ids)
        logger.info("docs_added", collection=collection_name, count=len(documents))
        return {"added": len(documents), "collection": collection_name}

    async def search(
        self,
        collection_name: str,
        query: str,
        n_results: int = 5,
        where: Optional[dict] = None,
    ) -> list[dict]:
        collection = self.get_or_create_collection(collection_name)
        kwargs = {"query_texts": [query], "n_results": n_results}
        if where:
            kwargs["where"] = where

        results = collection.query(**kwargs)

        docs = []
        for i in range(len(results["documents"][0])):
            docs.append({
                "content": results["documents"][0][i],
                "metadata": results["metadatas"][0][i] if results["metadatas"] else {},
                "id": results["ids"][0][i],
                "distance": results["distances"][0][i] if results["distances"] else 0,
            })
        return docs

    async def get_all_metadata(self, collection_name: str) -> list[dict]:
        collection = self.get_or_create_collection(collection_name)
        result = collection.get(include=["metadatas"])
        return result.get("metadatas") or []

    async def count(self, collection_name: str) -> int:
        collection = self.get_or_create_collection(collection_name)
        return collection.count()

    async def delete_by_metadata(self, collection_name: str, where: dict) -> None:
        collection = self.get_or_create_collection(collection_name)
        existing = collection.get(where=where, include=[])
        if existing["ids"]:
            collection.delete(ids=existing["ids"])
            logger.info("docs_deleted", collection=collection_name, count=len(existing["ids"]), where=where)

    async def browse(
        self,
        collection_name: str,
        limit: int = 25,
        offset: int = 0,
        where: Optional[dict] = None,
    ) -> tuple[list[dict], int]:
        collection = self.get_or_create_collection(collection_name)
        matching_ids = collection.get(where=where, include=[])["ids"]
        total = len(matching_ids)

        page_ids = matching_ids[offset:offset + limit]
        if not page_ids:
            return [], total

        result = collection.get(ids=page_ids, include=["documents", "metadatas"])
        items = [
            {"id": id_, "content": doc, "metadata": meta}
            for id_, doc, meta in zip(result["ids"], result["documents"], result["metadatas"])
        ]
        return items, total

    async def delete_collection(self, name: str):
        self.client.delete_collection(name)
        logger.info("collection_deleted", name=name)

    def list_collections(self) -> list[str]:
        return [c.name for c in self.client.list_collections()]


vector_store = VectorStore()
