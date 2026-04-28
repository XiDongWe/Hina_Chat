/* ── State ──────────────────────────────────────────── */

let isStreaming = false;

/* ── DOM refs ────────────────────────────────────────── */

const sidebar = document.getElementById("sidebar");
const messagesEl = document.getElementById("messages");
const inputBox = document.getElementById("input-box");
const sendBtn = document.getElementById("send-btn");
const menuToggle = document.getElementById("menu-toggle");
const themeToggle = document.getElementById("theme-toggle");
const app = document.getElementById("app");

/* ── Init ────────────────────────────────────────────── */

document.addEventListener("DOMContentLoaded", () => {
  restoreTheme();
  restoreAvatars();
  setupEventListeners();
  if (window.innerWidth > 720) inputBox.focus();
});

/* ── Theme ────────────────────────────────────────────── */

function restoreTheme() {
  if (localStorage.getItem("theme") === "dark") {
    document.documentElement.classList.add("dark");
    themeToggle.textContent = "☾";
  }
}

function toggleTheme() {
  const isDark = document.documentElement.classList.toggle("dark");
  themeToggle.textContent = isDark ? "☾" : "☀";
  localStorage.setItem("theme", isDark ? "dark" : "light");
}

/* ── Chat ─────────────────────────────────────────────── */

function restoreAvatars() {
  ["ai", "user"].forEach((role) => {
    const saved = localStorage.getItem(`avatar_${role}`);
    if (saved) {
      document.querySelectorAll(`.msg.${role} .msg-avatar`).forEach((el) => {
        applyAvatar(el, saved);
      });
    }
  });
}

function applyAvatar(el, url) {
  el.style.backgroundImage = `url(${url})`;
  el.style.backgroundSize = "cover";
  el.textContent = "";
}

function pickAvatar(role) {
  const input = document.createElement("input");
  input.type = "file";
  input.accept = "image/*,.gif";
  input.style.display = "none";
  input.addEventListener("change", (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => {
      const url = ev.target.result;
      localStorage.setItem(`avatar_${role}`, url);
      document.querySelectorAll(`.msg.${role} .msg-avatar`).forEach((el) => {
        applyAvatar(el, url);
      });
    };
    reader.readAsDataURL(file);
    input.remove();
  });
  document.body.appendChild(input);
  input.click();
}

/* ── Chat ─────────────────────────────────────────────── */

async function sendMessage(text) {
  if (isStreaming || !text.trim()) return;
  isStreaming = true;
  sendBtn.disabled = true;

  appendMessage(text, "user");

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
            if (bubble.querySelector('.bubble-thinking')) {
              bubble.innerHTML = '';
            }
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
    bubble.textContent = `连接失败: ${err.message}`;
    bubble.closest(".msg")?.classList.add("error");
  }

  isStreaming = false;
  sendBtn.disabled = false;
  scrollToBottom();
}

/* ── UI helpers ──────────────────────────────────────── */

function appendMessage(text, role, isStreamingMsg = false) {
  const welcome = messagesEl.querySelector(".welcome");
  if (welcome) welcome.remove();

  const div = document.createElement("div");
  div.className = `msg ${role}`;
  if (isStreamingMsg) div.classList.add("streaming");

  const avatarText = role === "ai" ? "H" : "你";

  div.innerHTML = `
    <div class="msg-avatar">${avatarText}</div>
    <div class="msg-bubble">${text}</div>
  `;

  const saved = localStorage.getItem(`avatar_${role}`);
  if (saved) {
    applyAvatar(div.querySelector(".msg-avatar"), saved);
  }

  if (isStreamingMsg) {
    div.querySelector(".msg-bubble").innerHTML = '<div class="bubble-thinking"><span>少女祈祷中</span><span class="dots"><span>.</span><span>.</span><span>.</span></span></div>';
  }

  messagesEl.appendChild(div);
  scrollToBottom();
  return div.querySelector(".msg-bubble");
}

function scrollToBottom() {
  requestAnimationFrame(() => messagesEl.scrollTop = messagesEl.scrollHeight);
}

/* ── Event Listeners ─────────────────────────────────── */

function setupEventListeners() {
  inputBox.addEventListener("keydown", (e) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      send();
    }
  });

  inputBox.addEventListener("input", () => {
    inputBox.style.height = "auto";
    inputBox.style.height = Math.min(inputBox.scrollHeight, 100) + "px";
  });

  sendBtn.addEventListener("click", send);

  menuToggle.addEventListener("click", () => sidebar.classList.toggle("open"));

  messagesEl.addEventListener("click", () => {
    if (window.innerWidth <= 720) sidebar.classList.remove("open");
  });

  themeToggle.addEventListener("click", toggleTheme);

  document.getElementById("btn-reset")?.addEventListener("click", async () => {
    if (!confirm("确定清空对话历史？")) return;
    await fetch("/api/reset", { method: "POST" });
    messagesEl.innerHTML = `
      <div class="welcome">
        <p>你好，我是 Hina ✨</p>
        <p class="welcome-hint">来和我聊天吧！</p>
      </div>
    `;
  });

  // Avatar click → pick image
  messagesEl.addEventListener("click", (e) => {
    const avatar = e.target.closest(".msg-avatar");
    if (!avatar) return;
    const msg = avatar.closest(".msg");
    if (!msg) return;
    e.stopPropagation();
    pickAvatar(msg.classList.contains("ai") ? "ai" : "user");
  });
}

function send() {
  const text = inputBox.value.trim();
  if (!text || isStreaming) return;
  inputBox.value = "";
  inputBox.style.height = "auto";
  sendMessage(text);
}
