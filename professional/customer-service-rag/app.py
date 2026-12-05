from __future__ import annotations

import hashlib
import ipaddress
import json
import math
import os
import re
import socket
import sqlite3
import urllib.error
import urllib.parse
import urllib.request
from contextlib import closing, contextmanager
from html.parser import HTMLParser
from pathlib import Path
from typing import Any, Iterator

from dotenv import load_dotenv
from flask import Flask, current_app, jsonify, request, send_from_directory

APP_DIR = Path(__file__).parent
load_dotenv(APP_DIR / ".env.local")
DEFAULT_DB = APP_DIR / "data" / "knowledge.sqlite3"
MAX_PAGE_BYTES = 3_000_000
MAX_URLS_PER_REQUEST = 10
MAX_CHUNKS_PER_SOURCE = 150
LOCAL_VECTOR_SIZE = 512


class PageTextParser(HTMLParser):
    def __init__(self) -> None:
        super().__init__(convert_charrefs=True)
        self.title = ""
        self._in_title = False
        self._skip_depth = 0
        self._parts: list[str] = []

    def handle_starttag(self, tag: str, attrs: list[tuple[str, str | None]]) -> None:
        if tag == "title":
            self._in_title = True
        if tag in {"script", "style", "noscript", "svg", "nav", "footer", "header"}:
            self._skip_depth += 1
        if tag in {"p", "div", "section", "article", "li", "h1", "h2", "h3", "br"}:
            self._parts.append("\n")

    def handle_endtag(self, tag: str) -> None:
        if tag == "title":
            self._in_title = False
        if tag in {"script", "style", "noscript", "svg", "nav", "footer", "header"}:
            self._skip_depth = max(0, self._skip_depth - 1)
        if tag in {"p", "div", "section", "article", "li", "h1", "h2", "h3"}:
            self._parts.append("\n")

    def handle_data(self, data: str) -> None:
        if self._in_title:
            self.title += data
        if not self._skip_depth:
            self._parts.append(data)

    @property
    def text(self) -> str:
        return " ".join(" ".join(self._parts).split())


def split_into_chunks(text: str, size: int = 180, overlap: int = 30) -> list[str]:
    words = text.split()
    if not words:
        return []
    step = max(1, size - overlap)
    chunks = []
    start = 0
    while start < len(words):
        chunks.append(" ".join(words[start : start + size]))
        if start + size >= len(words):
            break
        start += step
    return chunks


def cosine_similarity(left: list[float], right: list[float]) -> float:
    if not left or len(left) != len(right):
        return 0.0
    dot = sum(a * b for a, b in zip(left, right))
    left_norm = sum(value * value for value in left) ** 0.5
    right_norm = sum(value * value for value in right) ** 0.5
    if not left_norm or not right_norm:
        return 0.0
    return dot / (left_norm * right_norm)


def local_embedding(text: str) -> list[float]:
    tokens = re.findall(r"[\w'-]+", text.casefold())
    vector = [0.0] * LOCAL_VECTOR_SIZE
    features = [(token, 1.0) for token in tokens]
    features.extend((f"{left} {right}", 0.5) for left, right in zip(tokens, tokens[1:]))
    for feature, weight in features:
        digest = hashlib.blake2b(feature.encode("utf-8"), digest_size=8).digest()
        bucket = int.from_bytes(digest[:4], "little") % LOCAL_VECTOR_SIZE
        sign = 1.0 if digest[4] & 1 else -1.0
        vector[bucket] += sign * weight
    norm = math.sqrt(sum(value * value for value in vector))
    return [value / norm for value in vector] if norm else vector


