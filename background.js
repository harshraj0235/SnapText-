// SnapText Pro — Background Service Worker
// Handles screenshot capture, context menus, message routing, and keyboard shortcuts

// Configure Side Panel behavior natively (MV3)
chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch((err) => {
  console.log('SidePanel API Configuration:', err);
});

// ═══════════════════════════════════════════
// CONTEXT MENU SETUP
// ═══════════════════════════════════════════
chrome.runtime.onInstalled.addListener((details) => {
  // Create context menus
  chrome.contextMenus.create({
    id: 'snaptext-extract',
    title: '📸 Extract Text from This Page',
    contexts: ['page']
  });

  chrome.contextMenus.create({
    id: 'snaptext-extract-image',
    title: '📝 Extract Text from Image',
    contexts: ['image']
  });

  chrome.contextMenus.create({
    id: 'snaptext-area-select',
    title: '✂️ Select Area to Extract Text',
    contexts: ['page']
  });

  // Show onboarding on first install
  if (details.reason === 'install') {
    chrome.tabs.create({ url: chrome.runtime.getURL('onboarding.html') });
    // Initialize default settings
    chrome.storage.local.set({
      settings: {
        defaultLanguage: 'eng',
        theme: 'dark',
        autoClipboard: true,
        showConfidence: true,
        historyLimit: 50,
        aiCleanup: true
      },
      history: [],
      stats: {
        totalScans: 0,
        totalCharacters: 0,
        installDate: Date.now()
      }
    });
  }
});

// ═══════════════════════════════════════════
// CONTEXT MENU HANDLER
// ═══════════════════════════════════════════
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'snaptext-extract') {
    await captureAndProcess(tab);
  } else if (info.menuItemId === 'snaptext-extract-image') {
    // Send image URL to popup for OCR
    chrome.storage.local.set({ pendingImageUrl: info.srcUrl });
    chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
  } else if (info.menuItemId === 'snaptext-area-select') {
    await startAreaSelection(tab);
  }
});

// ═══════════════════════════════════════════
// KEYBOARD SHORTCUTS
// ═══════════════════════════════════════════
chrome.commands.onCommand.addListener(async (command) => {
  const [tab] = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
  if (!tab) return;

  if (command === 'capture-full-tab') {
    await captureAndProcess(tab);
  } else if (command === 'capture-area') {
    await startAreaSelection(tab);
  }
});

// ═══════════════════════════════════════════
// SCREENSHOT CAPTURE
// ═══════════════════════════════════════════
async function captureAndProcess(tab) {
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'png',
      quality: 100
    });

    // Store the screenshot for the popup/offscreen to process
    await chrome.storage.local.set({
      pendingScreenshot: dataUrl,
      captureTimestamp: Date.now(),
      captureSource: 'full-tab',
      captureTabTitle: tab.title || 'Unknown',
      captureTabUrl: tab.url || ''
    });

    // Notify popup if open
    chrome.runtime.sendMessage({
      type: 'SCREENSHOT_CAPTURED',
      dataUrl: dataUrl,
      source: 'full-tab'
    }).catch(() => {
      // Panel not open, open it
      chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
    });

    // Update badge
    updateBadge('📸');

  } catch (error) {
    console.error('Screenshot capture failed:', error);
    chrome.runtime.sendMessage({
      type: 'CAPTURE_ERROR',
      error: error.message
    }).catch(() => {});
  }
}

// ═══════════════════════════════════════════
// AREA SELECTION
// ═══════════════════════════════════════════
async function startAreaSelection(tab) {
  try {
    await chrome.tabs.sendMessage(tab.id, { type: 'START_AREA_SELECT' });
  } catch (error) {
    console.error('Could not start area selection:', error);
  }
}

