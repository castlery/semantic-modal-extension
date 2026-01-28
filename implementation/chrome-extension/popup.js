/**
 * Power BI Data Analyzer - Popup Script
 * 显示状态和说明，主要交互在 content script 的 Modal 中
 */

console.log('[Popup] Script loaded');

// ============================================
// DOM Elements
// ============================================
const elements = {};

// ============================================
// State
// ============================================
let currentTab = null;
let isPowerBIPage = false;
let isLoggedIn = false;

// ============================================
// Initialization
// ============================================
document.addEventListener('DOMContentLoaded', async () => {
  console.log('[Popup] DOMContentLoaded');
  
  initElements();
  await checkCurrentTab();
  await checkServiceStatus();
  await checkUserStatus();
  
  bindEvents();
  
  console.log('[Popup] Initialization complete');
});

function initElements() {
  console.log('[Popup] Initializing elements...');
  
  elements.userName = document.getElementById('userName');
  elements.userEmail = document.getElementById('userEmail');
  elements.userAvatar = document.getElementById('userAvatar');
  elements.statusDot = document.getElementById('statusDot');
  elements.loginBtn = document.getElementById('loginBtn');
  elements.serviceDot = document.getElementById('serviceDot');
  elements.serviceText = document.getElementById('serviceText');
  elements.modelStatus = document.getElementById('modelStatus');
  elements.openAnalyzerBtn = document.getElementById('openAnalyzerBtn');
  elements.actionHint = document.getElementById('actionHint');
}

function bindEvents() {
  console.log('[Popup] Binding events...');
  
  elements.openAnalyzerBtn.addEventListener('click', openAnalyzer);
}

// ============================================
// Check Current Tab
// ============================================
async function checkCurrentTab() {
  console.log('[Popup] Checking current tab...');
  
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    currentTab = tab;
    
    console.log('[Popup] Current tab URL:', tab?.url);
    
    isPowerBIPage = tab?.url?.includes('app.powerbi.com') || false;
    
    if (isPowerBIPage) {
      elements.openAnalyzerBtn.disabled = false;
      elements.actionHint.textContent = '点击打开数据分析器';
      console.log('[Popup] On Power BI page');
    } else {
      elements.openAnalyzerBtn.disabled = true;
      elements.actionHint.textContent = '请先打开 Power BI 页面';
      console.log('[Popup] Not on Power BI page');
    }
  } catch (error) {
    console.error('[Popup] Error checking tab:', error);
  }
}

// ============================================
// Check Service Status
// ============================================
async function checkServiceStatus() {
  console.log('[Popup] Checking service status...');
  
  try {
    const response = await fetch('http://localhost:3003/api/v1/health', {
      method: 'GET',
      headers: { 'Accept': 'application/json' },
    });
    
    if (response.ok) {
      const data = await response.json();
      console.log('[Popup] Service health:', data);
      
      elements.serviceDot.classList.remove('offline');
      elements.serviceDot.classList.add('online');
      elements.serviceText.textContent = '已连接';
      elements.modelStatus.textContent = data.currentModel || 'Qwen';
    } else {
      throw new Error('Service not healthy');
    }
  } catch (error) {
    console.error('[Popup] Service check error:', error);
    
    elements.serviceDot.classList.remove('online');
    elements.serviceDot.classList.add('offline');
    elements.serviceText.textContent = '未连接';
  }
}

// ============================================
// Check User Status
// ============================================
async function checkUserStatus() {
  console.log('[Popup] Checking user status...');
  
  try {
    // 首先从 background 获取缓存的用户信息
    const bgResponse = await chrome.runtime.sendMessage({ type: 'GET_USER_INFO' });
    console.log('[Popup] User info from background:', bgResponse);
    
    if (bgResponse?.userInfo) {
      updateUserDisplay(bgResponse.userInfo);
      isLoggedIn = true;
    }
    
    // 如果在 Power BI 页面，尝试从页面获取最新信息
    if (isPowerBIPage && currentTab?.id) {
      console.log('[Popup] Trying to get login status from content script...');
      
      try {
        const contentResponse = await chrome.tabs.sendMessage(currentTab.id, { 
          type: 'GET_LOGIN_STATUS' 
        });
        console.log('[Popup] Login status from content:', contentResponse);
        
        if (contentResponse?.isLoggedIn) {
          isLoggedIn = true;
          if (contentResponse.userInfo) {
            updateUserDisplay(contentResponse.userInfo);
          }
        }
      } catch (e) {
        console.log('[Popup] Could not communicate with content script, may need to inject');
      }
    }
  } catch (error) {
    console.error('[Popup] Error checking user status:', error);
  }
  
  // 更新登录按钮显示
  updateLoginButton();
}

function updateUserDisplay(info) {
  console.log('[Popup] Updating user display:', info);
  
  if (info?.displayName) {
    elements.userName.textContent = info.displayName;
    isLoggedIn = true;
  }
  
  if (info?.email) {
    elements.userEmail.textContent = info.email;
  }
  
  if (info?.avatarUrl) {
    elements.userAvatar.innerHTML = `<img src="${info.avatarUrl}" alt="Avatar" />`;
  }
  
  // 更新状态点
  elements.statusDot.classList.remove('offline');
  elements.statusDot.classList.add('online');
  
  updateLoginButton();
}

function updateLoginButton() {
  if (isLoggedIn) {
    elements.loginBtn.classList.add('hidden');
  } else {
    elements.loginBtn.classList.remove('hidden');
  }
}

// ============================================
// Open Analyzer
// ============================================
async function openAnalyzer() {
  console.log('[Popup] Opening analyzer...');
  
  if (!currentTab?.id || !isPowerBIPage) {
    console.log('[Popup] Cannot open analyzer - not on Power BI page');
    return;
  }
  
  try {
    // 发送消息给 content script 打开 Modal
    await chrome.tabs.sendMessage(currentTab.id, { 
      type: 'TOGGLE_MODAL', 
      show: true 
    });
    
    console.log('[Popup] Modal toggle message sent');
    window.close();
  } catch (error) {
    console.error('[Popup] Error opening analyzer:', error);
    
    // 如果 content script 未加载，尝试注入
    try {
      console.log('[Popup] Trying to inject content script...');
      
      await chrome.scripting.executeScript({
        target: { tabId: currentTab.id },
        files: ['content.js']
      });
      
      await chrome.scripting.insertCSS({
        target: { tabId: currentTab.id },
        files: ['content-styles.css']
      });
      
      // 等待脚本加载后再打开
      setTimeout(async () => {
        try {
          await chrome.tabs.sendMessage(currentTab.id, { 
            type: 'TOGGLE_MODAL', 
            show: true 
          });
          window.close();
        } catch (e) {
          elements.actionHint.textContent = '请刷新页面后重试';
        }
      }, 1000);
    } catch (injectError) {
      console.error('[Popup] Error injecting script:', injectError);
      elements.actionHint.textContent = '无法加载分析器，请刷新页面重试';
    }
  }
}

// ============================================
// Message Listener
// ============================================
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('[Popup] Received message:', request.type);
  
  if (request.type === 'USER_INFO_UPDATED' && request.data) {
    updateUserDisplay(request.data);
  }
  
  sendResponse({ received: true });
  return true;
});

console.log('[Popup] Script initialization complete');
