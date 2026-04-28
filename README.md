# Hina_Chat

`Hina_Chat` 是一个基于 FastAPI 构建的轻量级 AI 聊天项目，提供网页聊天界面和命令行交互入口，支持流式回复、角色化对话体验以及简单的本地记忆能力。

## 项目特点

- 基于 FastAPI 的后端服务
- 支持 SSE 流式输出聊天回复
- 提供简洁的网页聊天界面
- 支持命令行模式本地对话
- 使用兼容 OpenAI 接口的 DeepSeek API
- 基于 ChromaDB 的轻量本地向量记忆

## 运行环境

- Python 3.11 及以上
- 可用的 `DEEPSEEK_API_KEY`

## 快速开始

安装依赖：

```bash
pip install -r requirements.txt
```

配置环境变量：

```bash
DEEPSEEK_API_KEY=your_api_key
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
DEEPSEEK_MODEL=deepseek-chat
```

启动 Web 版本：

```bash
python app.py
```

启动后在浏览器中打开 `http://127.0.0.1:8000`。

启动命令行版本：

```bash
python main.py
```

## 项目结构

```text
app.py              Web 服务入口
main.py             命令行聊天入口
config/             配置文件
core/               聊天逻辑、模型客户端、人格状态
memory/             本地向量记忆模块
static/             前端静态资源
```

## 说明

- `.memory`、`__pycache__` 等本地缓存文件已在 git 中忽略
- 当前项目通过环境变量管理 API 配置
