/**
 * Content Script
 * 在 Power BI 页面注入悬浮图标和 Modal
 * 主要交互都在这里进行
 */

console.log('[Content] Power BI Data Analyzer content script loaded');

// ============================================
// Configuration
// ============================================
const API_BASE = 'http://localhost:3002/api/v1';
const AI_API_BASE = 'http://localhost:3003/api/v1';
const POWERBI_API = 'https://api.powerbi.com/v1.0/myorg';

// ============================================
// State
// ============================================
let userInfo = null;
let accessToken = null;
let currentWorkspaceId = null;
let currentWorkspaceName = null;
let chatHistory = [];
let analysisResult = null;
let searchResult = null;
let selectedFields = new Set();
let workspaces = [];
let datasets = [];

// ============================================
// Access Token Extraction
// ============================================
function extractAccessToken() {
  console.log('[Content] Extracting access token...');
  
  try {
    // 方法1: 从 sessionStorage 获取
    const keys = Object.keys(sessionStorage);
    for (const key of keys) {
      if (key.includes('accesstoken') || key.includes('access_token')) {
        try {
          const data = JSON.parse(sessionStorage.getItem(key));
          if (data?.secret) {
            console.log('[Content] Found token in sessionStorage');
            return data.secret;
          }
        } catch (e) {}
      }
    }

    // 方法2: 从 localStorage 获取 MSAL token
    const msalKeys = Object.keys(localStorage).filter(k => k.includes('msal'));
    for (const key of msalKeys) {
      try {
        const data = JSON.parse(localStorage.getItem(key));
        if (data?.accessToken) {
          console.log('[Content] Found token in localStorage (MSAL)');
          return data.accessToken;
        }
        if (data?.secret) {
          console.log('[Content] Found token secret in localStorage');
          return data.secret;
        }
      } catch (e) {}
    }

    // 方法3: 从 IndexedDB 获取 (异步，这里简化处理)
    console.log('[Content] No token found in storage');
    return null;
  } catch (error) {
    console.error('[Content] Error extracting token:', error);
    return null;
  }
}

// ============================================
// User Info Extraction
// ============================================
function extractUserInfo() {
  console.log('[Content] Extracting user info from page...');
  
  try {
    let userData = null;
    
    // 从 localStorage 获取 MSAL 账户信息
    const keys = Object.keys(localStorage);
    for (const key of keys) {
      if (key.includes('msal') && key.includes('account')) {
        try {
          const data = JSON.parse(localStorage.getItem(key));
          if (data?.username || data?.name) {
            userData = {
              email: data.username || data.idTokenClaims?.preferred_username,
              displayName: data.name || data.idTokenClaims?.name,
            };
            console.log('[Content] Found user in MSAL account:', userData);
            break;
          }
        } catch (e) {}
      }
    }

    // 从 sessionStorage 获取
    if (!userData) {
      for (const key of Object.keys(sessionStorage)) {
        if (key.includes('user') || key.includes('account')) {
          try {
            const data = JSON.parse(sessionStorage.getItem(key));
            if (data?.username || data?.name) {
              userData = {
                email: data.username,
                displayName: data.name,
              };
              break;
            }
          } catch (e) {}
        }
      }
    }

    // 尝试从页面 URL 获取 workspace 信息
    const url = window.location.href;
    const groupMatch = url.match(/groups\/([a-f0-9-]+)/i);
    if (groupMatch) {
      currentWorkspaceId = groupMatch[1];
      console.log('[Content] Current workspace ID from URL:', currentWorkspaceId);
    }

    console.log('[Content] Extracted user data:', userData);
    return userData;
  } catch (error) {
    console.error('[Content] Error extracting user info:', error);
    return null;
  }
}

// ============================================
// Power BI API Calls
// ============================================
async function fetchWorkspaces() {
  console.log('[Content] Fetching workspaces from Power BI API...');
  
  if (!accessToken) {
    accessToken = extractAccessToken();
    if (!accessToken) {
      console.log('[Content] No access token available');
      return [];
    }
  }

  try {
    const response = await fetch(`${POWERBI_API}/groups`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      console.error('[Content] Failed to fetch workspaces:', response.status);
      return [];
    }

    const data = await response.json();
    workspaces = data.value || [];
    console.log('[Content] Fetched workspaces:', workspaces.length);
    return workspaces;
  } catch (error) {
    console.error('[Content] Error fetching workspaces:', error);
    return [];
  }
}

