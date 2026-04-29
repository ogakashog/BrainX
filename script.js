const STORAGE_KEYS = {
  messages: "neon-grok-chat-messages",
  theme: "neon-grok-chat-theme",
  apiKey: "neon-grok-chat-api-key",
};

// Paste your Groq API key here when you want the frontend to use a fixed key.
const GROQ_API_KEY = ""; // Add your Groq API key here or use the UI to enter it.

// This object keeps UI state in one place so rendering stays predictable.
const state = {
  messages: [],
  isLoading: false,
  theme: "dark",
};

// Cache the DOM nodes once, then reuse them across the app.
const elements = {
  appShell: document.querySelector(".app-shell"),
  chatLayout: document.querySelector(".chat-layout"),
  chatForm: document.querySelector("#chatForm"),
  messageInput: document.querySelector("#messageInput"),
  modelInput: document.querySelector("#modelInput"),
  proxyUrlInput: document.querySelector("#proxyUrlInput"),
  messages: document.querySelector("#messages"),
  emptyState: document.querySelector("#emptyState"),
  sendButton: document.querySelector("#sendButton"),
  clearChatBtn: document.querySelector("#clearChatBtn"),
  themeToggle: document.querySelector("#themeToggle"),
  themeLabel: document.querySelector("#themeLabel"),
  chatHistoryToggle: document.querySelector("#chatHistoryToggle"),
  historyPanel: document.querySelector("#historyPanel"),
  historyList: document.querySelector("#historyList"),
  historyCount: document.querySelector("#historyCount"),
  statusBadge: document.querySelector("#statusBadge"),
  messageTemplate: document.querySelector("#messageTemplate"),
  typingTemplate: document.querySelector("#typingTemplate"),
};

document.addEventListener("DOMContentLoaded", initApp);

function initApp() {
  // Restore the user's last session before wiring up interactions.
  seedStoredApiKey();
  loadTheme();
  loadMessages();
  renderMessages();
  renderHistory();
  autoResizeTextarea();

  elements.chatForm.addEventListener("submit", handleSubmit);
  elements.clearChatBtn.addEventListener("click", clearChat);
  elements.themeToggle.addEventListener("click", toggleTheme);
  elements.chatHistoryToggle.addEventListener("click", toggleHistory);
  elements.messageInput.addEventListener("input", autoResizeTextarea);
  elements.messageInput.addEventListener("keydown", handleComposerKeydown);
}

function loadTheme() {
  const savedTheme = localStorage.getItem(STORAGE_KEYS.theme);
  state.theme = savedTheme === "light" ? "light" : "dark";
  applyTheme();
}

function applyTheme() {
  document.body.classList.toggle("light-theme", state.theme === "light");
  elements.themeLabel.textContent = state.theme === "light" ? "Dark" : "Light";
}

function toggleTheme() {
  state.theme = state.theme === "dark" ? "light" : "dark";
  localStorage.setItem(STORAGE_KEYS.theme, state.theme);
  applyTheme();
}

function toggleHistory() {
  const isOpen = elements.appShell.classList.toggle("history-open");
  elements.chatHistoryToggle.classList.toggle("sidebar__icon--active", isOpen);
}

function loadMessages() {
  try {
    const savedMessages = JSON.parse(localStorage.getItem(STORAGE_KEYS.messages) || "[]");
    state.messages = Array.isArray(savedMessages) ? savedMessages : [];
  } catch (error) {
    console.error("Unable to parse stored messages:", error);
    state.messages = [];
  }
}

function saveMessages() {
  localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(state.messages));
}

function seedStoredApiKey() {
  const hardcodedKey = sanitizeApiKey(GROQ_API_KEY);

  if (hardcodedKey) {
    localStorage.setItem(STORAGE_KEYS.apiKey, hardcodedKey);
  }
}

function sanitizeApiKey(value) {
  const trimmedValue = value.trim();

  if (!trimmedValue || trimmedValue === "PASTE_YOUR_GROQ_API_KEY_HERE") {
    return "";
  }

  return trimmedValue;
}

function getConfiguredApiKey() {
  const hardcodedKey = sanitizeApiKey(GROQ_API_KEY);

  if (hardcodedKey) {
    return hardcodedKey;
  }

  return sanitizeApiKey(localStorage.getItem(STORAGE_KEYS.apiKey) || "");
}

