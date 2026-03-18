# 🎞 FrameRip – Video Frame Extractor

A Chrome extension to extract frames from **YouTube videos** and **offline/local video files** at custom intervals or specific timestamps.

---

## ✨ Features

| Feature | YouTube | Offline Video |
|---|---|---|
| Interval extraction | ✅ | ✅ |
| Custom timestamp list | ✅ | ✅ |
| PNG / JPG / WebP output | ✅ | ✅ |
| Quality control | ✅ | ✅ |
| Timestamp overlay on frames | ✅ | ✅ |
| Live frame preview | ✅ | ✅ |
| Download all frames as ZIP | ✅ | ✅ |
| Set start/end range | ✅ | ✅ |
| Max frame limit | ✅ | ✅ |

---

## 🚀 Installation (Chrome / Edge)

1. Open Chrome and go to `chrome://extensions/`
2. Enable **Developer Mode** (toggle in the top-right corner)
3. Click **"Load unpacked"**
4. Select the `frame-extractor-extension` folder
5. The 🎞 FrameRip icon will appear in your toolbar

---

## 📖 How to Use

### YouTube Videos
1. Open any YouTube video (`youtube.com/watch?v=...`)
2. Click the FrameRip extension icon
3. The **YouTube** tab will detect the video automatically
4. Choose your extraction mode:
   - **Interval Mode**: Extract a frame every N seconds (with optional start/end range and max frame count)
   - **Timestamp Mode**: Toggle off "Interval Mode" and enter specific timestamps (in seconds), one per line or comma-separated
5. Choose output format (PNG, JPG, WebP) and quality
6. Optionally enable **Timestamp Overlay** to burn the time into each frame
7. Click **Extract Frames**
8. Preview frames in the strip below
9. Click **Download ZIP** to save all frames

### Offline / Local Videos
1. Click the **Offline** tab in the popup
2. Drag & drop a video file onto the drop zone, or click to browse
3. The video preview will appear; configure extraction settings
4. Click **Extract Frames**
5. Download the ZIP when done

---

## ⚙️ Settings Reference

| Setting | Description |
|---|---|
| **Interval** | Seconds between frames (e.g. `1` = one frame per second) |
| **Start** | Skip to this second before starting extraction |
| **End** | Stop extracting after this second (0 = until end) |
| **Max Frames** | Hard cap on number of frames extracted (0 = unlimited) |
| **Timestamps** | Manual list of seconds to extract (e.g. `0, 5, 10.5, 30`) |
| **Quality** | JPEG/WebP compression quality (10–100%) |
| **Timestamp Overlay** | Burn current time in `MM:SS.s` format onto each frame |

---

## 🔧 Troubleshooting

- **"No video found"**: Make sure the YouTube video has fully loaded. Try refreshing the page.
- **Frames are black**: The video may be DRM-protected or cross-origin. This is a browser security limitation.
- **Extension not responding**: Reload the extension from `chrome://extensions/`
- **YouTube frames stuck**: Ad may be playing — wait for the video to start, then extract.

---

## 🛡 Permissions

| Permission | Reason |
|---|---|
| `activeTab` | Read the current YouTube tab's video element |
| `scripting` | Inject content script to access video |
| `downloads` | Save ZIP files to disk |
| `storage` | Cache user preferences |

---

## 📁 File Structure

```
frame-extractor-extension/
├── manifest.json       # Extension config (Manifest V3)
├── popup.html          # Extension UI
├── popup.js            # Popup logic + offline extraction
├── content.js          # YouTube page script (video access)
├── background.js       # Service worker
├── icons/
│   ├── icon16.png
│   ├── icon48.png
│   └── icon128.png
└── README.md
```

---

## 📝 Notes

- Works in **Chrome 88+**, **Edge 88+**, and other Chromium browsers
- YouTube extraction requires the video to be playing/loaded on an active tab
- Offline extraction runs entirely in the browser — no data is sent anywhere
- Very long videos with small intervals may produce hundreds of frames — use "Max Frames" to limit output

---

*Built with ❤️ using Canvas API, Chrome Extension APIs, and JSZip*