async function fetchDatasets(workspaceId) {
  console.log('[Content] Fetching datasets for workspace:', workspaceId);
  
  if (!accessToken) {
    accessToken = extractAccessToken();
    if (!accessToken) {
      console.log('[Content] No access token available');
      return [];
    }
  }

  try {
    const response = await fetch(`${POWERBI_API}/groups/${workspaceId}/datasets`, {
      headers: {
        'Authorization': `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
    });

    if (!response.ok) {
      console.error('[Content] Failed to fetch datasets:', response.status);
      return [];
    }

    const data = await response.json();
    datasets = data.value || [];
    console.log('[Content] Fetched datasets:', datasets.length);
    return datasets;
  } catch (error) {
    console.error('[Content] Error fetching datasets:', error);
    return [];
  }
}

async function fetchDatasetSchema(workspaceId, datasetId) {
  console.log('[Content] Fetching schema for dataset:', datasetId);
  
  if (!accessToken) {
    console.log('[Content] No access token available');
    return null;
  }

  try {
    // 使用 DAX 查询获取表和列信息
    const response = await fetch(
      `${POWERBI_API}/groups/${workspaceId}/datasets/${datasetId}/executeQueries`,
      {
        method: 'POST',
        headers: {
          'Authorization': `Bearer ${accessToken}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          queries: [
            { query: 'EVALUATE INFO.TABLES()' },
          ],
          serializerSettings: { includeNulls: true },
        }),
      }
    );

    if (!response.ok) {
      console.error('[Content] Failed to fetch schema:', response.status);
      return null;
    }

    const data = await response.json();
    console.log('[Content] Dataset schema:', data);
    return data;
  } catch (error) {
    console.error('[Content] Error fetching schema:', error);
    return null;
  }
}

// ============================================
// Floating Action Button
// ============================================
function createFloatingIcon() {
  console.log('[Content] Creating floating icon...');
  
  if (document.getElementById('pbi-analyzer-fab')) {
    console.log('[Content] FAB already exists');
    return;
  }

  const fab = document.createElement('div');
  fab.id = 'pbi-analyzer-fab';
  fab.innerHTML = `
    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
      <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
      <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
    </svg>
  `;
  fab.title = 'Power BI Data Analyzer';
  
  fab.addEventListener('click', () => {
    console.log('[Content] FAB clicked');
    toggleModal();
  });

  document.body.appendChild(fab);
  console.log('[Content] FAB created');
}

