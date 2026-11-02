
from qdrant_client import QdrantClient
from qdrant_client.models import (
    Distance,
    VectorParams,
    PointStruct,
    Filter,
    FieldCondition,
    MatchValue
)
from .embeddings import generate_embedding


# Qdrant connection
QDRANT_URL = "http://localhost:6333"

client = QdrantClient(
    url=QDRANT_URL
)


# Collection configuration
COLLECTION_NAME = "manufacturing_manuals"

VECTOR_SIZE = 768


def get_qdrant_client():
    """
    Return the Qdrant client connection.
    """
    return client


def create_collection():
    """
    Create the Qdrant collection if it does not already exist.
    """

    existing_collections = client.get_collections().collections

    collection_names = [
        collection.name
        for collection in existing_collections
    ]

    if COLLECTION_NAME not in collection_names:

        client.create_collection(
            collection_name=COLLECTION_NAME,
            vectors_config=VectorParams(
                size=VECTOR_SIZE,
                distance=Distance.COSINE
            )
        )

        print("Qdrant collection created successfully!")

    else:
        print("Qdrant collection already exists.")


def store_chunks(chunks: list):
    """
    Generate embeddings and store structured chunks in Qdrant.
    """

    points = []

    for chunk in chunks:
        embedding = generate_embedding(chunk["content"])

        point = PointStruct(
            id=chunk["chunk_id"],
            vector=embedding,
            payload=chunk
        )

        points.append(point)

    if points:
        client.upsert(
            collection_name=COLLECTION_NAME,
            points=points
        )

    print(f"Successfully stored {len(points)} chunks in Qdrant.")


def search_chunks(
    query: str,
    limit: int = 3,
    machine_id: str = None,
    manual_id: str = None
):
    """
    Search Qdrant for the most relevant manual chunks.
    Supports optional machine and manual filtering.
    """

    query_embedding = generate_embedding(query)

    query_filter = None
    conditions = []

    if machine_id:
        conditions.append(
            FieldCondition(
                key="machine_id",
                match=MatchValue(value=machine_id)
            )
        )

    if manual_id:
        conditions.append(
            FieldCondition(
                key="manual_id",
                match=MatchValue(value=manual_id)
            )
        )

    if conditions:
        query_filter = Filter(must=conditions)

    results = client.query_points(
        collection_name=COLLECTION_NAME,
        query=query_embedding,
        query_filter=query_filter,
        limit=limit,
        with_payload=True
    )

    return results.points