def _validate_public_url(url: str) -> urllib.parse.SplitResult:
    parsed = urllib.parse.urlsplit(url)
    if parsed.scheme not in {"http", "https"} or not parsed.hostname:
        raise ValueError("Enter a complete public http or https URL.")
    if parsed.username or parsed.password:
        raise ValueError("URLs containing credentials are not supported.")
    host = parsed.hostname.lower()
    if host == "localhost" or host.endswith(".localhost") or host.endswith(".local"):
        raise ValueError("Only publicly reachable websites can be indexed.")
    try:
        addresses = {ipaddress.ip_address(host)}
    except ValueError:
        try:
            addresses = {ipaddress.ip_address(item[4][0]) for item in socket.getaddrinfo(host, None)}
        except OSError as error:
            raise ValueError("The website could not be reached. Check the URL and try again.") from error
    if not addresses or any(not address.is_global for address in addresses):
        raise ValueError("Only publicly reachable websites can be indexed.")
    return parsed


class PublicRedirectHandler(urllib.request.HTTPRedirectHandler):
    def redirect_request(self, req: Any, fp: Any, code: int, msg: str, headers: Any, newurl: str) -> Any:
        _validate_public_url(newurl)
        return super().redirect_request(req, fp, code, msg, headers, newurl)


def fetch_page(url: str) -> tuple[str, str, str]:
    parsed = _validate_public_url(url)
    normalized_url = urllib.parse.urlunsplit((parsed.scheme, parsed.netloc, parsed.path or "/", parsed.query, ""))
    opener = urllib.request.build_opener(PublicRedirectHandler())
    req = urllib.request.Request(
        normalized_url,
        headers={"User-Agent": "ServiceDeskRAG/1.0 (+URL content indexing)"},
    )
    with opener.open(req, timeout=15) as response:
        content_type = response.headers.get_content_type()
        if content_type not in {"text/html", "application/xhtml+xml", "text/plain"}:
            raise ValueError("That URL does not return a readable web page.")
        raw = response.read(MAX_PAGE_BYTES + 1)
    if len(raw) > MAX_PAGE_BYTES:
        raise ValueError("That page is too large to index (3 MB maximum).")
    html = raw.decode("utf-8", errors="replace")
    parser = PageTextParser()
    parser.feed(html)
    text = parser.text
    if not text:
        raise ValueError("No readable text was found on that page.")
    return normalized_url, (parser.title.strip() or parsed.hostname or "Website"), text


def _config(payload: dict[str, Any]) -> dict[str, str]:
    supplied = payload.get("config") or {}
    if not isinstance(supplied, dict):
        raise ValueError("API settings must be an object.")
    result = {
        "api_key": str(supplied.get("api_key") or os.getenv("LLM_API_KEY", "")).strip(),
        "embedding_api_key": str(
            supplied.get("embedding_api_key")
            or os.getenv("EMBEDDING_API_KEY", "")
            or supplied.get("api_key")
            or os.getenv("LLM_API_KEY", "")
        ).strip(),
        "chat_base_url": str(supplied.get("chat_base_url") or os.getenv("LLM_BASE_URL", "https://api.openai.com/v1")).strip().rstrip("/"),
        "chat_model": str(supplied.get("chat_model") or os.getenv("LLM_MODEL", "gpt-4o-mini")).strip(),
        "embedding_base_url": str(supplied.get("embedding_base_url") or os.getenv("EMBEDDING_BASE_URL", "https://api.openai.com/v1")).strip().rstrip("/"),
        "embedding_model": str(supplied.get("embedding_model") or os.getenv("EMBEDDING_MODEL", "text-embedding-3-small")).strip(),
    }
    if not result["api_key"]:
        raise ValueError("Add an API key in Settings or set LLM_API_KEY in your environment.")
    if not result["chat_model"] or not result["embedding_model"]:
        raise ValueError("Choose both a chat model and an embedding model in Settings.")
    for name in ("chat_base_url", "embedding_base_url"):
        parsed = urllib.parse.urlsplit(result[name])
        if parsed.scheme not in {"http", "https"} or not parsed.netloc:
            raise ValueError("API base URLs must start with http:// or https://.")
    chat_host = urllib.parse.urlsplit(result["chat_base_url"]).hostname
    embedding_host = urllib.parse.urlsplit(result["embedding_base_url"]).hostname
    separate_embedding_key = bool(supplied.get("embedding_api_key") or os.getenv("EMBEDDING_API_KEY"))
    same_provider = embedding_host == chat_host
    remote_embeddings_available = embedding_host != "api.deepseek.com" and (same_provider or separate_embedding_key)
    result["embedding_mode"] = "api" if remote_embeddings_available else "local"
    return result


