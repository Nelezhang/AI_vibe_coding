const $ = (selector) => document.querySelector(selector);
const conversation = $('#conversation');
const messageInput = $('#message-input');
const settingsDialog = $('#settings-dialog');
const defaults = {
  chat_base_url: 'https://api.openai.com/v1',
  chat_model: 'gpt-4o-mini',
  embedding_base_url: 'https://api.openai.com/v1',
  embedding_model: 'text-embedding-3-small',
};
const saved = JSON.parse(localStorage.getItem('fieldnote-preferences') || '{}');
const preferences = { ...defaults, ...saved };
let apiKey = '';
let embeddingApiKey = '';
let toastTimer;
let serverConfigured = false;
let serverEmbeddingReady = false;
let serverEmbeddingMode = 'local';
let serverConfig = { ...defaults };
let shortcuts = { focus: '/', settings: '?', send: 'Meta+Enter', ...(saved.shortcuts || {}) };

function showToast(message) {
  const toast = $('#toast');
  toast.textContent = message;
  toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove('visible'), 2600);
}

function modelConfig() {
  return { ...preferences, api_key: apiKey, embedding_api_key: embeddingApiKey };
}

async function api(path, body) {
  const response = await fetch(path, {
    method: body ? 'POST' : 'GET',
    headers: body ? { 'Content-Type': 'application/json' } : {},
    body: body ? JSON.stringify({ ...body, config: modelConfig() }) : undefined,
  });
  const data = await response.json();
  if (!response.ok) throw new Error(data.error || 'Something went wrong.');
  return data;
}

function renderSources(sources) {
  $('#source-count').textContent = sources.length;
  $('#source-list').replaceChildren();
  if (!sources.length) {
    const empty = document.createElement('p');
    empty.className = 'empty-sources';
    empty.textContent = 'Indexed pages will appear here.';
    $('#source-list').append(empty);
    return;
  }
  for (const source of sources) {
    const link = document.createElement('a');
    link.className = 'source-item';
    link.href = source.source_url;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    const icon = document.createElement('span');
    icon.className = 'source-icon';
    icon.textContent = '↗';
    const details = document.createElement('span');
    details.style.minWidth = '0';
    const name = document.createElement('span');
    name.className = 'source-name';
    name.textContent = source.title;
    const meta = document.createElement('span');
    meta.className = 'source-meta';
    meta.textContent = `${source.chunks} passages`;
    details.append(name, meta);
    link.append(icon, details);
    $('#source-list').append(link);
  }
}

async function refreshSources() {
  try {
    const data = await api('/api/sources');
    renderSources(data.sources);
  } catch (error) {
    showToast(error.message);
  }
}

async function refreshServerStatus() {
  try {
    const data = await api('/api/status');
    serverConfigured = data.configured;
    serverEmbeddingReady = data.embedding_ready;
    serverEmbeddingMode = data.embedding_mode;
    serverConfig = data;
    const overrides = new Set(saved.providerOverrides || []);
    for (const key of ['chat_base_url', 'chat_model', 'embedding_base_url', 'embedding_model']) {
      preferences[key] = overrides.has(key) && saved[key] ? saved[key] : data[key];
    }
    updateModelStatus();
  } catch (error) {
    showToast(error.message);
  }
}

function openSettings() {
  $('#api-key').value = apiKey;
  $('#embedding-api-key').value = embeddingApiKey;
  $('#chat-base-url').value = preferences.chat_base_url;
  $('#chat-model').value = preferences.chat_model;
  $('#embedding-base-url').value = preferences.embedding_base_url;
  $('#embedding-model').value = preferences.embedding_model;
  $('#font-choice').value = saved.font || 'dm';
  $('#font-size').value = saved.fontSize || 'medium';
  $('#shortcut-focus').value = shortcuts.focus;
  $('#shortcut-settings').value = shortcuts.settings;
  $('#shortcut-send').value = shortcuts.send;
  settingsDialog.showModal();
}

function updateModelStatus() {
  const chatReady = apiKey || serverConfigured;
  const embeddingHost = new URL(preferences.embedding_base_url).hostname;
  const sameAsServerConfig = preferences.embedding_base_url === serverConfig.embedding_base_url;
  const embeddingMode = embeddingApiKey && embeddingHost !== 'api.deepseek.com'
    ? 'api'
    : sameAsServerConfig
      ? serverEmbeddingMode
      : embeddingHost !== 'api.deepseek.com' && embeddingHost === new URL(preferences.chat_base_url).hostname
        ? 'api'
        : 'local';
  const embeddingReady = serverEmbeddingReady || embeddingApiKey || embeddingMode === 'local';
  $('#model-label').textContent = chatReady ? preferences.chat_model : 'Ready to connect';
  $('#assistant-status').textContent = !chatReady
    ? 'Needs API setup'
    : embeddingReady
      ? embeddingMode === 'local' ? 'Local retrieval ready' : 'Ready to index & answer'
      : 'Embedding provider needed';
  $('.detail-copy').textContent = !chatReady
    ? 'Connect a chat and embedding model to start answering customer questions.'
    : embeddingReady
      ? embeddingMode === 'local'
        ? 'DeepSeek handles replies. Local vector retrieval is active; configure an embeddings API for semantic matching.'
        : 'Your configured chat and embedding models are ready.'
      : 'Configure a compatible embeddings provider to index pages and answer questions.';
  $('.status-dot').style.background = chatReady && embeddingReady ? '#71ae7b' : '#e2a353';
}