// ============================================
// Modal
// ============================================
function createModal() {
  console.log('[Content] Creating modal...');
  
  if (document.getElementById('pbi-analyzer-modal')) {
    return document.getElementById('pbi-analyzer-modal');
  }

  const modal = document.createElement('div');
  modal.id = 'pbi-analyzer-modal';
  modal.className = 'pbi-modal hidden';
  
  modal.innerHTML = `
    <div class="pbi-modal-content">
      <!-- Header -->
      <div class="pbi-modal-header">
        <div class="pbi-modal-title">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M12 2L2 7L12 12L22 7L12 2Z" stroke="currentColor" stroke-width="2"/>
            <path d="M2 17L12 22L22 17" stroke="currentColor" stroke-width="2"/>
            <path d="M2 12L12 17L22 12" stroke="currentColor" stroke-width="2"/>
          </svg>
          <span>Power BI Analyzer</span>
        </div>
        <button class="pbi-modal-close" id="pbi-modal-close">
          <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
            <path d="M18 6L6 18M6 6L18 18" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </button>
      </div>
      
      <!-- User Info -->
      <div class="pbi-modal-user" id="pbi-modal-user">
        <div class="pbi-user-avatar" id="pbi-user-avatar">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="8" r="4" stroke="currentColor" stroke-width="2"/>
            <path d="M4 20C4 16.6863 7.58172 14 12 14C16.4183 14 20 16.6863 20 20" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>
          </svg>
        </div>
        <div class="pbi-user-info">
          <div class="pbi-user-name" id="pbi-user-name">未登录</div>
          <div class="pbi-user-email" id="pbi-user-email">请登录 Power BI</div>
        </div>
        <div class="pbi-service-status" id="pbi-service-status">
          <span class="pbi-status-dot offline" id="pbi-status-dot"></span>
          <span id="pbi-status-text">检查中...</span>
        </div>
      </div>

      <!-- Workspace Selector -->
      <div class="pbi-workspace-selector" id="pbi-workspace-selector">
        <label>当前 Workspace:</label>
        <select id="pbi-workspace-select">
          <option value="">加载中...</option>
        </select>
      </div>

      <!-- Tab Navigation -->
      <div class="pbi-tabs">
        <button class="pbi-tab active" data-tab="chat">💬 对话</button>
        <button class="pbi-tab" data-tab="search">🔍 搜索</button>
        <button class="pbi-tab" data-tab="results">📊 结果</button>
      </div>

      <!-- Tab Content: Chat -->
      <div class="pbi-tab-content active" id="pbi-tab-chat">
        <div class="pbi-chat-messages" id="pbi-chat-messages">
          <div class="pbi-chat-welcome">
            <p>👋 你好！我是 Power BI 数据分析助手。</p>
            <p>你可以：</p>
            <ul>
              <li>直接问我数据相关问题</li>
              <li>切换到"搜索"标签搜索字段</li>
              <li>描述你需要的数据，我帮你找</li>
            </ul>
          </div>
        </div>
        
        <div class="pbi-chat-input-container">
          <textarea 
            id="pbi-chat-input" 
            class="pbi-chat-input" 
            placeholder="输入消息或数据需求..."
            rows="1"
          ></textarea>
          <button id="pbi-chat-send" class="pbi-chat-send">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none">
              <path d="M22 2L11 13M22 2L15 22L11 13M22 2L2 9L11 13" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>
            </svg>
          </button>
        </div>
      </div>

      <!-- Tab Content: Search -->
      <div class="pbi-tab-content" id="pbi-tab-search">
        <div class="pbi-search-container">
          <div class="pbi-search-input-wrapper">
            <input 
              type="text" 
              id="pbi-search-input" 
              class="pbi-search-input" 
              placeholder="输入字段需求，如：销售额、客户数量..."
            />
            <button id="pbi-search-btn" class="pbi-search-btn">搜索</button>
          </div>
          
          <div id="pbi-search-loading" class="pbi-loading hidden">
            <div class="pbi-spinner"></div>
            <span>AI 分析中...</span>
          </div>
          
          <div id="pbi-analysis-result" class="pbi-analysis-result hidden">
            <div class="pbi-analysis-header">
              <span class="pbi-analysis-title">🤖 AI 分析</span>
              <div class="pbi-analysis-tags">
                <span class="pbi-tag" id="pbi-intent-tag">查询</span>
                <span class="pbi-tag" id="pbi-clarity-tag">精确</span>
              </div>
            </div>
            <div class="pbi-keywords" id="pbi-keywords"></div>
          </div>
          
          <div id="pbi-fields-result" class="pbi-fields-result hidden">
            <div class="pbi-fields-header">
              <span>匹配字段</span>
              <span class="pbi-fields-count" id="pbi-fields-count">(0)</span>
            </div>
            <div class="pbi-fields-list" id="pbi-fields-list"></div>
          </div>
        </div>
      </div>

      <!-- Tab Content: Results -->
      <div class="pbi-tab-content" id="pbi-tab-results">
        <div class="pbi-results-container">
          <div id="pbi-no-results" class="pbi-no-results">
            <p>暂无结果</p>
            <p class="pbi-hint">请先在"搜索"标签中选择字段</p>
          </div>
          
          <div id="pbi-results-content" class="pbi-results-content hidden">
            <div class="pbi-selected-fields">
              <h4>已选字段 (<span id="pbi-selected-count">0</span>)</h4>
              <div id="pbi-selected-list"></div>
            </div>
            
            <div class="pbi-export-section">
              <h4>导出数据</h4>
              <div class="pbi-export-buttons">
                <button class="pbi-export-btn" id="pbi-export-excel">
                  <span>📊</span>
                  <span>Excel</span>
                </button>
                <button class="pbi-export-btn" id="pbi-export-csv">
                  <span>📄</span>
                  <span>CSV</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      <!-- Status Bar -->
      <div class="pbi-status-bar" id="pbi-status-bar"></div>
    </div>
  `;

  document.body.appendChild(modal);
  bindModalEvents();
  
  console.log('[Content] Modal created');
  return modal;
}

