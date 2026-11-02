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
7. Include ALL instructions from the retrieved context that directly answer the engineer's question. Do not stop after finding only one relevant instruction.8. Do not omit relevant instructions just because one instruction already answers part of the question.
9. Write exactly ONE factual statement per line.
10. Every factual statement MUST end with its own source marker on the SAME line.
11. NEVER place citations on a separate line or combine citations at the end.
12. Repeat the source number for every statement supported by that source.
13. Before submitting, check that EVERY factual line ends with [Sources: N].
14. If a line does not have a citation, rewrite it with the correct citation or remove it.
15. Use this exact source marker format: [Sources: 2]
16. Use only source numbers provided in the context.
17. Never output section names, page labels, or content labels as a replacement for an answer.
18. If the context does not answer the question, output exactly:
INSUFFICIENT_INFORMATION

EXAMPLE:

Question: What should I do before maintenance?

Context:
[Source 1]
Content: Switch off power before maintenance.
Wear protective gloves.

[Source 2]
Content: Check the power supply before starting.

Correct answer:
Switch off power before maintenance. [Sources: 1]
Wear protective gloves. [Sources: 1]

Incorrect answer:
Switch off power before maintenance. [Sources: 1]
Wear protective gloves. [Sources: 2]

NOW ANSWER THE ACTUAL QUESTION.

MANUAL CONTEXT:
{context}

ENGINEER QUESTION:
{question}

ANSWER:
"""

    return prompt