function applyAppearance() {
  document.body.classList.remove('font-serif', 'font-mono', 'font-small', 'font-large');
  if (saved.font === 'serif') document.body.classList.add('font-serif');
  if (saved.font === 'mono') document.body.classList.add('font-mono');
  if (saved.fontSize === 'small') document.body.classList.add('font-small');
  if (saved.fontSize === 'large') document.body.classList.add('font-large');
}

function addUserMessage(text) {
  const wrapper = document.createElement('article');
  wrapper.className = 'message user';
  const body = document.createElement('div');
  body.className = 'message-body';
  body.textContent = text;
  wrapper.append(body);
  conversation.append(wrapper);
  wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function addAssistantMessage(answer, sources = []) {
  const wrapper = document.createElement('article');
  wrapper.className = 'message';
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = '✳';
  const body = document.createElement('div');
  body.className = 'message-body';
  const text = document.createElement('div');
  text.className = 'assistant-answer';
  text.textContent = answer;
  body.append(text);
  if (sources.length) {
    const citations = document.createElement('div');
    citations.className = 'citations';
    for (const source of sources) {
      const link = document.createElement('a');
      link.className = 'citation';
      link.href = source.url;
      link.target = '_blank';
      link.rel = 'noopener noreferrer';
      link.textContent = `↗ ${source.title}`;
      link.title = source.url;
      citations.append(link);
    }
    body.append(citations);
  }
  const meta = document.createElement('div');
  meta.className = 'message-meta';
  meta.textContent = 'FIELDNOTE ASSISTANT';
  body.append(meta);
  wrapper.append(avatar, body);
  conversation.append(wrapper);
  wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

function showTyping() {
  const wrapper = document.createElement('article');
  wrapper.className = 'message';
  wrapper.id = 'typing-indicator';
  const avatar = document.createElement('span');
  avatar.className = 'avatar';
  avatar.textContent = '✳';
  const dots = document.createElement('div');
  dots.className = 'typing';
  dots.innerHTML = '<span></span><span></span><span></span>';
  wrapper.append(avatar, dots);
  conversation.append(wrapper);
  wrapper.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
}

async function sendMessage(text = messageInput.value.trim()) {
  if (!text) return;
  if (!apiKey && !serverConfigured) {
    openSettings();
    $('#settings-status').textContent = 'Add your API key to send a question.';
    return;
  }
  $('#welcome')?.remove();
  addUserMessage(text);
  messageInput.value = '';
  messageInput.style.height = 'auto';
  $('#send-button').disabled = true;
  showTyping();
  try {
    const data = await api('/api/chat', { message: text });
    $('#typing-indicator')?.remove();
    addAssistantMessage(data.answer, data.sources);
  } catch (error) {
    $('#typing-indicator')?.remove();
    addAssistantMessage(`I couldn't complete that request. ${error.message}`);
  } finally {
    $('#send-button').disabled = false;
    messageInput.focus();
  }
}

$('#index-form').addEventListener('submit', async (event) => {
  event.preventDefault();
  const urls = $('#url-input').value.split(/\s+/).map((url) => url.trim()).filter(Boolean);
  if (!urls.length) {
    $('#index-status').textContent = 'Add at least one URL first.';
    return;
  }
  $('#index-status').textContent = 'Reading pages and creating embeddings…';
  $('.index-button').disabled = true;
  try {
    const data = await api('/api/index', { urls });
    $('#index-status').textContent = `Indexed ${data.indexed.length} page${data.indexed.length === 1 ? '' : 's'}.`;
    $('#url-input').value = '';
    await refreshSources();
  } catch (error) {
    $('#index-status').textContent = error.message;
  } finally {
    $('.index-button').disabled = false;
  }
});

$('#chat-form').addEventListener('submit', (event) => {
  event.preventDefault();
  sendMessage();
});
messageInput.addEventListener('input', () => {
  messageInput.style.height = 'auto';
  messageInput.style.height = `${Math.min(messageInput.scrollHeight, 150)}px`;
});
document.querySelectorAll('.suggestion').forEach((button) => {
  button.addEventListener('click', () => {
    messageInput.value = button.dataset.question;
    sendMessage(button.dataset.question);
  });
});
$('#settings-button').addEventListener('click', openSettings);
$('#mobile-settings-button').addEventListener('click', openSettings);
$('#setup-link').addEventListener('click', openSettings);
$('#clear-button').addEventListener('click', () => {
  conversation.replaceChildren($('#welcome-template')?.content.cloneNode(true) || createWelcome());
});

function createWelcome() {
  const welcome = document.createElement('div');
  welcome.id = 'welcome';
  welcome.className = 'welcome-state';
  welcome.innerHTML = '<div class="welcome-art" aria-hidden="true"><span class="art-sun"></span><span class="art-line art-line-one"></span><span class="art-line art-line-two"></span><span class="art-line art-line-three"></span><span class="art-spark">✳</span></div><p class="eyebrow">A LITTLE MORE HELPFUL</p><h2>Good service starts<br>with a clear answer.</h2><p class="welcome-copy">Ask about your policies, products, or processes. Answers draw from the pages you’ve indexed.</p><div class="suggestions"><button type="button" class="suggestion" data-question="What can you help me with?">What can you help me with?<span aria-hidden="true">↗</span></button><button type="button" class="suggestion" data-question="What is your return policy?">What is your return policy?<span aria-hidden="true">↗</span></button></div>';
  welcome.querySelectorAll('.suggestion').forEach((button) => button.addEventListener('click', () => sendMessage(button.dataset.question)));
  return welcome;
}

$('#preferences-form').addEventListener('submit', (event) => {
  event.preventDefault();
  apiKey = $('#api-key').value.trim();
  embeddingApiKey = $('#embedding-api-key').value.trim();
  preferences.chat_base_url = $('#chat-base-url').value.trim() || defaults.chat_base_url;
  preferences.chat_model = $('#chat-model').value.trim() || defaults.chat_model;
  preferences.embedding_base_url = $('#embedding-base-url').value.trim() || defaults.embedding_base_url;
  preferences.embedding_model = $('#embedding-model').value.trim() || defaults.embedding_model;
  saved.font = $('#font-choice').value;
  saved.fontSize = $('#font-size').value;
  shortcuts = {
    focus: $('#shortcut-focus').value.trim() || '/',
    settings: $('#shortcut-settings').value.trim() || '?',
    send: $('#shortcut-send').value.trim() || 'Meta+Enter',
  };
  saved.shortcuts = shortcuts;
  saved.providerOverrides = Object.keys(defaults).filter((key) => preferences[key] !== serverConfig[key]);
  Object.assign(saved, preferences);
  localStorage.setItem('fieldnote-preferences', JSON.stringify(saved));
  applyAppearance();
  updateModelStatus();
  $('#settings-status').textContent = 'Preferences saved.';
  setTimeout(() => settingsDialog.close(), 450);
});

for (const input of document.querySelectorAll('.shortcut-input')) {
  input.addEventListener('keydown', (event) => {
    event.preventDefault();
    const parts = [];
    if (event.metaKey) parts.push('Meta');
    if (event.ctrlKey) parts.push('Ctrl');
    if (event.altKey) parts.push('Alt');
    if (event.shiftKey) parts.push('Shift');
    if (!['Control', 'Alt', 'Shift', 'Meta'].includes(event.key)) parts.push(event.key.length === 1 ? event.key : event.key);
    if (parts.length) input.value = parts.join('+');
  });
}

function matchesShortcut(event, shortcut) {
  const parts = shortcut.split('+');
  const key = parts.at(-1);
  const modifiers = new Set(parts.slice(0, -1));
  const actual = new Set();
  if (event.metaKey) actual.add('Meta');
  if (event.ctrlKey) actual.add('Ctrl');
  if (event.altKey) actual.add('Alt');
  if (event.shiftKey) actual.add('Shift');
  return event.key.toLowerCase() === key.toLowerCase() && modifiers.size === actual.size && [...modifiers].every((item) => actual.has(item));
}

document.addEventListener('keydown', (event) => {
  if (settingsDialog.open && event.key === 'Escape') return;
  const target = event.target;
  const typing = target instanceof HTMLInputElement || target instanceof HTMLTextAreaElement || target instanceof HTMLSelectElement;
  if (matchesShortcut(event, shortcuts.send) && (!typing || target === messageInput)) {
    event.preventDefault();
    sendMessage();
  } else if (typing) {
    return;
  } else if (matchesShortcut(event, shortcuts.focus)) {
    event.preventDefault();
    messageInput.focus();
  } else if (matchesShortcut(event, shortcuts.settings)) {
    event.preventDefault();
    openSettings();
  }
});

applyAppearance();
updateModelStatus();
refreshSources();
refreshServerStatus();