function bindModalEvents() {
  console.log('[Content] Binding modal events...');
  
  // Close button
  document.getElementById('pbi-modal-close').addEventListener('click', () => {
    toggleModal(false);
  });
  
  // Click outside to close
  document.getElementById('pbi-analyzer-modal').addEventListener('click', (e) => {
    if (e.target.id === 'pbi-analyzer-modal') {
      toggleModal(false);
    }
  });
  
  // Tab switching
  document.querySelectorAll('.pbi-tab').forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });
  
  // Workspace selector
  document.getElementById('pbi-workspace-select').addEventListener('change', (e) => {
    currentWorkspaceId = e.target.value;
    const selected = workspaces.find(w => w.id === currentWorkspaceId);
    currentWorkspaceName = selected?.name || '';
    console.log('[Content] Workspace changed:', currentWorkspaceId, currentWorkspaceName);
    loadWorkspaceData();
  });
  
  // Chat
  document.getElementById('pbi-chat-send').addEventListener('click', sendChatMessage);
  document.getElementById('pbi-chat-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendChatMessage();
    }
  });
  
  // Search
  document.getElementById('pbi-search-btn').addEventListener('click', handleSearch);
  document.getElementById('pbi-search-input').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      handleSearch();
    }
  });
  
  // Export
  document.getElementById('pbi-export-excel').addEventListener('click', () => handleExport('excel'));
  document.getElementById('pbi-export-csv').addEventListener('click', () => handleExport('csv'));
}

function toggleModal(show) {
  const modal = document.getElementById('pbi-analyzer-modal') || createModal();
  
  if (show === undefined) {
    show = modal.classList.contains('hidden');
  }

  console.log('[Content] Toggle modal:', show ? 'show' : 'hide');

  if (show) {
    modal.classList.remove('hidden');
    initModalData();
  } else {
    modal.classList.add('hidden');
  }
}

async function initModalData() {
  console.log('[Content] Initializing modal data...');
  
  // 更新用户信息
  updateUserInfoInModal();
  
  // 检查服务状态
  await checkServiceStatus();
  
  // 提取 token 并加载 workspaces
  accessToken = extractAccessToken();
  if (accessToken) {
    console.log('[Content] Access token found, loading workspaces...');
    await loadWorkspaces();
  } else {
    console.log('[Content] No access token, using demo data');
    showStatus('未检测到登录状态，使用演示数据', 'warning');
  }
}

async function loadWorkspaces() {
  const select = document.getElementById('pbi-workspace-select');
  select.innerHTML = '<option value="">加载中...</option>';
  
  workspaces = await fetchWorkspaces();
  
  if (workspaces.length === 0) {
    select.innerHTML = '<option value="">无可用 Workspace</option>';
    return;
  }
  
  select.innerHTML = workspaces.map(ws => 
    `<option value="${ws.id}" ${ws.id === currentWorkspaceId ? 'selected' : ''}>${ws.name}</option>`
  ).join('');
  
  // 如果没有选中的，选择第一个
  if (!currentWorkspaceId && workspaces.length > 0) {
    currentWorkspaceId = workspaces[0].id;
    currentWorkspaceName = workspaces[0].name;
    select.value = currentWorkspaceId;
  }
  
  await loadWorkspaceData();
}

async function loadWorkspaceData() {
  if (!currentWorkspaceId) return;
  
  console.log('[Content] Loading workspace data:', currentWorkspaceId);
  datasets = await fetchDatasets(currentWorkspaceId);
  console.log('[Content] Loaded datasets:', datasets.length);
}

function switchTab(tabName) {
  console.log('[Content] Switching to tab:', tabName);
  
  document.querySelectorAll('.pbi-tab').forEach(tab => {
    tab.classList.toggle('active', tab.dataset.tab === tabName);
  });
  
  document.querySelectorAll('.pbi-tab-content').forEach(content => {
    content.classList.toggle('active', content.id === `pbi-tab-${tabName}`);
  });
}

