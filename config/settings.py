import os
from pathlib import Path

# Project root
PROJECT_ROOT = Path(__file__).resolve().parent.parent

# DeepSeek API (for text chat)
DEEPSEEK_API_KEY = os.environ.get("DEEPSEEK_API_KEY", "")
DEEPSEEK_BASE_URL = os.environ.get("DEEPSEEK_BASE_URL", "https://api.deepseek.com/v1")
DEEPSEEK_MODEL = os.environ.get("DEEPSEEK_MODEL", "deepseek-chat")

# Alibaba Cloud DashScope API (for image recognition)
DASHSCOPE_API_KEY = os.environ.get("DASHSCOPE_API_KEY", "sk-23f151a624ce4e759d66f63858f9dcab")
DASHSCOPE_BASE_URL = os.environ.get("DASHSCOPE_BASE_URL", "https://dashscope.aliyuncs.com/compatible-mode/v1")
VISION_MODEL = os.environ.get("VISION_MODEL", "qwen-vl-plus")

# Chat config
MAX_HISTORY_TOKENS = 8000  # trim oldest messages when exceeded
STREAM_OUTPUT = True        # stream response tokens in real-time
