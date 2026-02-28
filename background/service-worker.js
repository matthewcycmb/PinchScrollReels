const CAMERA_PERMISSION_URL = 'permissions/camera.html';

let trackerTabId = null;

// --- Tracker Tab Management ---

async function findAndShowTracker() {
  // If tracker is already showing in a valid tab, do nothing
  if (trackerTabId != null) {
    try {
      await chrome.tabs.get(trackerTabId);
      return;
    } catch (_) {
      trackerTabId = null;
    }
  }

  // Find a YouTube/Instagram tab to host the tracker iframe
  const tabs = await chrome.tabs.query({ url: ['https://www.youtube.com/*', 'https://www.instagram.com/*'] });
  if (tabs.length > 0) {
    trackerTabId = tabs[0].id;
    try {
      await chrome.tabs.sendMessage(trackerTabId, { type: 'SHOW_TRACKER' });
    } catch (_) {
      trackerTabId = null;
    }
  }
}

async function hideTracker() {
  if (trackerTabId != null) {
    try {
      await chrome.tabs.sendMessage(trackerTabId, { type: 'HIDE_TRACKER' });
    } catch (_) {}
    trackerTabId = null;
  }
}

async function startTracking() {
  await chrome.storage.local.set({ enabled: true });
  await findAndShowTracker();
}

async function stopTracking() {
  await hideTracker();
  await chrome.storage.local.set({ enabled: false, engineStatus: 'stopped' });
  notifyContentScripts('stopped');
}

function notifyContentScripts(status) {
  chrome.tabs.query({ url: ['https://www.youtube.com/*', 'https://www.instagram.com/*'] }, (tabs) => {
    for (const tab of tabs) {
      chrome.tabs.sendMessage(tab.id, { type: 'TRACKING_STATUS', status }).catch(() => {});
    }
  });
}

async function requestCameraAndStart() {
  await chrome.storage.local.set({ enabled: true, engineStatus: 'requesting_camera' });
  chrome.tabs.create({ url: chrome.runtime.getURL(CAMERA_PERMISSION_URL) });
}

// --- Message Handler ---

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  if (msg.type === 'TOGGLE') {
    if (msg.enabled) {
      requestCameraAndStart()
        .then(() => sendResponse({ ok: true }))
        .catch((e) => sendResponse({ ok: false, error: e.message }));
    } else {
      stopTracking()
        .then(() => sendResponse({ ok: true }))
        .catch((e) => sendResponse({ ok: false, error: e.message }));
    }
    return true;
  }

  if (msg.type === 'CAMERA_GRANTED') {
    if (sender.tab) chrome.tabs.remove(sender.tab.id).catch(() => {});
    startTracking();
    return false;
  }

  if (msg.type === 'CAMERA_DENIED') {
    if (sender.tab) chrome.tabs.remove(sender.tab.id).catch(() => {});
    chrome.storage.local.set({ enabled: false, engineStatus: 'error', engineError: msg.error || 'Camera denied' });
    return false;
  }

  if (msg.type === 'GESTURE_DETECTED') {
    // Relay to all YouTube/Instagram content scripts
    chrome.tabs.query({ url: ['https://www.youtube.com/*', 'https://www.instagram.com/*'] }, (tabs) => {
      for (const tab of tabs) {
        chrome.tabs.sendMessage(tab.id, {
          type: 'GESTURE_DETECTED',
          gesture: msg.gesture,
        }).catch(() => {});
      }
    });
    return false;
  }

  if (msg.type === 'ENGINE_STATUS') {
    chrome.storage.local.set({ engineStatus: msg.status, engineError: msg.error || null });
    notifyContentScripts(msg.status);
    return false;
  }

  if (msg.type === 'GET_STATE') {
    chrome.storage.local.get(['enabled', 'engineStatus', 'engineError'], (data) => {
      // If tracking is enabled but no tracker tab exists, tell this content script to show it
      if (data.enabled && trackerTabId == null && sender.tab) {
        data.showTracker = true;
        trackerTabId = sender.tab.id;
      }
      sendResponse(data);
    });
    return true;
  }
});

// --- Tab lifecycle ---

chrome.tabs.onRemoved.addListener((tabId) => {
  if (tabId === trackerTabId) {
    trackerTabId = null;
    chrome.storage.local.set({ enabled: false, engineStatus: 'stopped' });
    notifyContentScripts('stopped');
  }
});

// If the tracker tab navigates away from YouTube/Instagram, migrate tracker
chrome.tabs.onUpdated.addListener(async (tabId, changeInfo) => {
  if (tabId === trackerTabId && changeInfo.url) {
    const url = changeInfo.url;
    if (!url.startsWith('https://www.youtube.com/') && !url.startsWith('https://www.instagram.com/')) {
      trackerTabId = null;
      const data = await chrome.storage.local.get(['enabled']);
      if (data.enabled) {
        findAndShowTracker();
      }
    }
  }
});

// Restore on browser restart
chrome.runtime.onStartup.addListener(async () => {
  const data = await chrome.storage.local.get(['enabled']);
  if (data.enabled) await startTracking();
});