// ============================================
// Service Status
// ============================================
async function checkServiceStatus() {
  console.log('[Content] Checking service status...');
  
  const statusDot = document.getElementById('pbi-status-dot');
  const statusText = document.getElementById('pbi-status-text');
  
  try {
    const response = await fetch(`${AI_API_BASE}/health`);
    const data = await response.json();
    
    console.log('[Content] Service health:', data);
    
    statusDot.classList.remove('offline');
    statusDot.classList.add('online');
    statusText.textContent = '服务已连接';
    
    return true;
  } catch (error) {
    console.error('[Content] Service check error:', error);
    
    statusDot.classList.remove('online');
    statusDot.classList.add('offline');
    statusText.textContent = '服务未连接';
    
    showStatus('后端服务未启动，请运行 npm run server:ai 和 npm run server:powerbi', 'error');
    return false;
  }
}

// ============================================
// User Info
// ============================================
function updateUserInfoInModal() {
  console.log('[Content] Updating user info in modal...');
  
  userInfo = extractUserInfo();
  
  const nameEl = document.getElementById('pbi-user-name');
  const emailEl = document.getElementById('pbi-user-email');
  const avatarEl = document.getElementById('pbi-user-avatar');

  if (userInfo && (userInfo.displayName || userInfo.email)) {
    nameEl.textContent = userInfo.displayName || '用户';
    emailEl.textContent = userInfo.email || '';
    
    // 通知 background 和 popup
    chrome.runtime.sendMessage({
      type: 'SET_USER_INFO',
      data: userInfo,
    }).catch(() => {});
    
    console.log('[Content] User info updated:', userInfo);
  } else {
    nameEl.textContent = '未登录';
    emailEl.textContent = '请登录 Power BI';
  }
}

// ============================================
// Chat Functions
// ============================================
async function sendChatMessage() {
  const input = document.getElementById('pbi-chat-input');
  const message = input.value.trim();
  
  if (!message) return;
  
  console.log('[Content] Sending chat message:', message);
  
  input.value = '';
  addChatMessage('user', message);
  chatHistory.push({ role: 'user', content: message });
  
  const loadingId = addChatMessage('assistant', '思考中...', true);
  
  try {
    // 检查是否是数据查询请求
    if (isDataQuery(message)) {
      console.log('[Content] Detected data query, performing search...');
      removeChatMessage(loadingId);
      
      document.getElementById('pbi-search-input').value = message;
      await handleSearch();
      
      addChatMessage('assistant', '我已经帮你搜索了相关字段，请切换到"搜索"标签查看结果。');
      switchTab('search');
      return;
    }
    
    // 普通对话
    const response = await fetch(`${AI_API_BASE}/chat`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        message,
        history: chatHistory.slice(-10),
      }),
    });

    removeChatMessage(loadingId);

    if (!response.ok) {
      throw new Error('Chat API error');
    }

    const data = await response.json();
    console.log('[Content] Chat response received');
    
    addChatMessage('assistant', data.message);
    chatHistory.push({ role: 'assistant', content: data.message });
    
  } catch (error) {
    console.error('[Content] Chat error:', error);
    removeChatMessage(loadingId);
    addChatMessage('assistant', '抱歉，服务暂时不可用。请确保后端服务已启动。');
  }
}

function isDataQuery(message) {
  const keywords = ['查询', '搜索', '找', '需要', '想要', '获取', '导出', '字段', '数据', 
                    'query', 'search', 'find', 'get', 'export', 'field', 'data'];
  return keywords.some(k => message.toLowerCase().includes(k));
}

function addChatMessage(role, content, isLoading = false) {
  const container = document.getElementById('pbi-chat-messages');
  const messageId = `msg-${Date.now()}`;
  
  const messageEl = document.createElement('div');
  messageEl.id = messageId;
  messageEl.className = `pbi-chat-message pbi-chat-${role}${isLoading ? ' loading' : ''}`;
  messageEl.innerHTML = `<div class="pbi-message-content">${formatMessage(content)}</div>`;
  
  container.appendChild(messageEl);
  container.scrollTop = container.scrollHeight;
  
  return messageId;
}

function removeChatMessage(messageId) {
  document.getElementById(messageId)?.remove();
}

