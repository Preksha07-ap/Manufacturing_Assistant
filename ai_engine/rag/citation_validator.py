
import re


def validate_citations(answer: str, retrieved_chunks: list[dict]) -> dict:
    """
    Validate that:
    1. At least one citation exists.
    2. Every citation matches a retrieved source.
    3. Every non-empty factual answer line ends with a citation.
    """
        # An insufficient-information response does not need citations.
    if answer.strip() == "INSUFFICIENT_INFORMATION":
        return {
            "is_valid": True,
            "citations_found": 0,
            "invalid_citations": [],
            "uncited_lines": []
        }

    valid_sources = {
        (
            chunk.get("section_path"),
            str(chunk.get("page_number"))
        )
        for chunk in retrieved_chunks
    }

    citation_pattern = (
        r"\[Source:\s*(.*?),\s*Page:\s*(\d+)\]"
    )

    citations = re.findall(citation_pattern, answer)

    invalid_citations = []

    for section, page in citations:
        if (section.strip(), page) not in valid_sources:
            invalid_citations.append({
                "section": section.strip(),
                "page": page
            })

    uncited_lines = []

    for line in answer.splitlines():
        line = line.strip()

        if not line:
            continue

        # Ignore Markdown headings.
        if line.startswith("#"):
            continue

        # Remove Markdown formatting before checking.
        clean_line = line.replace("**", "").strip()

        if not re.search(citation_pattern + r"\s*$", clean_line):
            uncited_lines.append(line)

    return {
        "is_valid": (
            len(citations) > 0
            and len(invalid_citations) == 0
            and len(uncited_lines) == 0
        ),
        "citations_found": len(citations),
        "invalid_citations": invalid_citations,
        "uncited_lines": uncited_lines
    }
