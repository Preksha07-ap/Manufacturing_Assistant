from rag.document_processor import process_document


pdf_path = "ai_engine/test_data/sample_manual.pdf"

result = process_document(pdf_path)

print("Total pages:", result["total_pages"])

print("\nTable of Contents:")
for entry in result["toc"]:
    print(entry)

print("\nDocument hierarchy:")


def display_sections(sections, indent=0):
    for section in sections:
        prefix = " " * indent

        print(
            prefix
            + f"{section.section_number or ''} "
            + f"{section.title} (Page {section.page_number})"
        )

        if section.content:
            for line in section.content.splitlines():
                print(" " * (indent + 2) + line)

        display_sections(section.children, indent + 4)


display_sections(result["sections"])