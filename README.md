# Manufacturing Assistant

AI-powered manufacturing assistant using structure-aware RAG (Retrieval-Augmented Generation) for machine manual understanding, technical question answering, and shop-floor operations.

---

## Architecture & Project Structure

- **`ai_engine/`** — Structure-aware RAG pipeline:
  - PDF text, heading, and Table of Contents (TOC) extraction (`PyMuPDF`)
  - Hierarchical document chunking and metadata preservation
  - Vector embeddings (`nomic-embed-text` via Ollama, or `text-embedding-3-small` via OpenAI)
  - Vector storage and retrieval via Qdrant (`machine_manuals` collection)
  - Grounded answer generation via local Ollama (`gemma:2b`) with citation formatting and validation
- **`backend/`** — Django 5.2 + Django REST Framework API server (`MySQL`):
  - `user_management`: Custom email-based authentication and role-based access (`Admin`, `Engineer`, `Supervisor`)
  - `manufacturing_search`: AI RAG query endpoints, machine management, manual upload/ingestion, query history, admin overview stats, and supervisor floor operations (incidents, sign-offs, broadcasts, handovers, RAG reindexing)
  - `core`: Shared models and management commands (including `seed_data`)
- **`frontend/`** — Role-based web portals served via `serve.py`:
  - Common Login Portal: `/admin/index.html` (or `/`)
  - Admin Dashboard: `/admin/pages/dashboard.html`
  - Engineer Dashboard: `/engineer/index.html`
  - Supervisor Dashboard: `/supervisor/index.html`
- **`docs/`** — Project architecture, API documentation, and database design notes.

---

## Prerequisites

- **Python 3.11+** (with virtual environment `.venv`)
- **MySQL** server
- **Qdrant** (Docker or local service on port `6333`)
- **Ollama** (local service on port `11434`) with models pulled:
  ```powershell
  ollama pull gemma:2b
  ollama pull nomic-embed-text
  ```

---

## Setup

1. **Install Python dependencies:**
   ```powershell
   .venv\Scripts\pip.exe install -r requirements.txt
   ```

2. **Configure environment variables** in `.env` at the project root:
   ```env
   EMBEDDING_PROVIDER=ollama
   OLLAMA_EMBEDDING_MODEL=nomic-embed-text
   OPENAI_EMBEDDING_MODEL=text-embedding-3-small

   DB_NAME=your_db_name
   DB_USER=your_db_user
   DB_PASSWORD=your_db_password
   DB_HOST=localhost
   DB_PORT=3306
   ```

3. **Run database migrations (and optional seed data):**
   ```powershell
   .venv\Scripts\python.exe backend/manage.py migrate
   .venv\Scripts\python.exe backend/manage.py seed_data
   ```

---

## Running the Application

Start the four services in separate terminals:

### Terminal 1 — Qdrant Vector Database
```powershell
# If using Docker:
docker run -p 6333:6333 qdrant/qdrant

# If already installed as a service, verify it is running:
Invoke-WebRequest http://localhost:6333/collections -UseBasicParsing
```

### Terminal 2 — Ollama LLM & Embeddings
```powershell
# Start Ollama (if not already running as a background service):
ollama serve

# Verify gemma:2b and nomic-embed-text are loaded:
ollama list
```

### Terminal 3 — Django Backend API (Port 8000)
```powershell
cd "e:\MRIT\hackathon - Copy\manufacturing-assistant"
.venv\Scripts\python.exe backend/manage.py runserver 8000
```

### Terminal 4 — Frontend Dev Server (Port 3000)
```powershell
cd "e:\MRIT\hackathon - Copy\manufacturing-assistant\frontend"
python serve.py 3000
```

Once running, open `http://localhost:3000` in your browser to access the login portal.

---

## Testing

- **End-to-end RAG + LLM + API check:**
  ```powershell
  .venv\Scripts\python.exe e2e_test.py
  ```
- **AI engine unit/pipeline scripts:**
  ```powershell
  .venv\Scripts\python.exe ai_engine/test_pdf_extractor.py
  .venv\Scripts\python.exe ai_engine/test_rag_pipeline.py
  ```
