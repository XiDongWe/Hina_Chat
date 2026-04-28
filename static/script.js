/* ── State ──────────────────────────────────────────── */

let isStreaming = false;

/* ── DOM refs ────────────────────────────────────────── */

const $ = (s) => document.querySelector(s);

const sidebar = $("#sidebar");
const messagesEl = $("#messages");
const inputBox = $("#input-box");
const sendBtn = $("#send-btn");
const typingIndicator = $("#typing-indicator");
const menuToggle = $("#menu-toggle");

/* ── Initialise ─────────────────────────────────────── */

document.addEventListener("DOMContentLoaded", () => {
  setupEventListeners();
  if (window.innerWidth > 720) inputBox.focus();
});

/* ── Chat ─────────────────────────────────────────────── */

async function sendMessage(text) {
  if (isStreaming || !text.trim()) return;
  isStreaming = true;
  sendBtn.disabled = true;
  typingIndicator.classList.add("visible");

  appendMessage(text, "user");

  // Streaming AI message
  const bubble = appendMessage("", "ai", true);

  try {
    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ message: text }),
    });

    if (!res.ok) {
      const err = await res.json();
      bubble.textContent = `出错了: ${err.error || "未知错误"}`;
      bubble.closest(".msg")?.classList.add("error");
      isStreaming = false;
      sendBtn.disabled = false;
      typingIndicator.classList.remove("visible");
      return;
    }

    const reader = res.body.getReader();
    const decoder = new TextDecoder();
    let buffer = "";

    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      buffer += decoder.decode(value, { stream: true });

      const lines = buffer.split("\n");
      buffer = lines.pop() || "";

      for (const line of lines) {
        if (!line.startsWith("data: ")) continue;
        const payload = line.slice(6).trim();
        if (!payload) continue;
        try {
          const ev = JSON.parse(payload);
          if (ev.text) {
            bubble.textContent += ev.text;
            scrollToBottom();
          }
          if (ev.done) {
            bubble.closest(".msg")?.classList.remove("streaming");
          }
          if (ev.error) {
            bubble.textContent += `\n\n[错误] ${ev.error}`;
            bubble.closest(".msg")?.classList.add("error");
          }
        } catch { /* skip */ }
      }
    }
  } catch (err) {
    bubble.textContent = `网络连接失败: ${err.message}`;
    bubble.closest(".msg")?.classList.add("error");
  }

  isStreaming = false;
  sendBtn.disabled = false;
  typingIndicator.classList.remove("visible");
  scrollToBottom();
}

/* ── UI helpers ──────────────────────────────────────── */

function appendMessage(text, role, isStreamingMsg = false) {
  // Hide welcome on first message
  const welcome = messagesEl.querySelector(".welcome");
  if (welcome) welcome.remove();

  const div = document.createElement("div");
  div.className = `msg ${role}`;
  if (isStreamingMsg) div.classList.add("streaming");

  const avatarText = role === "ai" ? "H" : "你";
  const bubbleClass = isStreamingMsg ? "msg-bubble streaming" : "msg-bubble";

  div.innerHTML = `
    <div class="msg-avatar">${avatarText}</div>
    <div class="${bubbleClass}">${text}</div>
  `;

  if (isStreamingMsg) {
    div.querySelector(".msg-bubble").textContent = "";
  }

  messagesEl.appendChild(div);
  scrollToBottom();
  return div.querySelector(".msg-bubble");
}

function scrollToBottom() {
  requestAnimationFrame(() => {
    messagesEl.scrollTop = messagesEl.scrollHeight;
  });
}

/* ── Event Listeners ─────────────────────────────────── */

function setupEventListeners() {
  // Send on Enter (Shift+Enter = newline)
  inputBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  // Auto-resize textarea
  inputBox.addEventListener("input", () => {
    inputBox.style.height = "auto";
    inputBox.style.height = Math.min(inputBox.scrollHeight, 120) + "px";
  });

  sendBtn.addEventListener("click", send);

  // Menu toggle (mobile)
  menuToggle.addEventListener("click", () => {
    sidebar.classList.toggle("open");
  });

  // Close sidebar on message (mobile)
  messagesEl.addEventListener("click", () => {
    if (window.innerWidth <= 720) sidebar.classList.remove("open");
  });

  // Reset button
  document.getElementById("btn-reset")?.addEventListener("click", async () => {
    if (!confirm("确定清空对话历史？")) return;
    await fetch("/api/reset", { method: "POST" });
    messagesEl.innerHTML = `
      <div class="welcome">
        <p>你好，我是 Hina ✨</p>
        <p class="welcome-hint">一个有性格、有情绪的 AI 虚拟生命。<br>来和我聊天吧！</p>
      </div>
    `;
  });
}

function send() {
  const text = inputBox.value.trim();
  if (!text || isStreaming) return;
  inputBox.value = "";
  inputBox.style.height = "auto";
  sendMessage(text);
}
