import { GestureEngine } from '../lib/gesture-engine.js';

const statusEl = document.getElementById('status');
const flashEl = document.getElementById('flash');
const logEl = document.getElementById('log');
const videoEl = document.getElementById('video');

// Enable debug log with ?debug in URL
if (location.search.includes('debug')) {
  document.body.classList.add('debug');
}

function log(msg) {
  const ts = new Date().toLocaleTimeString();
  console.log(`[Tracker] ${msg}`);
  logEl.textContent += `${ts} ${msg}\n`;
  logEl.scrollTop = logEl.scrollHeight;
}

function reportStatus(status, error = null) {
  const msg = { type: 'ENGINE_STATUS', status };
  if (error) msg.error = error;
  chrome.runtime.sendMessage(msg).catch(() => {});
}

let engine = null;
let running = false;
const COOLDOWN_MS = 1200;
let lastPinchTime = 0;
let frameCount = 0;
let gestureCount = 0;

async function startEngine() {
  if (running) return;
  try {
    log('Creating GestureEngine...');
    engine = new GestureEngine({
      wasmPath: chrome.runtime.getURL('wasm'),
      delegate: 'GPU',
      numHands: 1,
    });

    engine.on('PINCH', (event) => {
      const now = Date.now();
      if (now - lastPinchTime < COOLDOWN_MS) return;
      lastPinchTime = now;
      gestureCount++;
      log(`PINCH detected! confidence=${event.confidence.toFixed(2)} total=${gestureCount}`);
      statusEl.textContent = `Pinch #${gestureCount} (conf: ${event.confidence.toFixed(2)})`;
      flashEl.classList.add('on');
      setTimeout(() => flashEl.classList.remove('on'), 300);
      chrome.runtime.sendMessage({
        type: 'GESTURE_DETECTED',
        gesture: 'PINCH',
        confidence: event.confidence,
      }).catch(() => {});
    });

    engine.on('frame', () => {
      frameCount++;
      if (frameCount % 30 === 0) {
        log(`Processing frames... (${frameCount} total)`);
      }
    });

    log('Calling engine.start()...');
    statusEl.textContent = 'Starting engine...';
    await engine.start();

    // Show the webcam feed from the engine's video element
    const engineVideo = engine.getVideoElement();
    if (engineVideo && engineVideo.srcObject) {
      videoEl.srcObject = engineVideo.srcObject;
      log('Webcam stream attached to preview');
    } else {
      log('WARNING: No video stream from engine');
    }

    running = true;
    statusEl.textContent = 'Tracking active — pinch to scroll';
    log('Engine started successfully!');
    reportStatus('running');
  } catch (err) {
    log(`ERROR: Engine start failed: ${err.message}`);
    console.error('PinchScrollReels: Engine start failed:', err);
    statusEl.textContent = 'Error: ' + err.message;
    running = false;
    reportStatus('error', err.message);
  }
}

function stopEngine() {
  if (!running || !engine) return;
  try {
    engine.stop();
  } catch (err) {
    log(`Stop error: ${err.message}`);
  }
  videoEl.srcObject = null;
  engine = null;
  running = false;
  statusEl.textContent = 'Stopped';
  log('Engine stopped');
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

// Auto-start when opened
log('Tracker window loaded, auto-starting...');
startEngine();