function formatMessage(content) {
  return content
    .replace(/\n/g, '<br>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`(.*?)`/g, '<code>$1</code>');
}

// ============================================
// Search Functions
// ============================================
async function handleSearch() {
  const input = document.getElementById('pbi-search-input');
  const query = input.value.trim();
  
  if (!query) {
    showStatus('请输入搜索内容', 'warning');
    return;
  }
  
  console.log('[Content] Searching:', query);
  
  const loading = document.getElementById('pbi-search-loading');
  const analysisDiv = document.getElementById('pbi-analysis-result');
  const fieldsDiv = document.getElementById('pbi-fields-result');
  
  loading.classList.remove('hidden');
  analysisDiv.classList.add('hidden');
  fieldsDiv.classList.add('hidden');
  
  try {
    // Step 1: AI Analysis
    console.log('[Content] Step 1: AI analysis...');
    const analyzeResponse = await fetch(`${AI_API_BASE}/analyze`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ text: query }),
    });
    
    if (!analyzeResponse.ok) {
      throw new Error('AI 分析失败');
    }
    
    analysisResult = await analyzeResponse.json();
    console.log('[Content] Analysis result:', analysisResult);
    
    showAnalysisResult(analysisResult);
    
    // Step 2: Field Search (使用本地服务或 Power BI API)
    console.log('[Content] Step 2: Field search...');
    const keywords = (analysisResult.keywords || []).map(k => k.normalized || k.original);
    
    // 优先使用本地服务（有模拟数据）
    const searchResponse = await fetch(`${API_BASE}/workspaces/${currentWorkspaceId || 'ws-001'}/fields/search`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        keywords,
        matchType: 'fuzzy',
      }),
    });
    
    if (!searchResponse.ok) {
      throw new Error('字段搜索失败');
    }
    
    searchResult = await searchResponse.json();
    console.log('[Content] Search result:', searchResult);
    
    showFieldResults(searchResult);
    showStatus('搜索完成，请选择需要的字段', 'success');
    
  } catch (error) {
    console.error('[Content] Search error:', error);
    showStatus('搜索失败: ' + error.message, 'error');
  } finally {
    loading.classList.add('hidden');
  }
}

function showAnalysisResult(result) {
  const div = document.getElementById('pbi-analysis-result');
  div.classList.remove('hidden');
  
  const intentMap = { query: '查询', search: '搜索', export: '导出' };
  document.getElementById('pbi-intent-tag').textContent = 
    intentMap[result.intent?.type] || '查询';
  
  const clarityTag = document.getElementById('pbi-clarity-tag');
  const clarity = result.inputClarity || 'fuzzy';
  clarityTag.textContent = clarity === 'precise' ? '精确' : '模糊';
  clarityTag.className = `pbi-tag ${clarity}`;
  
  const keywordsDiv = document.getElementById('pbi-keywords');
  keywordsDiv.innerHTML = (result.keywords || [])
    .map(k => `<span class="pbi-keyword">${k.original} → ${k.normalized}</span>`)
    .join('');
}

function showFieldResults(result) {
  const div = document.getElementById('pbi-fields-result');
  div.classList.remove('hidden');
  
  const fields = result.fields || [];
  document.getElementById('pbi-fields-count').textContent = `(${fields.length})`;
  
  selectedFields.clear();
  
  const listDiv = document.getElementById('pbi-fields-list');
  listDiv.innerHTML = fields.map(field => `
    <div class="pbi-field-card" data-match-id="${field.matchId}">
      <input type="checkbox" class="pbi-field-checkbox" />
      <div class="pbi-field-info">
        <div class="pbi-field-name">${field.displayName || field.fieldName}</div>
        <div class="pbi-field-source">${field.datasetName || ''} / ${field.tableName || ''}</div>
        <div class="pbi-field-reason">${field.recommendReason || ''}</div>
      </div>
      <div class="pbi-field-score ${field.recommendLevel}">${Math.round((field.matchScore?.value || 0) * 100)}%</div>
    </div>
  `).join('');
  
  listDiv.querySelectorAll('.pbi-field-card').forEach(card => {
    card.addEventListener('click', (e) => {
      if (e.target.type !== 'checkbox') {
        const checkbox = card.querySelector('.pbi-field-checkbox');
        checkbox.checked = !checkbox.checked;
      }
      toggleFieldSelection(card);
    });
  });
}

function toggleFieldSelection(card) {
  const matchId = card.dataset.matchId;
  const checkbox = card.querySelector('.pbi-field-checkbox');
  
  if (checkbox.checked) {
    selectedFields.add(matchId);
    card.classList.add('selected');
  } else {
    selectedFields.delete(matchId);
    card.classList.remove('selected');
  }
  
  console.log('[Content] Selected fields:', selectedFields.size);
  updateResultsTab();
}

