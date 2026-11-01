import re


def is_toc_page(page_text: str) -> bool:
    """
    Check whether a PDF page is likely a Table of Contents page.
    """

    text = page_text.lower()

    # Check for common Table of Contents titles
    toc_keywords = [
        "table of contents",
        "contents",
        "index of contents"
    ]

    if any(keyword in text for keyword in toc_keywords):
        return True

    # Count lines that look like ToC entries
    toc_pattern = (
        r"^\d+(?:\.\d+)*\s+.+?\.{2,}\s*\d+$"
    )

    matching_lines = 0

    for line in page_text.splitlines():
        if re.match(toc_pattern, line.strip()):
            matching_lines += 1

    return matching_lines >= 3