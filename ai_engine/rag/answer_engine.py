
import re

from .qdrant_store import search_chunks
from .embeddings import generate_embedding
from .citation_validator import validate_citations


def filter_relevant_chunks(question: str, chunks: list[dict]) -> list[dict]:
    """Select evidence relevant to the question."""

    alarm_codes = set(
        re.findall(r"\bE\d+\b", question.upper())
    )

    if not alarm_codes:
        return chunks

    relevant_chunks = []

    for chunk in chunks:
        section = chunk.get("section_path", "").lower()
        content = chunk.get("content", "")

        if any(code.lower() in section for code in alarm_codes):
            relevant_chunks.append(chunk)
            continue

        if "alarm reference" in section or "alarm codes" in section:
            for code in alarm_codes:
                match = re.search(
                    rf"\b{re.escape(code)}\b(.*?)(?=\bE\d+\b|\Z)",
                    content,
                    re.IGNORECASE | re.DOTALL
                )

                if match:
                    filtered_chunk = chunk.copy()
                    filtered_chunk["content"] = (
                        code + " " + match.group(1).strip()
                    )
                    relevant_chunks.append(filtered_chunk)
                    break

    return relevant_chunks


def check_answerability(question: str, chunks: list[dict]) -> bool:
    """
    Conservative check that the retrieved evidence addresses
    the main subject of the question.
    """

    question_lower = question.lower()

    # Topics that require explicit evidence in the manual.
    topic_requirements = {
        "warranty": ["warranty"],
        "price": ["price", "cost"],
        "cost": ["price", "cost"],
        "replacement procedure": ["replacement procedure"],
        "repair procedure": ["repair procedure"],
    }

    combined_content = " ".join(
        chunk.get("content", "").lower()
        for chunk in chunks
    )

    for topic, required_terms in topic_requirements.items():
        if topic in question_lower:
            return any(
                term in combined_content
                for term in required_terms
            )

    return bool(chunks)


def answer_question(question: str, machine_id: str, manual_ids=None):
    """Generate extractive answers from machine-specific evidence."""

    if not question.strip() or not machine_id:
        raise ValueError("Question and machine_id are required.")

    query_embedding = generate_embedding(question)

    retrieved_chunks = search_chunks(
        query_embedding=query_embedding,
        machine_id=machine_id,
        limit=10,
        manual_id=manual_ids
    )

    if not retrieved_chunks:
        return "INSUFFICIENT_INFORMATION"

    retrieved_chunks = filter_relevant_chunks(
        question,
        retrieved_chunks
    )

    if not retrieved_chunks:
        return "INSUFFICIENT_INFORMATION"

    if not check_answerability(question, retrieved_chunks):
        return "INSUFFICIENT_INFORMATION"

    answer_lines = []

    for index, chunk in enumerate(retrieved_chunks, start=1):
        content = chunk.get("content", "").strip()

        if not content:
            continue

        statement = re.sub(r"\s+", " ", content).strip()

        answer_lines.append(
            f"{statement} [Sources: {index}]"
        )

    if not answer_lines:
        return "INSUFFICIENT_INFORMATION"

    answer = "\n".join(answer_lines)

    validation = validate_citations(answer, retrieved_chunks)

    if not validation["is_valid"]:
        print("CITATION VALIDATION FAILED:", validation)
        return "INSUFFICIENT_INFORMATION"

    return answer
