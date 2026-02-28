import { GestureEngine } from '../lib/gesture-engine.js';

let engine = null;
let running = false;
const COOLDOWN_MS = 1200;
let lastPinchTime = 0;

function reportStatus(status, error = null) {
  const msg = { type: 'ENGINE_STATUS', status };
  if (error) msg.error = error;
  chrome.runtime.sendMessage(msg).catch(() => {});
}

async function startEngine() {
  if (running) return;
  try {
    engine = new GestureEngine({
      wasmPath: chrome.runtime.getURL('wasm'),
      delegate: 'GPU',
      numHands: 1,
    });

    engine.on('PINCH', (event) => {
      const now = Date.now();
      if (now - lastPinchTime < COOLDOWN_MS) return;
      lastPinchTime = now;
      chrome.runtime.sendMessage({
        type: 'GESTURE_DETECTED',
        gesture: 'PINCH',
        confidence: event.confidence,
      }).catch(() => {});
    });

    await engine.start();
    running = true;
    reportStatus('running');
  } catch (err) {
    console.error('PinchScrollReels: Engine start failed:', err);
    running = false;
    reportStatus('error', err.message);
  }
}

function stopEngine() {
  if (!running || !engine) return;
  try {
    engine.stop();
  } catch (err) {
    console.error('PinchScrollReels: Engine stop error:', err);
  }
  engine = null;
  running = false;
  reportStatus('stopped');
}

chrome.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  if (msg.type === 'START_ENGINE') {
    startEngine().then(() => sendResponse({ ok: true })).catch((e) => sendResponse({ ok: false, error: e.message }));
    return true;
  }
  if (msg.type === 'STOP_ENGINE') {
    stopEngine();
    sendResponse({ ok: true });
    return false;
  }
  if (msg.type === 'GET_STATUS') {
    sendResponse({ status: running ? 'running' : 'stopped' });
    return false;
  }
});