function updateResultsTab() {
  const noResults = document.getElementById('pbi-no-results');
  const resultsContent = document.getElementById('pbi-results-content');
  const selectedCount = document.getElementById('pbi-selected-count');
  const selectedList = document.getElementById('pbi-selected-list');
  
  if (selectedFields.size === 0) {
    noResults.classList.remove('hidden');
    resultsContent.classList.add('hidden');
    return;
  }
  
  noResults.classList.add('hidden');
  resultsContent.classList.remove('hidden');
  selectedCount.textContent = selectedFields.size;
  
  const selectedFieldsData = (searchResult?.fields || [])
    .filter(f => selectedFields.has(f.matchId));
  
  selectedList.innerHTML = selectedFieldsData
    .map(f => `<div class="pbi-selected-field">${f.displayName || f.fieldName}</div>`)
    .join('');
}

// ============================================
// Export Functions
// ============================================
async function handleExport(format) {
  console.log('[Content] Exporting as:', format);
  
  if (selectedFields.size === 0) {
    showStatus('请先选择要导出的字段', 'warning');
    return;
  }
  
  showStatus(`正在生成 ${format.toUpperCase()} 文件...`, 'info');
  
  setTimeout(() => {
    showStatus(`✅ ${format.toUpperCase()} 文件已准备好`, 'success');
  }, 1000);
}

// ============================================
// Status Bar
// ============================================
function showStatus(message, type = 'info') {
  console.log('[Content] Status:', type, message);
  
  const statusBar = document.getElementById('pbi-status-bar');
  statusBar.textContent = message;
  statusBar.className = `pbi-status-bar ${type}`;
  
  if (type === 'success' || type === 'info') {
    setTimeout(() => {
      statusBar.className = 'pbi-status-bar';
      statusBar.textContent = '';
    }, 3000);
  }
}

// ============================================
// Message Listener
// ============================================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('[Content] Received message:', request.type);

  switch (request.type) {
    case 'EXTRACT_USER_INFO':
      const info = extractUserInfo();
      if (info) {
        chrome.runtime.sendMessage({ type: 'SET_USER_INFO', data: info }).catch(() => {});
      }
      sendResponse({ userInfo: info });
      break;

    case 'TOGGLE_MODAL':
      toggleModal(request.show);
      sendResponse({ success: true });
      break;

    case 'GET_LOGIN_STATUS':
      const token = extractAccessToken();
      const user = extractUserInfo();
      sendResponse({ 
        isLoggedIn: !!(token || user),
        userInfo: user,
        hasToken: !!token,
      });
      break;

    default:
      sendResponse({ error: 'Unknown message type' });
  }

  return true;
});

// ============================================
// Page Change Observer
// ============================================
function observePageChanges() {
  console.log('[Content] Setting up page change observer...');
  
  // 监听 URL 变化
  let lastUrl = location.href;
  new MutationObserver(() => {
    const url = location.href;
    if (url !== lastUrl) {
      lastUrl = url;
      console.log('[Content] URL changed:', url);
      
      // 重新提取 workspace ID
      const groupMatch = url.match(/groups\/([a-f0-9-]+)/i);
      if (groupMatch && groupMatch[1] !== currentWorkspaceId) {
        currentWorkspaceId = groupMatch[1];
        console.log('[Content] Workspace changed to:', currentWorkspaceId);
      }
      
      // 重新提取用户信息
      setTimeout(() => {
        const info = extractUserInfo();
        if (info) {
          chrome.runtime.sendMessage({ type: 'SET_USER_INFO', data: info }).catch(() => {});
        }
      }, 1000);
    }
  }).observe(document, { subtree: true, childList: true });
}

// ============================================
// Initialization
// ============================================
function init() {
  console.log('[Content] Initializing...');
  
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', initUI);
  } else {
    setTimeout(initUI, 500);
  }
}

function initUI() {
  console.log('[Content] Initializing UI...');
  
  createFloatingIcon();
  createModal();
  observePageChanges();
  
  // 初始提取用户信息
  setTimeout(() => {
    const info = extractUserInfo();
    if (info) {
      userInfo = info;
      chrome.runtime.sendMessage({ type: 'SET_USER_INFO', data: info }).catch(() => {});
    }
    
    accessToken = extractAccessToken();
    console.log('[Content] Initial token status:', !!accessToken);
  }, 1000);
  
  console.log('[Content] UI initialized');
}

init();
