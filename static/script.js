/* ── State ──────────────────────────────────────────── */

let isStreaming = false;
let pendingImage = null;  // base64 data URL of selected image

/* ── DOM refs ────────────────────────────────────────── */

const sidebar = document.getElementById("sidebar");
const messagesEl = document.getElementById("messages");
const inputBox = document.getElementById("input-box");
const sendBtn = document.getElementById("send-btn");
const menuToggle = document.getElementById("menu-toggle");
const themeToggle = document.getElementById("theme-toggle");
const app = document.getElementById("app");
const extraBtn = document.getElementById("extra-btn");
const extraMenu = document.getElementById("extra-menu");
const imgUploadBtn = document.getElementById("img-upload-btn");
const imageInput = document.getElementById("image-input");
const imagePreview = document.getElementById("image-preview");
const previewImg = document.getElementById("preview-img");
const previewFilename = document.getElementById("preview-filename");
const removeImgBtn = document.getElementById("remove-img-btn");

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

async function sendMessage(text, imageDataUrl) {
  if (isStreaming) return;
  if (!text.trim() && !imageDataUrl) return;
  isStreaming = true;
  sendBtn.disabled = true;
  hideExtraMenu();

  // Show user message with image if present
  if (imageDataUrl) {
    appendMessageWithImage(text || "请描述这张图片", imageDataUrl, "user");
  } else {
    appendMessage(text, "user");
  }

  const bubble = appendMessage("", "ai", true);

  try {
    const body = { message: text };
    if (imageDataUrl) {
      body.image = imageDataUrl;
    }

    const res = await fetch("/api/chat", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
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

function appendMessageWithImage(text, imageDataUrl, role) {
  const welcome = messagesEl.querySelector(".welcome");
  if (welcome) welcome.remove();

  const div = document.createElement("div");
  div.className = `msg ${role}`;

  const avatarText = role === "ai" ? "H" : "你";

  div.innerHTML = `
    <div class="msg-avatar">${avatarText}</div>
    <div class="msg-bubble">
      ${text ? `<p style="margin-bottom:8px">${escapeHtml(text)}</p>` : ""}
      <img src="${imageDataUrl}" style="max-width:100%;max-height:200px;border-radius:8px;display:block" alt="用户图片">
    </div>
  `;

  const saved = localStorage.getItem(`avatar_${role}`);
  if (saved) {
    applyAvatar(div.querySelector(".msg-avatar"), saved);
  }

  messagesEl.appendChild(div);
  scrollToBottom();
  return div.querySelector(".msg-bubble");
}

function escapeHtml(text) {
  const d = document.createElement("div");
  d.textContent = text;
  return d.innerHTML;
}

function scrollToBottom() {
  requestAnimationFrame(() => messagesEl.scrollTop = messagesEl.scrollHeight);
}

/* ── Extra menu & Image handling ──────────────────────── */

function toggleExtraMenu() {
  extraMenu.classList.toggle("hidden");
}

function hideExtraMenu() {
  extraMenu.classList.add("hidden");
}

function compressImage(dataUrl, maxW = 1024, quality = 0.8) {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      let w = img.width, h = img.height;
      if (w > maxW || h > maxW) {
        const ratio = Math.min(maxW / w, maxW / h);
        w *= ratio; h *= ratio;
      }
      const canvas = document.createElement("canvas");
      canvas.width = w; canvas.height = h;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0, w, h);
      resolve(canvas.toDataURL("image/jpeg", quality));
    };
    img.src = dataUrl;
  });
}

async function handleImageSelect(file) {
  if (!file) return;

  // Validate file size (max 10MB)
  if (file.size > 10 * 1024 * 1024) {
    alert("图片太大了，请选择 10MB 以内的图片");
    return;
  }

  // Read file as data URL
  const reader = new FileReader();
  reader.onload = async (e) => {
    // Compress the image
    const compressed = await compressImage(e.target.result);
    pendingImage = compressed;

    // Show preview
    previewImg.src = compressed;
    previewFilename.textContent = file.name;
    imagePreview.classList.remove("hidden");

    hideExtraMenu();
    inputBox.focus();
  };
  reader.readAsDataURL(file);
}

function clearImageSelection() {
  pendingImage = null;
  imagePreview.classList.add("hidden");
  previewImg.src = "";
  previewFilename.textContent = "";
  imageInput.value = "";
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

  // Extra button → toggle popup menu
  extraBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    toggleExtraMenu();
  });

  // Image upload button in menu
  imgUploadBtn.addEventListener("click", () => {
    imageInput.click();
  });

  // File input change
  imageInput.addEventListener("change", (e) => {
    handleImageSelect(e.target.files[0]);
  });

  // Remove selected image
  removeImgBtn.addEventListener("click", clearImageSelection);

  // Close popup on click outside
  document.addEventListener("click", (e) => {
    if (!extraBtn.contains(e.target) && !extraMenu.contains(e.target)) {
      hideExtraMenu();
    }
  });

  // Mobile keyboard handling
  if (window.visualViewport) {
    window.visualViewport.addEventListener("resize", () => {
      if (window.visualViewport.height < window.screen.height * 0.8) {
        document.querySelector(".input-area")?.scrollIntoView({ behavior: "smooth", block: "end" });
      }
    });
  }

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
  const hasImage = !!pendingImage;
  if (!text && !hasImage) return;
  if (isStreaming) return;

  const image = pendingImage;
  clearImageSelection();

  inputBox.value = "";
  inputBox.style.height = "auto";
  sendMessage(text, image);
}