function createMessage({ role, content, isError = false, retryPrompt = "" }) {
  return {
    id: crypto.randomUUID(),
    role,
    content,
    isError,
    retryPrompt,
    createdAt: new Date().toISOString(),
  };
}

function renderMessages() {
  elements.messages.innerHTML = "";

  state.messages.forEach((message) => {
    elements.messages.appendChild(buildMessageElement(message));
  });

  const hasMessages = state.messages.length > 0;
  elements.emptyState.hidden = hasMessages;
  autoScroll();
}

function buildMessageElement(message) {
  const fragment = elements.messageTemplate.content.cloneNode(true);
  const article = fragment.querySelector(".message");
  const avatar = fragment.querySelector(".message__avatar");
  const role = fragment.querySelector(".message__role");
  const time = fragment.querySelector(".message__time");
  const bubble = fragment.querySelector(".message__bubble");
  const actions = fragment.querySelector(".message__actions");

  article.dataset.id = message.id;
  article.classList.add(message.role === "user" ? "message--user" : "message--assistant");

  if (message.isError) {
    article.classList.add("message--error");
  }

  if (message.role === "assistant" && !message.isError) {
    avatar.innerHTML = `<img src="logo.png" alt="BrainX" class="avatar-img">`;
  } else {
    avatar.textContent = message.role === "user" ? "U" : "!";
  }

  role.textContent = message.role === "user" ? "You" : message.isError ? "System" : "BrainX";
  time.textContent = formatTime(message.createdAt);

  bubble.innerHTML = message.isError ? renderErrorMarkup(message.content) : renderMarkdown(message.content);

  if (message.role === "assistant" && !message.isError) {
    actions.appendChild(createActionButton("Copy", () => copyMessageContent(message.content)));
  }

  if (message.isError && message.retryPrompt) {
    actions.appendChild(
      createActionButton("Retry", () => retryPrompt(message.retryPrompt, message.id))
    );
  }

  return fragment;
}

function createActionButton(label, onClick) {
  const button = document.createElement("button");
  button.type = "button";
  button.className = "message-action";
  button.textContent = label;
  button.addEventListener("click", onClick);
  return button;
}

function renderErrorMarkup(message) {
  return `
    <strong>Request failed.</strong>
    <p>${escapeHtml(message)}</p>
  `;
}

function renderMarkdown(content) {
  // If the CDN libraries load, use a stronger markdown renderer plus sanitization.
  if (window.marked && window.DOMPurify) {
    const rawHtml = marked.parse(content, {
      breaks: true,
      gfm: true,
    });

    return DOMPurify.sanitize(rawHtml);
  }

  return fallbackMarkdown(content);
}

