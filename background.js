// FrameRip v1.3 – background.js
// Opens FrameRip as a persistent standalone window (not a popup).
// Clicking the icon focuses the existing window if already open.

let frameRipWinId = null;

chrome.action.onClicked.addListener(async () => {
  // Try to focus existing window
  if (frameRipWinId !== null) {
    try {
      const win = await chrome.windows.get(frameRipWinId);
      if (win) {
        await chrome.windows.update(frameRipWinId, { focused: true });
        return;
      }
    } catch (_) {
      frameRipWinId = null;
    }
  }

  // Create a new persistent popup window
  const win = await chrome.windows.create({
    url: chrome.runtime.getURL('popup.html'),
    type: 'popup',
    width: 420,
    height: 720,
    focused: true
  });
  frameRipWinId = win.id;
});

// Clear reference when the window is closed
chrome.windows.onRemoved.addListener(id => {
  if (id === frameRipWinId) frameRipWinId = null;
});
