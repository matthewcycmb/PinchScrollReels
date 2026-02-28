(() => {
  const SCROLL_COOLDOWN_MS = 1500;
  let lastScrollTime = 0;
  let indicator = null;
  let tracking = false;
  let trackerWrapper = null;

  // --- Page Detection ---

  function isYouTubeShorts() {
    return location.hostname === 'www.youtube.com' && location.pathname.startsWith('/shorts');
  }

  function isInstagramReels() {
    return location.hostname === 'www.instagram.com' && location.pathname.startsWith('/reels');
  }

  function isRelevantPage() {
    return isYouTubeShorts() || isInstagramReels();
  }

  // --- Scroll Helpers ---

  function findScrollContainer(startEl) {
    let el = startEl;
    while (el && el !== document.documentElement) {
      const style = getComputedStyle(el);
      if (
        (style.overflowY === 'auto' || style.overflowY === 'scroll' || style.overflowY === 'hidden') &&
        el.scrollHeight > el.clientHeight + 10
      ) {
        return el;
      }
      el = el.parentElement;
    }
    return document.scrollingElement || document.documentElement;
  }

  // --- YouTube Shorts Scroll (multi-strategy) ---

  function scrollYouTubeShorts() {
    // Strategy 1: Find reel elements, locate current one, scrollIntoView the next
    const reels = document.querySelectorAll('ytd-reel-video-renderer');
    if (reels.length > 1) {
      let currentIdx = -1;
      for (let i = 0; i < reels.length; i++) {
        const rect = reels[i].getBoundingClientRect();
        if (rect.top >= -100 && rect.top < window.innerHeight / 2) {
          currentIdx = i;
          break;
        }
      }
      if (currentIdx >= 0 && currentIdx < reels.length - 1) {
        reels[currentIdx + 1].scrollIntoView({ behavior: 'smooth' });
        console.log('[PinchScrollReels] Scrolled via scrollIntoView (reel', currentIdx + 1, ')');
        return true;
      }
    }

    // Strategy 2: Find the snap-scroll container and scrollBy one page
    if (reels.length > 0) {
      const container = findScrollContainer(reels[0]);
      container.scrollBy({ top: container.clientHeight, behavior: 'smooth' });
      console.log('[PinchScrollReels] Scrolled via container scrollBy');
      return true;
    }

    // Strategy 3: Click native navigation button
    const navBtn = document.querySelector('#navigation-button-down button');
    if (navBtn) {
      navBtn.click();
      console.log('[PinchScrollReels] Scrolled via nav button click');
      return true;
    }

    // Strategy 4: Last resort — scroll the page itself
    window.scrollBy({ top: window.innerHeight, behavior: 'smooth' });
    console.log('[PinchScrollReels] Scrolled via window.scrollBy fallback');
    return true;
  }

  // --- Instagram Reels Scroll (multi-strategy) ---

  function scrollInstagramReels() {
    const main = document.querySelector('main');

    // Strategy 1: Find video elements, locate current, scrollIntoView the next
    if (main) {
      const videos = main.querySelectorAll('video');
      if (videos.length > 1) {
        let currentIdx = -1;
        for (let i = 0; i < videos.length; i++) {
          const rect = videos[i].getBoundingClientRect();
          if (rect.top >= -100 && rect.top < window.innerHeight / 2) {
            currentIdx = i;
            break;
          }
        }
        if (currentIdx >= 0 && currentIdx < videos.length - 1) {
          videos[currentIdx + 1].scrollIntoView({ behavior: 'smooth', block: 'center' });
          console.log('[PinchScrollReels] IG: Scrolled via scrollIntoView');
          return true;
        }
      }
    }

    // Strategy 2: Find scrollable container and scrollBy
    const video = document.querySelector('main video');
    if (video) {
      const container = findScrollContainer(video);
      container.scrollBy({ top: window.innerHeight, behavior: 'smooth' });
      console.log('[PinchScrollReels] IG: Scrolled via container scrollBy');
      return true;
    }

    // Strategy 3: Scroll the page
    window.scrollBy({ top: window.innerHeight, behavior: 'smooth' });
    console.log('[PinchScrollReels] IG: Scrolled via window.scrollBy fallback');
    return true;
  }

  // --- Scroll Handler ---

  function handleGesture(gesture) {
    if (gesture !== 'PINCH') return;
    if (!isRelevantPage()) {
      console.log('[PinchScrollReels] Pinch ignored — not on shorts/reels page:', location.pathname);
      return;
    }

    const now = Date.now();
    if (now - lastScrollTime < SCROLL_COOLDOWN_MS) return;
    lastScrollTime = now;

    console.log('[PinchScrollReels] Pinch detected — scrolling...');

    if (isYouTubeShorts()) {
      scrollYouTubeShorts();
    } else if (isInstagramReels()) {
      scrollInstagramReels();
    }

    flashIndicator();
  }

  // --- Tracker Iframe Overlay ---

  function createTrackerIframe() {
    if (trackerWrapper) return;

    trackerWrapper = document.createElement('div');
    trackerWrapper.id = 'pinchscroll-tracker-wrapper';

    const dragBar = document.createElement('div');
    dragBar.id = 'pinchscroll-tracker-bar';
    dragBar.innerHTML = '<span>\u270b PinchScroll</span><button id="pinchscroll-tracker-close">\u2715</button>';

    const iframe = document.createElement('iframe');
    iframe.id = 'pinchscroll-tracker';
    iframe.src = chrome.runtime.getURL('tracker/tracker.html');
    iframe.allow = 'camera';

    trackerWrapper.appendChild(dragBar);
    trackerWrapper.appendChild(iframe);
    document.body.appendChild(trackerWrapper);

    // Close button
    dragBar.querySelector('#pinchscroll-tracker-close').addEventListener('click', () => {
      removeTrackerIframe();
      chrome.runtime.sendMessage({ type: 'TOGGLE', enabled: false });
    });

    // Draggable via the bar
    let dragging = false;
    let offsetX = 0, offsetY = 0;

    dragBar.addEventListener('mousedown', (e) => {
      if (e.target.id === 'pinchscroll-tracker-close') return;
      dragging = true;
      const rect = trackerWrapper.getBoundingClientRect();
      offsetX = e.clientX - rect.left;
      offsetY = e.clientY - rect.top;
      e.preventDefault();
    });

    document.addEventListener('mousemove', (e) => {
      if (!dragging) return;
      trackerWrapper.style.right = 'auto';
      trackerWrapper.style.bottom = 'auto';
      trackerWrapper.style.left = (e.clientX - offsetX) + 'px';
      trackerWrapper.style.top = (e.clientY - offsetY) + 'px';
    });

    document.addEventListener('mouseup', () => {
      dragging = false;
    });

    console.log('[PinchScrollReels] Tracker iframe created');
  }

  function removeTrackerIframe() {
    if (trackerWrapper) {
      trackerWrapper.remove();
      trackerWrapper = null;
      console.log('[PinchScrollReels] Tracker iframe removed');
    }
  }

  // --- Floating Indicator ---

  function createIndicator() {
    if (indicator) return;
    indicator = document.createElement('div');
    indicator.id = 'pinchscroll-indicator';
    indicator.title = 'PinchScrollReels active';
    document.body.appendChild(indicator);
  }

  function removeIndicator() {
    if (indicator) {
      indicator.remove();
      indicator = null;
    }
  }

  function flashIndicator() {
    if (!indicator) return;
    indicator.classList.add('pinchscroll-flash');
    setTimeout(() => {
      if (indicator) indicator.classList.remove('pinchscroll-flash');
    }, 400);
  }

  function updateIndicatorVisibility() {
    if (tracking && isRelevantPage()) {
      createIndicator();
    } else {
      removeIndicator();
    }
  }

  // --- Message Listener ---

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === 'GESTURE_DETECTED') {
      handleGesture(msg.gesture);
    }
    if (msg.type === 'TRACKING_STATUS') {
      tracking = msg.status === 'running';
      updateIndicatorVisibility();
    }
    if (msg.type === 'SHOW_TRACKER') {
      createTrackerIframe();
    }
    if (msg.type === 'HIDE_TRACKER') {
      removeTrackerIframe();
      tracking = false;
      updateIndicatorVisibility();
    }
  });

  // --- SPA Navigation Detection ---

  let lastUrl = location.href;
  const urlObserver = new MutationObserver(() => {
    if (location.href !== lastUrl) {
      lastUrl = location.href;
      updateIndicatorVisibility();
    }
  });
  urlObserver.observe(document.body, { childList: true, subtree: true });

  // --- Init ---

  chrome.runtime.sendMessage({ type: 'GET_STATE' }, (response) => {
    if (chrome.runtime.lastError) return;
    if (response && response.engineStatus === 'running') {
      tracking = true;
      updateIndicatorVisibility();
    }
    if (response && response.showTracker) {
      createTrackerIframe();
    }
  });
})();
