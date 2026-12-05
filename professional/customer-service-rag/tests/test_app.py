import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

project_root = str(Path(__file__).resolve().parents[1])
if project_root not in sys.path:
    sys.path.insert(0, project_root)

from app import _config, create_app, cosine_similarity, local_embedding, split_into_chunks


class RetrievalHelpersTests(unittest.TestCase):
    def test_chunks_overlap_without_losing_words(self):
        words = [f"word{index}" for index in range(10)]
        chunks = split_into_chunks(" ".join(words), size=4, overlap=1)
        self.assertEqual(chunks, ["word0 word1 word2 word3", "word3 word4 word5 word6", "word6 word7 word8 word9"])

    def test_cosine_similarity_ranks_direction_not_magnitude(self):
        self.assertAlmostEqual(cosine_similarity([1, 0], [4, 0]), 1.0)
        self.assertAlmostEqual(cosine_similarity([1, 0], [0, 1]), 0.0)

    def test_local_embeddings_retrieve_matching_terms(self):
        query = local_embedding("When does registration open?")
        matching = local_embedding("Registration opens in September.")
        unrelated = local_embedding("The hockey rink is near downtown.")
        self.assertEqual(len(query), 512)
        self.assertAlmostEqual(cosine_similarity(query, query), 1.0)
        self.assertGreater(cosine_similarity(query, matching), cosine_similarity(query, unrelated))


class ConfigTests(unittest.TestCase):
    def test_config_uses_separate_embedding_key(self):
        environment = {
            "LLM_API_KEY": "chat-key",
            "LLM_BASE_URL": "https://api.deepseek.com/v1",
            "LLM_MODEL": "deepseek-chat",
            "EMBEDDING_API_KEY": "embedding-key",
            "EMBEDDING_BASE_URL": "https://embeddings.example/v1",
            "EMBEDDING_MODEL": "embed-model",
        }
        with patch.dict("os.environ", environment, clear=True):
            config = _config({})
        self.assertEqual(config["chat_model"], "deepseek-chat")
        self.assertEqual(config["embedding_api_key"], "embedding-key")
        self.assertEqual(config["embedding_mode"], "api")

    def test_config_falls_back_to_local_vectors_for_deepseek_embedding_endpoint(self):
        environment = {
            "LLM_API_KEY": "chat-key",
            "LLM_BASE_URL": "https://api.deepseek.com/v1",
            "EMBEDDING_BASE_URL": "https://api.deepseek.com/v1",
        }
        with patch.dict("os.environ", environment, clear=True):
            config = _config({})
        self.assertEqual(config["embedding_mode"], "local")

    def test_config_falls_back_to_local_vectors_without_a_separate_provider_key(self):
        environment = {
            "LLM_API_KEY": "chat-key",
            "LLM_BASE_URL": "https://api.deepseek.com/v1",
            "EMBEDDING_BASE_URL": "https://api.openai.com/v1",
        }
        with patch.dict("os.environ", environment, clear=True):
            config = _config({})
        self.assertEqual(config["embedding_mode"], "local")


class ChatRouteTests(unittest.TestCase):
    def setUp(self):
        self.temp_dir = tempfile.TemporaryDirectory()
        self.app = create_app(Path(self.temp_dir.name) / "test.sqlite3")
        self.client = self.app.test_client()

    def tearDown(self):
        self.temp_dir.cleanup()

    def test_chat_uses_relevant_saved_chunks_and_returns_citations(self):
        with self.app.app_context():
            from app import _database

            with _database() as connection:
                connection.execute(
                    "INSERT INTO chunks (source_url, title, content, embedding, chunk_index) VALUES (?, ?, ?, ?, ?)",
                    ("https://example.com/help", "Help", "Returns are accepted within 30 days.", json.dumps([1.0, 0.0]), 0),
                )

        def fake_api_post(base_url, endpoint, api_key, payload):
            if endpoint == "embeddings":
                return {"data": [{"index": 0, "embedding": [1.0, 0.0]}]}
            self.assertIn("Returns are accepted within 30 days.", payload["messages"][0]["content"])
            return {"choices": [{"message": {"content": "Returns are accepted within 30 days."}}]}

        with patch("app._api_post", side_effect=fake_api_post):
            response = self.client.post("/api/chat", json={
                "message": "What is the returns window?",
                "config": {
                    "api_key": "test-key",
                    "embedding_api_key": "test-key",
                    "embedding_base_url": "https://api.openai.com/v1",
                },
            })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["answer"], "Returns are accepted within 30 days.")
        self.assertEqual(response.json["sources"][0]["url"], "https://example.com/help")

    def test_chat_requires_a_question(self):
        response = self.client.post("/api/chat", json={"message": " "})
        self.assertEqual(response.status_code, 400)

    def test_deepseek_chat_uses_local_embeddings_without_remote_embedding_call(self):
        environment = {
            "LLM_API_KEY": "",
            "LLM_BASE_URL": "https://api.deepseek.com/v1",
            "LLM_MODEL": "deepseek-chat",
        }
        with patch.dict(os.environ, environment, clear=True):
            with patch("app._api_post", return_value={"choices": [{"message": {"content": "Here is an answer."}}]}) as api_post:
                response = self.client.post("/api/chat", json={
                    "message": "How do I register?",
                    "config": {
                        "api_key": "test-key",
                        "chat_base_url": "https://api.deepseek.com/v1",
                        "chat_model": "deepseek-chat",
                    },
                })

        self.assertEqual(response.status_code, 200)
        self.assertEqual(response.json["answer"], "Here is an answer.")
        api_post.assert_called_once()
        self.assertEqual(api_post.call_args.args[1], "chat/completions")


if __name__ == "__main__":
    unittest.main()