def _api_post(base_url: str, endpoint: str, api_key: str, payload: dict[str, Any]) -> dict[str, Any]:
    body = json.dumps(payload).encode("utf-8")
    req = urllib.request.Request(
        f"{base_url}/{endpoint}",
        data=body,
        headers={"Authorization": f"Bearer {api_key}", "Content-Type": "application/json"},
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as response:
            return json.loads(response.read().decode("utf-8"))
    except urllib.error.HTTPError as error:
        detail = error.read(2048).decode("utf-8", errors="replace")
        raise ValueError(f"Model API returned {error.code}: {detail}") from error
    except (urllib.error.URLError, TimeoutError) as error:
        raise ValueError(f"Could not reach the model API: {error}") from error


def embed_texts(texts: list[str], config: dict[str, str]) -> list[list[float]]:
    if config.get("embedding_mode") == "local":
        return [local_embedding(text) for text in texts]
    data = _api_post(
        config["embedding_base_url"],
        "embeddings",
        config["embedding_api_key"],
        {"model": config["embedding_model"], "input": texts},
    )
    try:
        embeddings = [item["embedding"] for item in sorted(data["data"], key=lambda item: item["index"])]
    except (KeyError, TypeError) as error:
        raise ValueError("The embedding API returned an unexpected response.") from error
    if len(embeddings) != len(texts):
        raise ValueError("The embedding API returned an incomplete response.")
    return embeddings


def _connect() -> sqlite3.Connection:
    connection = sqlite3.connect(current_app.config["DATABASE"])
    connection.row_factory = sqlite3.Row
    return connection


@contextmanager
def _database() -> Iterator[sqlite3.Connection]:
    connection = _connect()
    try:
        yield connection
        connection.commit()
    except Exception:
        connection.rollback()
        raise
    finally:
        connection.close()


def create_app(database: str | Path = DEFAULT_DB) -> Flask:
    app = Flask(__name__, static_folder="static", static_url_path="/static")
    app.config["DATABASE"] = str(database)
    Path(app.config["DATABASE"]).parent.mkdir(parents=True, exist_ok=True)
    with closing(sqlite3.connect(app.config["DATABASE"])) as connection:
        connection.execute(
            """CREATE TABLE IF NOT EXISTS chunks (
                id INTEGER PRIMARY KEY,
                source_url TEXT NOT NULL,
                title TEXT NOT NULL,
                content TEXT NOT NULL,
                embedding TEXT NOT NULL,
                chunk_index INTEGER NOT NULL,
                UNIQUE(source_url, chunk_index)
            )"""
        )
        connection.commit()

    @app.get("/")
    def home() -> Any:
        return send_from_directory(app.static_folder, "index.html")

    @app.get("/api/sources")
    def sources() -> Any:
        with _database() as connection:
            rows = connection.execute(
                "SELECT source_url, title, COUNT(*) AS chunks FROM chunks GROUP BY source_url, title ORDER BY title COLLATE NOCASE"
            ).fetchall()
        return jsonify({"sources": [dict(row) for row in rows]})

    @app.get("/api/status")
    def service_status() -> Any:
        chat_base_url = os.getenv("LLM_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        embedding_base_url = os.getenv("EMBEDDING_BASE_URL", "https://api.openai.com/v1").rstrip("/")
        embedding_host = urllib.parse.urlsplit(embedding_base_url).hostname
        chat_host = urllib.parse.urlsplit(chat_base_url).hostname
        embedding_host = urllib.parse.urlsplit(embedding_base_url).hostname
        same_provider = chat_host == embedding_host
        embedding_key_configured = bool(os.getenv("EMBEDDING_API_KEY")) or (
            same_provider and bool(os.getenv("LLM_API_KEY"))
        )
        embedding_mode = (
            "api"
            if embedding_host != "api.deepseek.com" and embedding_key_configured
            else "local"
        )
        return jsonify({
            "configured": bool(os.getenv("LLM_API_KEY")),
            "embedding_ready": True,
            "embedding_mode": embedding_mode,
            "chat_base_url": chat_base_url,
            "chat_model": os.getenv("LLM_MODEL", "gpt-4o-mini"),
            "embedding_base_url": embedding_base_url,
            "embedding_model": os.getenv("EMBEDDING_MODEL", "text-embedding-3-small"),
        })

    @app.post("/api/index")
    def index_urls() -> Any:
        payload = request.get_json(silent=True) or {}
        urls = payload.get("urls")
        if not isinstance(urls, list) or not urls or len(urls) > MAX_URLS_PER_REQUEST:
            return jsonify({"error": "Add between 1 and 10 URLs to index."}), 400
        try:
            config = _config(payload)
            results = []
            for url in urls:
                if not isinstance(url, str):
                    raise ValueError("Each URL must be text.")
                source_url, title, text = fetch_page(url.strip())
                chunks = split_into_chunks(text)[:MAX_CHUNKS_PER_SOURCE]
                vectors = embed_texts(chunks, config)
                with _database() as connection:
                    connection.execute("DELETE FROM chunks WHERE source_url = ?", (source_url,))
                    connection.executemany(
                        "INSERT INTO chunks (source_url, title, content, embedding, chunk_index) VALUES (?, ?, ?, ?, ?)",
                        [(source_url, title[:300], chunk, json.dumps(vector), index) for index, (chunk, vector) in enumerate(zip(chunks, vectors))],
                    )
                results.append({"url": source_url, "title": title, "chunks": len(chunks)})
            return jsonify({"indexed": results})
        except ValueError as error:
            return jsonify({"error": str(error)}), 400
        except (OSError, sqlite3.Error) as error:
            return jsonify({"error": f"Indexing failed: {error}"}), 502

    @app.post("/api/chat")
    def chat() -> Any:
        payload = request.get_json(silent=True) or {}
        question = str(payload.get("message", "")).strip()
        if not question or len(question) > 4000:
            return jsonify({"error": "Enter a question of 1 to 4,000 characters."}), 400
        try:
            config = _config(payload)
            query_vector = embed_texts([question], config)[0]
            with _database() as connection:
                rows = connection.execute("SELECT source_url, title, content, embedding FROM chunks").fetchall()
            ranked = sorted(
                ((cosine_similarity(query_vector, json.loads(row["embedding"])), row) for row in rows),
                key=lambda item: item[0],
                reverse=True,
            )[:5]
            matches = [(score, row) for score, row in ranked if score > 0]
            context = "\n\n".join(
                f"[Source {index}: {row['title']} | {row['source_url']}]\n{row['content']}"
                for index, (_, row) in enumerate(matches, start=1)
            ) or "No website content has been indexed yet."
            result = _api_post(
                config["chat_base_url"],
                "chat/completions",
                config["api_key"],
                {
                    "model": config["chat_model"],
                    "messages": [
                        {"role": "system", "content": "You are a clear, helpful customer service assistant. Answer using the supplied website sources. If they do not contain the answer, say so plainly and do not invent policies. Refer to source numbers when useful.\n\nWebsite sources:\n" + context},
                        {"role": "user", "content": question},
                    ],
                },
            )
            answer = result["choices"][0]["message"]["content"]
            return jsonify({
                "answer": answer,
                "sources": [
                    {"title": row["title"], "url": row["source_url"], "score": round(score, 3)}
                    for score, row in matches
                ],
            })
        except (ValueError, KeyError, IndexError, TypeError) as error:
            return jsonify({"error": str(error) or "The model returned an unexpected response."}), 400

    return app


app = create_app()


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=int(os.getenv("PORT", "8000")), debug=False)