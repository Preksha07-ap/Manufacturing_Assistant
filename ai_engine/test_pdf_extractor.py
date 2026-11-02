
import pymupdf
from pathlib import Path

from rag.document_processor import process_document
from rag.chunking import create_chunks
from rag.embeddings import generate_ollama_embedding
from rag.embeddings import generate_embedding
from rag.qdrant_store import create_collection, store_chunks


# Step 1: Create a sample PDF

output_path = Path("ai_engine/test_data/sample_manual_test.pdf")
output_path.parent.mkdir(parents=True, exist_ok=True)

doc = pymupdf.open()


# Page 1: Table of Contents

page1 = doc.new_page()
page1.insert_text(
    (72, 72),
    """TABLE OF CONTENTS

1 Introduction .......... 3
2 Safety Instructions ... 4
3 Machine Operation ..... 5
3.1 Starting Machine .... 5
4 Maintenance ........... 6"""
)


# Page 2: Document title and machine details

page2 = doc.new_page()
page2.insert_text(
    (72, 72),
    """SAMPLE MACHINE MANUAL

Machine Name: Industrial Pump X100
Maximum Pressure: 10 bar
Operating Temperature: 80 degrees Celsius"""
)


# Page 3: Introduction

page3 = doc.new_page()
page3.insert_text(
    (72, 72),
    """1 Introduction

This manual provides instructions for operating and maintaining
the Industrial Pump X100.

Read all safety instructions before operating the machine."""
)


# Page 4: Safety Instructions

page4 = doc.new_page()
page4.insert_text(
    (72, 72),
    """2 Safety Instructions

Switch off power before maintenance.
Wear protective gloves.
Never operate above maximum pressure."""
)


# Page 5: Machine Operation

page5 = doc.new_page()
page5.insert_text(
    (72, 72),
    """3 Machine Operation

3.1 Starting Machine

Check the power supply before starting."""
)


# Page 6: Maintenance

page6 = doc.new_page()
page6.insert_text(
    (72, 72),
    """4 Maintenance

Inspect the pump regularly."""
)


# Step 2: Save and close the PDF

doc.save(output_path)
doc.close()

print("Sample PDF created:", output_path)


# Step 3: Create Qdrant collection

create_collection()


# Step 4: Process the PDF

result = process_document(str(output_path))


# Step 5: Display extracted information

print("\nTotal pages:", result["total_pages"])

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


# Step 6: Create structured chunks

chunks = create_chunks(
    result["sections"],
    machine_id="test_machine_001",
    manual_id="test_manual_001"
)

print("\nStructured chunks:")

for chunk in chunks:
    print(chunk)


# Step 7: Check IDs in all chunks

print("\nChecking IDs in all chunks:")

for chunk in chunks:
    print(
        chunk["title"],
        chunk["machine_id"],
        chunk["manual_id"]
    )


# Step 8: Display total number of chunks

print("\nTotal chunks created:", len(chunks))


# Step 9: Store chunks in Qdrant

print("\nStoring chunks in Qdrant...")

store_chunks(chunks)

print("PDF chunks stored successfully in Qdrant!")


# Step 10: Test Ollama embeddings

print("\nTesting Ollama embeddings...")

test_embedding = generate_ollama_embedding(
    "Industrial pump maintenance instructions"
)

print("Embedding generated successfully!")
print("Vector dimensions:", len(test_embedding))
print("First 5 values:", test_embedding[:5])


# Step 11: Test provider-based embeddings

print("\nTesting provider-based embeddings...")

embedding = generate_embedding(
    "Check the industrial pump pressure before operation."
)

print("Provider-based embedding generated!")
print("Vector dimensions:", len(embedding))
