
from rag.document_structure import DocumentSection
import uuid


def process_section(
    section: DocumentSection,
    chunks: list,
    machine_id: str,
    manual_id: str,
    parent_path: str = ""
):
    """
    Process a section and all its child sections,
    preserving the complete section hierarchy.
    """

    # Build the complete section path
    if parent_path:
        section_path = f"{parent_path} > {section.title}"
    else:
        section_path = section.title

    # Show parent path for debugging

    chunk = {
        "chunk_id": str(uuid.uuid4()),
        "machine_id": machine_id,
        "manual_id": manual_id,
        "section_number": section.section_number,
        "title": section.title,
        "level": section.level,
        "parent_path": parent_path or None,
        "section_path": section_path,
        "page_number": section.page_number,
        "content": section.content
    }

    # Add only sections that contain actual text
    if section.content.strip():
        chunks.append(chunk)

    # Process child sections with the current path
    for child in section.children:
        process_section(
            child,
            chunks,
            machine_id,
            manual_id,
            section_path
        )


def create_chunks(
    sections: list[DocumentSection],
    machine_id: str,
    manual_id: str
):
    """
    Convert all document sections into structured chunks.
    """

    chunks = []

    for section in sections:
        process_section(
            section,
            chunks,
            machine_id,
            manual_id
        )

    return chunks
