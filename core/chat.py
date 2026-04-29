"""
Chat session management — message history, context window, personality injection, vector memory.
"""

from typing import Optional
from core.personality import Character, EmotionState, DEFAULT_CHARACTER
from core.llm import LLMClient
from memory.vector_memory import VectorMemory
from config.settings import MAX_HISTORY_TOKENS, DASHSCOPE_API_KEY, DASHSCOPE_BASE_URL, VISION_MODEL


class ChatSession:
    """Manages a single conversation session with the AI character."""

    def __init__(
        self,
        character: Optional[Character] = None,
        emotion: Optional[EmotionState] = None,
        llm: Optional[LLMClient] = None,
        memory: Optional[VectorMemory] = None,
    ):
        self.character = character or DEFAULT_CHARACTER
        self.emotion = emotion or EmotionState()
        self.llm = llm or LLMClient()
        self.memory = memory or VectorMemory()
        self.messages: list[dict] = []
        self._last_memory_count = 0

        self._init_system_prompt()

    def _init_system_prompt(self) -> None:
        system_content = self.character.build_system_prompt(self.emotion)
        self.system_message = {"role": "system", "content": system_content}

    def _rebuild_system_prompt(self) -> None:
        self.system_message["content"] = self.character.build_system_prompt(self.emotion)

    def _trim_history(self) -> None:
        total = self.llm.count_tokens(self.system_message["content"])
        keep = []
        for msg in reversed(self.messages):
            tokens = self.llm.count_tokens(msg["content"])
            if total + tokens > MAX_HISTORY_TOKENS:
                break
            keep.append(msg)
            total += tokens
        self.messages = list(reversed(keep))

    def _build_payload_with_memories(self, user_input: str) -> list[dict]:
        """Build messages payload with relevant long-term memories injected."""
        base = self.character.build_system_prompt(self.emotion)
        memories = self.memory.query(user_input)
        self._last_memory_count = len(memories)

        if memories:
            formatted = "\n\n".join(f"[{i+1}] {m[:300]}" for i, m in enumerate(memories))
            base += (
                "\n\n## 相关记忆\n"
                "你在之前的对话中遇到过以下相关内容：\n"
                f"{formatted}\n\n"
                "结合这些记忆来回答，但不要主动提及「根据我的记忆」或「之前说过」这类表达。"
            )

        return [{"role": "system", "content": base}] + self.messages

    def add_user_message(self, text: str) -> None:
        self.messages.append({"role": "user", "content": text})

    def add_assistant_message(self, text: str) -> None:
        self.messages.append({"role": "assistant", "content": text})

    def get_full_payload(self) -> list[dict]:
        return [self.system_message] + self.messages

    def say(self, user_input: str) -> str:
        self.add_user_message(user_input)
        self._trim_history()
        payload = self._build_payload_with_memories(user_input)

        response = self.llm.chat(payload)
        self.add_assistant_message(response)
        self.memory.add(user_input, response)
        return response

    def say_stream(self, user_input: str, image_base64: str = None):
        """Stream response, using DashScope Qwen-VL when an image is provided."""
        if image_base64:
            text = user_input if user_input else "请详细描述这张图片的内容"
            memory_text = user_input if user_input else "识图"

            user_content = [
                {"type": "text", "text": text},
                {"type": "image_url", "image_url": {"url": image_base64}},
            ]

            # Build vision API payload.
            # DashScope compatible-mode does NOT support "system" role with
            # multimodal content, so we inject personality as text context
            # and skip any orphaned multimodal messages from prior failures.
            vision_messages: list[dict] = []

            # Inject personality as user text
            vision_messages.append({
                "role": "user",
                "content": self.character.build_system_prompt(self.emotion),
            })

            # Text-only history for context
            for msg in self.messages:
                if isinstance(msg["content"], str):
                    vision_messages.append(msg)

            # Long-term memories
            memories = self.memory.query(memory_text)
            self._last_memory_count = len(memories)
            if memories:
                formatted = "\n\n".join(
                    f"[{i+1}] {m[:300]}" for i, m in enumerate(memories)
                )
                vision_messages.append({
                    "role": "user",
                    "content": (
                        "## 相关记忆\n"
                        f"{formatted}\n\n"
                        "结合这些记忆来回答，但不要主动提及"
                        "「根据我的记忆」或「之前说过」这类表达。"
                    ),
                })

            # Current image message (must be last)
            vision_messages.append({"role": "user", "content": user_content})

            vision_llm = LLMClient(
                api_key=DASHSCOPE_API_KEY,
                base_url=DASHSCOPE_BASE_URL,
                model=VISION_MODEL,
            )
            collected: list[str] = []
            for chunk in vision_llm.chat_stream(vision_messages):
                delta = chunk.choices[0].delta.content or ""
                if delta:
                    collected.append(delta)
                    yield delta

            full = "".join(collected)
            # Store as text-only in history (DeepSeek doesn't support image_url content)
            self.messages.append({"role": "user", "content": f"[图片] {text}" if text else "[图片]"})
            self.add_assistant_message(full)
            self.memory.add(memory_text, full)
        else:
            self.add_user_message(user_input)
            self._trim_history()

            collected: list[str] = []
            payload = self._build_payload_with_memories(user_input)

            for chunk in self.llm.chat_stream(payload):
                delta = chunk.choices[0].delta.content or ""
                if delta:
                    collected.append(delta)
                    yield delta

            full = "".join(collected)
            self.add_assistant_message(full)
            self.memory.add(user_input, full)

    def reset(self) -> None:
        self.messages.clear()
        self._init_system_prompt()

    def update_emotion(self, **kwargs) -> None:
        for key, value in kwargs.items():
            if hasattr(self.emotion, key):
                setattr(self.emotion, key, max(0.0, min(1.0, float(value))))
        self._rebuild_system_prompt()
