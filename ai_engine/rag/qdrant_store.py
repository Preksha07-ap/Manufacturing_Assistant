
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue
)


# ==========================================
# QDRANT CONNECTION
# ==========================================

client = QdrantClient(
    url="http://localhost:6333"
)


def get_qdrant_client():
    """
    Return the Qdrant client connection.
    """
    return client


# ==========================================
# COLLECTION CONFIGURATION
# ==========================================

COLLECTION_NAME = "machine_manuals"
VECTOR_SIZE = 768


def create_collection():
    """
    Create the machine manuals collection if it doesn't exist.
    """

    if not client.collection_exists(COLLECTION_NAME):

        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(
                size=VECTOR_SIZE,
                distance=Distance.COSINE
            )
        )

        print(f"Collection '{COLLECTION_NAME}' created.")

    else:
        print(f"Collection '{COLLECTION_NAME}' already exists.")


# ==========================================
# STORE DOCUMENT CHUNKS
# ==========================================

def store_chunks(
    chunks: list[dict],
    embeddings: list[list[float]]
):
    """
    Store document chunks and their embeddings in Qdrant.
    """

    if len(chunks) != len(embeddings):
        raise ValueError(
            "Number of chunks must match number of embeddings."
        )

    points = []

    for chunk, embedding in zip(chunks, embeddings):

        point = PointStruct(
            id=chunk["chunk_id"],
            vector=embedding,
            payload=chunk
        )

        points.append(point)

    client.upsert(
        collection_name=COLLECTION_NAME,
        points=points
    )

    print(
        f"Successfully stored {len(points)} chunks in Qdrant."
    )


# ==========================================
# MACHINE-SPECIFIC DOCUMENT RETRIEVAL
# ==========================================

def search_chunks(
    query_embedding: list[float],
    machine_id: str,
    limit: int = 3,
    manual_id: str = None
):
    """
    Search relevant chunks for a specific machine
    and optionally a specific manual.
    """

    if not machine_id:
        raise ValueError("machine_id is required for retrieval.")

    conditions = [
        FieldCondition(
            key="machine_id",
            match=MatchValue(value=machine_id)
        )
    ]

    if manual_id:
        conditions.append(
            FieldCondition(
                key="manual_id",
                match=MatchValue(value=manual_id)
            )
        )

    search_filter = Filter(must=conditions)

    results = client.query_points(
        collection_name=COLLECTION_NAME,
        query=query_embedding,
        query_filter=search_filter,
        limit=limit,
        with_payload=True
    ).points

    return [
        {
            "chunk_id": str(point.id),
            "score": point.score,
            "content": point.payload.get("content"),
            "machine_id": point.payload.get("machine_id"),
            "manual_id": point.payload.get("manual_id"),
            "section_path": point.payload.get("section_path"),
            "page_number": point.payload.get("page_number")
        }
        for point in results
    ]

# ==========================================
# RECREATE COLLECTION
# ==========================================

def recreate_collection():
    """
    Delete and recreate the Qdrant collection.

    WARNING: This deletes ALL existing points.
    Use only for controlled testing.
    """

    if client.collection_exists(COLLECTION_NAME):

        client.delete_collection(COLLECTION_NAME)

        print("Old collection deleted.")

    create_collection()