function fallbackMarkdown(content) {
  // Safe fallback for basic markdown when external libraries are unavailable.
  let html = escapeHtml(content);

  html = html.replace(/```([\s\S]*?)```/g, (_match, code) => `<pre><code>${code.trim()}</code></pre>`);
  html = html.replace(/`([^`]+)`/g, "<code>$1</code>");
  html = html.replace(/\*\*(.*?)\*\*/g, "<strong>$1</strong>");
  html = html.replace(/\*(.*?)\*/g, "<em>$1</em>");
  html = html.replace(/\[(.*?)\]\((.*?)\)/g, '<a href="$2" target="_blank" rel="noreferrer">$1</a>');
  html = html.replace(/\n/g, "<br>");

  return `<p>${html}</p>`;
}

function escapeHtml(value) {
  return value
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

function formatTime(dateString) {
  return new Intl.DateTimeFormat([], {
    hour: "numeric",
    minute: "2-digit",
  }).format(new Date(dateString));
}

async function handleSubmit(event) {
  event.preventDefault();

  if (state.isLoading) {
    return;
  }

  const userMessage = elements.messageInput.value.trim();

  if (!userMessage) {
    showStatus("Type a message before sending.", "error");
    pulseField(elements.messageInput);
    return;
  }

  appendMessage(createMessage({ role: "user", content: userMessage }));
  elements.messageInput.value = "";
  autoResizeTextarea();

  await requestAssistantResponse(userMessage);
}

function handleComposerKeydown(event) {
  if (event.key === "Enter" && !event.shiftKey) {
    event.preventDefault();
    elements.chatForm.requestSubmit();
  }
}

function appendMessage(message) {
  state.messages.push(message);
  saveMessages();
  elements.messages.appendChild(buildMessageElement(message));
  elements.emptyState.hidden = true;
  renderHistory();
  autoScroll();
}

function replaceMessageContent(messageId, content) {
  const target = state.messages.find((message) => message.id === messageId);

  if (!target) {
    return;
  }

  target.content = content;
  saveMessages();

  const messageNode = elements.messages.querySelector(`[data-id="${messageId}"] .message__bubble`);
  if (messageNode) {
    messageNode.innerHTML = renderMarkdown(content);
    autoScroll();
  }
}

function updateAssistantActions(messageId) {
  const actionHost = elements.messages.querySelector(`[data-id="${messageId}"] .message__actions`);

  if (!actionHost || actionHost.children.length > 0) {
    return;
  }

  const message = state.messages.find((entry) => entry.id === messageId);
  if (message && message.role === "assistant" && !message.isError) {
    actionHost.appendChild(createActionButton("Copy", () => copyMessageContent(message.content)));
  }
}

async function requestAssistantResponse(userMessage) {
  setLoadingState(true);
  showStatus("Contacting BrainX...", "busy");
  const typingElement = showTypingIndicator();

  try {
    const assistantReply = await fetchGroqResponse();
    typingElement.remove();

    const assistantMessage = createMessage({ role: "assistant", content: "" });
    appendMessage(assistantMessage);
    await streamTextIntoMessage(assistantMessage.id, assistantReply);
    updateAssistantActions(assistantMessage.id);
    showStatus("Response received.", "ready");
  } catch (error) {
    console.error("Groq request failed:", error);
    typingElement.remove();
    const message = getFriendlyError(error);
    appendMessage(
      createMessage({
        role: "assistant",
        content: message,
        isError: true,
        retryPrompt: userMessage,
      })
    );
    showStatus(message, "error");
  } finally {
    setLoadingState(false);
  }
}

async function retryPrompt(prompt, errorMessageId) {
  if (state.isLoading) {
    return;
  }

  removeMessage(errorMessageId);
  await requestAssistantResponse(prompt);
}

function removeMessage(messageId) {
  state.messages = state.messages.filter((message) => message.id !== messageId);
  saveMessages();
  const node = elements.messages.querySelector(`[data-id="${messageId}"]`);
  if (node) {
    node.remove();
  }
  renderHistory();
  elements.emptyState.hidden = state.messages.length > 0;
}

function setLoadingState(isLoading) {
  state.isLoading = isLoading;
  elements.sendButton.classList.toggle("is-loading", isLoading);
  elements.sendButton.disabled = isLoading;
  elements.clearChatBtn.disabled = isLoading;
}

function showTypingIndicator() {
  const node = elements.typingTemplate.content.cloneNode(true);
  const element = node.querySelector(".message");
  elements.messages.appendChild(node);
  autoScroll();
  return elements.messages.lastElementChild || element;
}

async function fetchGroqResponse() {
  const apiKey = getConfiguredApiKey();
  const model = elements.modelInput.value.trim();
  const proxyUrl = elements.proxyUrlInput.value.trim();
  const endpoint = proxyUrl || "https://api.groq.com/openai/v1/chat/completions";

  if (!proxyUrl && !apiKey) {
    throw new Error("missing_api_key");
  }

  if (!model) {
    throw new Error("missing_model");
  }

  // Send the visible conversation context, excluding error bubbles.
  const chatMessages = state.messages
    .filter((message) => message.role === "user" || (message.role === "assistant" && !message.isError))
    .map((message) => ({
      role: message.role,
      content: message.content,
    }));

  if (chatMessages.length === 0) {
    throw new Error("empty_payload");
  }

  const payload = {
    model,
    messages: chatMessages,
  };

  const headers = {
    "Content-Type": "application/json",
  };

  if (!proxyUrl) {
    headers.Authorization = `Bearer ${apiKey}`;
  }

  let response;

  try {
    response = await fetch(endpoint, {
      method: "POST",
      headers,
      body: JSON.stringify(payload),
    });
  } catch (error) {
    throw new Error("network_error");
  }

  if (!response.ok) {
    const errorText = await response.text();
    console.error("API Error Response:", errorText);
    const errorCode = mapHttpError(response.status, errorText);
    throw new Error(errorText || errorCode);
  }

  const data = await response.json();
  const assistantReply = data?.choices?.[0]?.message?.content?.trim();

  if (!assistantReply) {
    throw new Error("empty_response");
  }

  return assistantReply;
}

function mapHttpError(status, errorText) {
  if (status === 401 || status === 403) {
    return "invalid_api_key";
  }

  if (status === 429) {
    return "rate_limited";
  }

  if (status >= 500) {
    return "server_error";
  }

  if (errorText?.toLowerCase().includes("rate")) {
    return "rate_limited";
  }

  return "api_error";
}

function getFriendlyError(error) {
  const code = error instanceof Error ? error.message : "api_error";

  if (code.includes("invalid_api_key")) {
    return "The API key was rejected. Double-check the key in script.js and try again.";
  }

  if (code.includes("rate_limit") || code.includes("rate_limited")) {
    return "The API rate limit was reached. Wait a moment and try again.";
  }

  if (code.includes("model")) {
    return "The selected Groq model was rejected. Check the model name and try again.";
  }

  switch (code) {
    case "missing_api_key":
      return "Add your Groq API key in script.js or use a backend proxy URL before sending a request.";
    case "missing_model":
      return "Enter a Groq model name before sending a request.";
    case "invalid_api_key":
      return "The API key was rejected. Double-check the key or switch to a backend proxy.";
    case "rate_limited":
      return "The API rate limit was reached. Wait a moment and try again.";
    case "network_error":
      return "Network request failed. Check your internet connection or proxy URL and retry.";
    case "empty_response":
      return "The API returned an empty response. Try sending the prompt again.";
    case "server_error":
      return "The Groq service is having trouble right now. Please retry in a moment.";
    default:
      return `Something went wrong: ${code}`;
  }
}

function showStatus(message, mode = "ready") {
  const label = elements.statusBadge.querySelector("span:last-child");
  label.textContent = message;

  elements.statusBadge.classList.remove("is-error", "is-busy");

  if (mode === "error") {
    elements.statusBadge.classList.add("is-error");
  }

  if (mode === "busy") {
    elements.statusBadge.classList.add("is-busy");
  }
}

function pulseField(field) {
  field.focus();
  field.animate(
    [
      { transform: "translateX(0)" },
      { transform: "translateX(-4px)" },
      { transform: "translateX(4px)" },
      { transform: "translateX(0)" },
    ],
    {
      duration: 250,
      easing: "ease-out",
    }
  );
}

async function streamTextIntoMessage(messageId, fullText) {
  // This simulates a streamed reply even when the API returns the full message at once.
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const step = reducedMotion ? fullText.length : Math.max(2, Math.floor(fullText.length / 80));

  for (let index = step; index <= fullText.length; index += step) {
    replaceMessageContent(messageId, fullText.slice(0, index));
    await delay(reducedMotion ? 0 : 18);
  }

  replaceMessageContent(messageId, fullText);
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function copyMessageContent(content) {
  try {
    await navigator.clipboard.writeText(content);
    showStatus("Response copied to clipboard.", "ready");
  } catch (error) {
    showStatus("Clipboard access failed in this browser.", "error");
  }
}

function renderHistory() {
  const userMessages = state.messages.filter((message) => message.role === "user").slice(-10).reverse();
  elements.historyCount.textContent = String(userMessages.length);

  if (!userMessages.length) {
    elements.historyList.innerHTML = '<p class="history-list__empty">Your recent prompts will appear here for quick navigation.</p>';
    return;
  }

  elements.historyList.innerHTML = "";

  userMessages.forEach((message) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "history-item";
    button.innerHTML = `
      <span class="history-item__label">${escapeHtml(truncateText(message.content, 40))}</span>
      <span class="history-item__time">${formatTime(message.createdAt)}</span>
    `;

    button.addEventListener("click", () => {
      const target = elements.messages.querySelector(`[data-id="${message.id}"]`);
      if (target) {
        target.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });

    elements.historyList.appendChild(button);
  });
}

function truncateText(value, maxLength) {
  return value.length > maxLength ? `${value.slice(0, maxLength - 1)}...` : value;
}

function clearChat() {
  state.messages = [];
  saveMessages();
  renderMessages();
  renderHistory();
  showStatus("Chat cleared from local storage.", "ready");
}

function autoResizeTextarea() {
  // Use 'inherit' to reset height smoothly before recalculating
  const target = elements.messageInput;
  target.style.height = "inherit";
  const newHeight = Math.min(target.scrollHeight, 180);
  target.style.height = `${newHeight}px`;
}

function autoScroll() {
  elements.chatLayout.scrollTop = elements.chatLayout.scrollHeight;
}
