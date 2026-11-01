def build_rag_prompt(question: str, retrieved_chunks: list[dict]) -> str:
    """
    Build a strict RAG prompt with numbered sources.
    The LLM must answer the question, not repeat the context.
    """

    context = ""

    for index, chunk in enumerate(retrieved_chunks, start=1):
        context += f"""
[Source {index}]
Section: {chunk.get("section_path")}
Page: {chunk.get("page_number")}
Content: {chunk.get("content")}
"""

    prompt = f"""
You are a question-answering assistant for industrial machine manuals.

YOUR TASK:
Answer the engineer's question using the manual context.
Do NOT summarize or repeat the entire manual context.
Select only the information that directly answers the question.

STRICT RULES:
1. Use only information explicitly stated in the manual context.
2. Do not use outside knowledge.
3. Do not invent, infer, or combine instructions.
4. Do not add safety precautions that are not explicitly stated.
5. Do not add page numbers or technical details unless needed and explicitly supported.
6. Write a direct answer to the engineer's question.
7. Every answer statement must end with its supporting source marker.
8. Use this exact source marker format: [Sources: 2]
9. Use only source numbers provided in the context.
10. Never output section names, page labels, or content labels as a replacement for an answer.
11. If the context does not answer the question, output exactly:
INSUFFICIENT_INFORMATION

EXAMPLE:

Question: What should I do before maintenance?

Context:
[Source 1]
Content: Switch off power before maintenance.

[Source 2]
Content: Wear protective gloves.

Correct answer:
Switch off power before maintenance. [Sources: 1]
Wear protective gloves. [Sources: 2]

Incorrect answer:
[Source 1]
Content: Switch off power before maintenance.

NOW ANSWER THE ACTUAL QUESTION.

MANUAL CONTEXT:
{context}

ENGINEER QUESTION:
{question}

ANSWER:
"""

    return prompt