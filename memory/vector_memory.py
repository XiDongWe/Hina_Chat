"""
Vector memory — stores conversation history and retrieves relevant context.
Uses ChromaDB with local embedding model.
"""

import uuid
from datetime import datetime
from pathlib import Path
from typing import Optional

MEMORY_DIR = Path(__file__).resolve().parent.parent / ".memory"


class VectorMemory:
    """Persistent conversation memory using vector search."""

    def __init__(self, persist_dir: str | Path = MEMORY_DIR):
        self.persist_dir = Path(persist_dir)
        self.persist_dir.mkdir(parents=True, exist_ok=True)
        self.collection = None
        self._ready = False
        self._init_db()

    def _init_db(self):
        """Initialize ChromaDB with sentence-transformers embedding."""
        try:
            import chromadb
            from chromadb.utils import embedding_functions

            ef = embedding_functions.SentenceTransformerEmbeddingFunction(
                model_name="all-MiniLM-L6-v2"
            )
            client = chromadb.PersistentClient(str(self.persist_dir))
            self.collection = client.get_or_create_collection(
                name="conversations",
                embedding_function=ef,
                metadata={"hnsw:space": "cosine"},
            )
            self._ready = True
        except Exception as e:
            print(f"[Memory] Failed to init ChromaDB: {e}")
            self._ready = False

    def add(self, user_msg: str, ai_msg: str, metadata: dict | None = None) -> bool:
        """Store a conversation exchange."""
        if not self._ready or not self.collection:
            return False
        doc = f"User: {user_msg}\nAI: {ai_msg}"
        try:
            self.collection.add(
                documents=[doc],
                metadatas=[{
                    "timestamp": datetime.now().isoformat(),
                    "user_msg": user_msg[:200],
                    **(metadata or {}),
                }],
                ids=[str(uuid.uuid4())],
            )
            return True
        except Exception as e:
            print(f"[Memory] Add failed: {e}")
            return False

    def query(self, text: str, n_results: int = 3) -> list[str]:
        """Retrieve top-k most relevant past conversations."""
        if not self._ready or not self.collection:
            return []
        if self.collection.count() == 0:
            return []
        try:
            results = self.collection.query(
                query_texts=[text],
                n_results=min(n_results, self.collection.count()),
            )
            docs = results.get("documents", [[]])[0]
            return docs if docs else []
        except Exception as e:
            print(f"[Memory] Query failed: {e}")
            return []

    @property
    def is_ready(self) -> bool:
        return self._ready

    @property
    def size(self) -> int:
        if self._ready and self.collection:
            try:
                return self.collection.count()
            except:
                pass
        return 0
