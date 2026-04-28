# Hina_Chat

`Hina_Chat` is a lightweight AI chat project built with FastAPI and a simple web UI. It supports streaming responses, a character-style chat session, and a small local memory layer.

## Features

- FastAPI backend with SSE streaming chat responses
- Simple browser-based chat interface
- CLI entrypoint for local terminal chatting
- DeepSeek-compatible OpenAI API client wrapper
- Lightweight local vector memory with ChromaDB

## Requirements

- Python 3.11+
- A valid `DEEPSEEK_API_KEY`

## Quick Start

```bash
pip install -r requirements.txt
```

Set environment variables:

```bash
DEEPSEEK_API_KEY=your_api_key
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODEL=deepseek-chat
```

Run the web app:

```bash
python app.py
```

Then open `http://127.0.0.1:8000`.

Run the CLI version:

```bash
python main.py
```

## Project Structure

```text
app.py              FastAPI app
main.py             CLI chat entrypoint
config/             Runtime configuration
core/               Chat logic, LLM client, personality state
memory/             Local vector memory
static/             Frontend files
```

## Notes

- Local cache, memory database files, and Python bytecode are ignored in git.
- The project currently uses environment variables for API configuration.
