
import re


def detect_numbered_heading(text: str):
    """Detect numbered headings in machine manuals."""

    text = text.strip()

    pattern = r"^(\d+(?:\.\d+)*)\.?\s+(.+)$"

    match = re.match(pattern, text)

    if not match:
        return None

    section_number = match.group(1)
    title = match.group(2).strip()

    level = section_number.count(".") + 1

    return {
        "section_number": section_number,
        "title": title,
        "level": level
    }


def detect_uppercase_heading(text: str):
    """Detect headings written predominantly in uppercase."""

    text = text.strip()

    if not text or len(text) < 4:
        return None

    letters = [char for char in text if char.isalpha()]

    if not letters:
        return None

    uppercase_count = sum(
        1 for char in letters if char.isupper()
    )

    uppercase_ratio = uppercase_count / len(letters)

    if uppercase_ratio >= 0.85:
        return {
            "title": text,
            "level": 1,
            "section_number": None
        }

    return None


def detect_heading(text: str):
    """Detect numbered or uppercase headings."""

    result = detect_numbered_heading(text)

    if result:
        return result

    result = detect_uppercase_heading(text)

    if result:
        return result

    return None
