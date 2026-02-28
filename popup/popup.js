const toggle = document.getElementById('toggle');
const toggleLabel = document.getElementById('toggle-label');
const statusDot = document.getElementById('status-dot');
const statusText = document.getElementById('status-text');

function updateUI(enabled, engineStatus, engineError) {
  toggle.checked = !!enabled;
  toggleLabel.textContent = enabled ? 'On' : 'Off';

  statusDot.className = 'status-dot';
  if (!enabled) {
    statusDot.classList.add('off');
    statusText.textContent = 'Camera off';
  } else if (engineStatus === 'running') {
    statusDot.classList.add('active');
    statusText.textContent = 'Camera active';
  } else if (engineStatus === 'error') {
    statusDot.classList.add('error');
    statusText.textContent = 'Error: ' + (engineError || 'Unknown');
  } else {
    statusDot.classList.add('off');
    statusText.textContent = 'Starting...';
  }
}

// Load initial state
chrome.storage.local.get(['enabled', 'engineStatus', 'engineError'], (data) => {
  updateUI(data.enabled, data.engineStatus, data.engineError);
});

// Toggle handler — camera permission is requested in a separate tab by the service worker
toggle.addEventListener('change', () => {
  const enabled = toggle.checked;
  toggleLabel.textContent = enabled ? 'On' : 'Off';
  if (enabled) {
    statusDot.className = 'status-dot off';
    statusText.textContent = 'Starting...';
  }
  chrome.runtime.sendMessage({ type: 'TOGGLE', enabled });
});

// Live status updates
chrome.storage.onChanged.addListener(() => {
  chrome.storage.local.get(['enabled', 'engineStatus', 'engineError'], (data) => {
    updateUI(data.enabled, data.engineStatus, data.engineError);
  });
});
