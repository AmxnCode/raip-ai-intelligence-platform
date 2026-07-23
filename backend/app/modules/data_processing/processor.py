import pandas as pd
from typing import Optional
from app.modules.vector_store.chroma_store import vector_store
from app.core.logging import get_logger

logger = get_logger("data_processing")


class DataProcessor:
    def __init__(self):
        self.chunk_size = 500
        self.chunk_overlap = 50

    async def process_file(
        self,
        file_path: str,
        source_type: str,
        source_name: str,
        collection_name: str,
        source_id: str,
    ) -> dict:
        df = self._load(file_path, source_type)
        df = self._clean(df)
        df = self._normalize(df)
        chunks = self._chunk_dataframe(df, source_name)
        embeddings_data = self._prepare_embeddings(chunks, source_id, source_name)

        await vector_store.add_documents(
            collection_name=collection_name,
            documents=[e["content"] for e in embeddings_data],
            metadatas=[e["metadata"] for e in embeddings_data],
            ids=[e["id"] for e in embeddings_data],
        )

        logger.info("processing_complete", source=source_name, chunks=len(chunks))
        return {
            "source_name": source_name,
            "total_rows": len(df),
            "chunks_created": len(chunks),
            "collection": collection_name,
        }

    async def process_text_documents(
        self,
        documents: list[str],
        metadata: list[dict],
        collection_name: str,
        source_id: str,
    ) -> dict:
        all_chunks = []
        all_meta = []
        all_ids = []

        for doc, meta in zip(documents, metadata):
            text_chunks = self._chunk_text(doc)
            for i, chunk in enumerate(text_chunks):
                import uuid
                chunk_id = str(uuid.uuid4())
                all_chunks.append(chunk)
                all_meta.append({**meta, "chunk_index": i, "source_id": source_id})
                all_ids.append(chunk_id)

        await vector_store.add_documents(
            collection_name=collection_name,
            documents=all_chunks,
            metadatas=all_meta,
            ids=all_ids,
        )

        return {"chunks_indexed": len(all_chunks), "collection": collection_name}

    def _load(self, path: str, source_type: str) -> pd.DataFrame:
        if source_type == "csv":
            return pd.read_csv(path)
        elif source_type in ("excel", "xlsx"):
            return pd.read_excel(path)
        elif source_type == "json":
            return pd.read_json(path)
        raise ValueError(f"Unsupported: {source_type}")

    def _clean(self, df: pd.DataFrame) -> pd.DataFrame:
        df = df.dropna(how="all")
        df = df.drop_duplicates()
        for col in df.select_dtypes(include=["object"]).columns:
            df[col] = df[col].str.strip()
        return df

    def _normalize(self, df: pd.DataFrame) -> pd.DataFrame:
        for col in df.columns:
            if "price" in col.lower() or "cost" in col.lower():
                df[col] = pd.to_numeric(df[col], errors="coerce")
            if "date" in col.lower():
                df[col] = pd.to_datetime(df[col], errors="coerce").dt.isoformat()
        return df

    def _chunk_dataframe(self, df: pd.DataFrame, source_name: str) -> list[str]:
        chunks = []
        for start in range(0, len(df), self.chunk_size):
            batch = df.iloc[start:start + self.chunk_size]
            text = f"Source: {source_name}\n\n"
            for _, row in batch.iterrows():
                row_text = " | ".join(f"{col}: {val}" for col, val in row.items() if pd.notna(val))
                text += row_text + "\n"
            chunks.append(text)
        return chunks

    def _chunk_text(self, text: str) -> list[str]:
        words = text.split()
        if len(words) <= self.chunk_size:
            # Short enough to keep as one chunk — preserve the original
            # newlines/structure instead of collapsing them via split()+join(),
            # since downstream renderers split on "\n" to pull out one field
            # (headline, review body, etc.) from a formatted record.
            return [text]
        chunks = []
        for i in range(0, len(words), self.chunk_size - self.chunk_overlap):
            chunk = " ".join(words[i:i + self.chunk_size])
            if chunk.strip():
                chunks.append(chunk)
        return chunks or [text]

    def _prepare_embeddings(self, chunks: list[str], source_id: str, source_name: str) -> list[dict]:
        import uuid
        return [
            {
                "content": chunk,
                "metadata": {"source_id": source_id, "source_name": source_name, "chunk_index": i},
                "id": str(uuid.uuid4()),
            }
            for i, chunk in enumerate(chunks)
        ]


data_processor = DataProcessor()
