"""
DeepSeek LLM API client wrapper.
Uses OpenAI-compatible interface to connect to DeepSeek API.
"""

from typing import Optional
from openai import OpenAI
from openai import Stream
from openai.types.chat import ChatCompletionChunk

from config.settings import DEEPSEEK_API_KEY, DEEPSEEK_BASE_URL, DEEPSEEK_MODEL


class LLMClient:
    """Lightweight DeepSeek API client with streaming support."""

    def __init__(
        self,
        api_key: Optional[str] = None,
        base_url: Optional[str] = None,
        model: Optional[str] = None,
    ):
        self.api_key = api_key or DEEPSEEK_API_KEY
        if not self.api_key:
            raise ValueError(
                "DEEPSEEK_API_KEY is not set. "
                "Please set it in your environment variables."
            )
        self.base_url = base_url or DEEPSEEK_BASE_URL
        self.model = model or DEEPSEEK_MODEL
        self.client = OpenAI(api_key=self.api_key, base_url=self.base_url)

    def chat_stream(
        self,
        messages: list[dict],
        temperature: float = 0.85,
        max_tokens: int = 2048,
    ) -> Stream[ChatCompletionChunk]:
        """Send a chat request and return a stream of response tokens."""
        return self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            stream=True,
        )

    def chat(
        self,
        messages: list[dict],
        temperature: float = 0.85,
        max_tokens: int = 2048,
    ) -> str:
        """Send a chat request and return the full response text."""
        response = self.client.chat.completions.create(
            model=self.model,
            messages=messages,
            temperature=temperature,
            max_tokens=max_tokens,
            stream=False,
        )
        return response.choices[0].message.content or ""

    def count_tokens(self, content) -> int:
        """Roughly estimate token count."""
        if isinstance(content, list):
            total = 0
            for part in content:
                if isinstance(part, dict) and part.get("type") == "text":
                    total += len(part["text"]) // 3 + 1
                elif isinstance(part, dict) and part.get("type") == "image_url":
                    total += 500
            return total
        return len(content) // 3 + 1
