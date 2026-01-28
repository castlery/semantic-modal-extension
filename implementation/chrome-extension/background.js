/**
 * Background Service Worker
 * 处理用户状态和消息传递
 */

console.log('[Background] Service worker started');

// 存储用户信息
let userInfo = null;

// 监听消息
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  console.log('[Background] Received message:', request.type);

  switch (request.type) {
    case 'GET_USER_INFO':
      console.log('[Background] Returning user info:', userInfo);
      sendResponse({ userInfo });
      break;

    case 'SET_USER_INFO':
      userInfo = request.data;
      console.log('[Background] User info updated:', userInfo);
      sendResponse({ success: true });
      break;

    default:
      sendResponse({ error: 'Unknown message type' });
  }

  return true;
});

// 监听 tab 更新
chrome.tabs.onUpdated.addListener((tabId, changeInfo, tab) => {
  if (changeInfo.status === 'complete' && tab.url?.includes('app.powerbi.com')) {
    console.log('[Background] Power BI tab loaded:', tabId);
  }
});

console.log('[Background] Service worker initialized');