// ═══════════════════════════════════════════
// MESSAGE HANDLER
// ═══════════════════════════════════════════
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'AREA_SELECTED') {
    // Area was selected, capture the visible tab then crop
    handleAreaCapture(sender.tab, message.rect);
    sendResponse({ status: 'ok' });
  }

  else if (message.type === 'CAPTURE_FULL_TAB') {
    handleFullTabCapture(message.tabId || sender.tab?.id);
    sendResponse({ status: 'ok' });
  }

  else if (message.type === 'GET_PENDING_SCREENSHOT') {
    chrome.storage.local.get(['pendingScreenshot', 'pendingImageUrl', 'captureSource', 'captureTabTitle'], (data) => {
      sendResponse(data);
      // Clear pending data
      chrome.storage.local.remove(['pendingScreenshot', 'pendingImageUrl']);
    });
    return true; // async
  }

  else if (message.type === 'SAVE_TO_HISTORY') {
    saveToHistory(message.entry);
    sendResponse({ status: 'ok' });
  }

  else if (message.type === 'UPDATE_STATS') {
    updateStats(message.characters);
    sendResponse({ status: 'ok' });
  }

  else if (message.type === 'UPDATE_BADGE') {
    updateBadge(message.text);
    sendResponse({ status: 'ok' });
  }

  return false;
});

// ═══════════════════════════════════════════
// AREA CAPTURE HANDLER
// ═══════════════════════════════════════════
async function handleAreaCapture(tab, rect) {
  try {
    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'png',
      quality: 100
    });

    await chrome.storage.local.set({
      pendingScreenshot: dataUrl,
      pendingCropRect: rect,
      captureTimestamp: Date.now(),
      captureSource: 'area-select',
      captureTabTitle: tab.title || 'Unknown',
      captureTabUrl: tab.url || ''
    });

    chrome.runtime.sendMessage({
      type: 'SCREENSHOT_CAPTURED',
      dataUrl: dataUrl,
      cropRect: rect,
      source: 'area-select'
    }).catch(() => {
      chrome.sidePanel.open({ windowId: tab.windowId }).catch(() => {});
    });

    updateBadge('✂️');
  } catch (error) {
    console.error('Area capture failed:', error);
    chrome.runtime.sendMessage({
      type: 'CAPTURE_ERROR',
      error: error.message
    }).catch(() => {});
  }
}

// ═══════════════════════════════════════════
// FULL TAB CAPTURE FROM POPUP
// ═══════════════════════════════════════════
async function handleFullTabCapture(tabId) {
  try {
    const tab = tabId
      ? await chrome.tabs.get(tabId)
      : (await chrome.tabs.query({ active: true, lastFocusedWindow: true }))[0];

    if (!tab) return;

    const dataUrl = await chrome.tabs.captureVisibleTab(tab.windowId, {
      format: 'png',
      quality: 100
    });

    chrome.runtime.sendMessage({
      type: 'SCREENSHOT_CAPTURED',
      dataUrl: dataUrl,
      source: 'full-tab'
    }).catch(() => {});

  } catch (error) {
    console.error('Full tab capture failed:', error);
    chrome.runtime.sendMessage({
      type: 'CAPTURE_ERROR',
      error: error.message
    }).catch(() => {});
  }
}

// ═══════════════════════════════════════════
// HISTORY MANAGEMENT
// ═══════════════════════════════════════════
async function saveToHistory(entry) {
  const data = await chrome.storage.local.get(['history', 'settings']);
  const history = data.history || [];
  const limit = data.settings?.historyLimit || 50;

  history.unshift({
    ...entry,
    id: Date.now().toString(36) + Math.random().toString(36).substr(2, 5),
    timestamp: Date.now()
  });

  // Trim to limit
  if (history.length > limit) {
    history.length = limit;
  }

  await chrome.storage.local.set({ history });
}

// ═══════════════════════════════════════════
// STATS TRACKING
// ═══════════════════════════════════════════
async function updateStats(characters) {
  const data = await chrome.storage.local.get('stats');
  const stats = data.stats || { totalScans: 0, totalCharacters: 0 };
  stats.totalScans++;
  stats.totalCharacters += characters || 0;
  await chrome.storage.local.set({ stats });
}

// ═══════════════════════════════════════════
// BADGE MANAGEMENT
// ═══════════════════════════════════════════
function updateBadge(text) {
  chrome.action.setBadgeText({ text: text || '' });
  chrome.action.setBadgeBackgroundColor({ color: '#6C5CE7' });

  // Clear badge after 2 seconds
  setTimeout(() => {
    chrome.action.setBadgeText({ text: '' });
  }, 2000);
}
