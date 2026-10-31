from rag.document_structure import DocumentSection
from rag.heading_detector import detect_heading
from rag.toc_page_detector import is_toc_page


def build_document_hierarchy(pages: list[dict]):
    """
    Build document hierarchy while skipping Table of Contents pages.
    """

    root_sections = []
    stack = []

    for page in pages:
        page_number = page["page_number"]
        page_text = page["text"]

        # Skip pages identified as Table of Contents
        if is_toc_page(page_text):
            continue

        lines = page_text.splitlines()

        for line in lines:
            line = line.strip()

            if not line:
                continue

            heading = detect_heading(line)

            if heading:
                section = DocumentSection(
                    title=heading["title"],
                    level=heading["level"],
                    page_number=page_number,
                    section_number=heading["section_number"]
                )

                while stack and stack[-1].level >= section.level:
                    stack.pop()

                if stack:
                    stack[-1].children.append(section)
                else:
                    root_sections.append(section)

                stack.append(section)

            elif stack:
                if stack[-1].content:
                    stack[-1].content += "\n"

                stack[-1].content += line

    return root_sections