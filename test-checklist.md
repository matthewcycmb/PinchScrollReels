# PinchScrollReels — Manual Test Checklist

## Extension Loading
- [ ] Load unpacked extension from `chrome://extensions` with no errors
- [ ] Extension icon appears in Chrome toolbar
- [ ] Popup opens when clicking extension icon

## Popup UI
- [ ] Toggle switch starts in "Off" state
- [ ] Clicking toggle shows "Starting..." status
- [ ] Status dot turns green and shows "Camera active" when engine starts
- [ ] Toggling off shows "Camera off" with gray dot
- [ ] If camera denied, shows red dot with error message

## Camera / Offscreen
- [ ] Browser prompts for camera permission on first enable
- [ ] Camera LED activates when tracking enabled
- [ ] Camera LED deactivates when tracking disabled
- [ ] Re-enabling after disable works without reload

## Gesture Detection
- [ ] Pinch gesture (thumb + index finger) is detected
- [ ] No false triggers during normal hand movement
- [ ] Cooldown prevents rapid-fire scrolling (1.2s engine + 1.5s content)

## YouTube Shorts
- [ ] Navigate to youtube.com/shorts — indicator dot appears (green, top-right)
- [ ] Pinch gesture scrolls to the next Short
- [ ] Scrolling is smooth (not jarring)
- [ ] Works on subsequent Shorts (not just first)
- [ ] Navigating away from /shorts hides indicator

## Instagram Reels
- [ ] Navigate to instagram.com/reels — indicator dot appears
- [ ] Pinch gesture scrolls to the next Reel
- [ ] Scrolling is smooth
- [ ] Works on subsequent Reels

## Floating Indicator
- [ ] Green dot visible in top-right on relevant pages
- [ ] Dot pulses gently when active
- [ ] Dot flashes brighter on pinch detection
- [ ] Dot is draggable to new position
- [ ] Right-click on dot dismisses it
- [ ] Double-click on dot dismisses it
- [ ] Dot reappears on page navigation

## SPA Navigation
- [ ] Navigating from YouTube home to /shorts shows indicator
- [ ] Navigating from /shorts to YouTube home hides indicator
- [ ] Instagram SPA navigation between /reels and other pages works

## Service Worker Resilience
- [ ] After Chrome restarts, enabled state is remembered
- [ ] Extension recovers if service worker goes idle and wakes
