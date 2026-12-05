# Fieldnote customer service assistant

A local Flask app that indexes public website pages, creates embeddings, retrieves relevant passages, and answers customer questions with an OpenAI-compatible chat API. Website text and vectors are stored in SQLite on this computer.

## Run

```bash
cd professional/customer-service-rag
python3 -m venv .venv
source .venv/bin/activate
pip install -r requirements.txt
python app.py
```

Open http://127.0.0.1:8000. In **Settings**, configure the chat endpoint/model and embedding endpoint/model. OpenAI works for both endpoints. DeepSeek can be used for chat with `https://api.deepseek.com/v1`. When DeepSeek is selected without a separate embeddings provider, the app uses local hashed-vector retrieval so indexing and chat still work; a dedicated embeddings API provides better semantic matching.

Alternatively, fill in `.env.local` with `LLM_API_KEY`, `LLM_BASE_URL`, `LLM_MODEL`, `EMBEDDING_BASE_URL`, `EMBEDDING_MODEL`, and optionally `EMBEDDING_API_KEY` when the embedding provider uses a different key. These settings load at startup, while values already set in the shell take precedence. Keys entered in the UI are held in page memory only and are not saved to local storage. API calls go from the server to the configured provider.

Paste one or more public `http`/`https` URLs in the knowledge-base panel to index them. Re-indexing a URL replaces its stored passages. The built-in shortcuts, font family, and text size can be changed in Settings.

## Tests

```bash
python -m unittest discover -s tests -v
```

The app only fetches publicly routable web pages, accepts HTML or plain text, and limits page downloads to 3 MB. API keys are not written to the database. Keep the server bound to localhost unless you add authentication and deployment hardening.