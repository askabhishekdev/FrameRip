// FrameRip content.js — injected into YouTube pages

(function () {
  'use strict';
  if (window.__frameRipLoaded) return;
  window.__frameRipLoaded = true;

  function getVideo() {
    return (
      document.querySelector('video.html5-main-video') ||
      document.querySelector('ytd-player video') ||
      document.querySelector('.html5-video-container video') ||
      document.querySelector('video')
    );
  }

  function fmtTime(s) {
    const m = Math.floor(s / 60);
    const sec = String((s % 60).toFixed(1)).padStart(4, '0');
    return `${String(m).padStart(2, '0')}:${sec}`;
  }

  function drawFrame(video, overlay) {
    const w = video.videoWidth || 1280, h = video.videoHeight || 720;
    const canvas = document.createElement('canvas');
    canvas.width = w; canvas.height = h;
    const ctx = canvas.getContext('2d');
    ctx.drawImage(video, 0, 0, w, h);
    if (overlay) {
      const label = fmtTime(video.currentTime);
      const fs = Math.max(14, h * 0.026);
      ctx.font = `bold ${fs}px monospace`;
      const tw = ctx.measureText(label).width;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(6, h - fs * 1.7, tw + 14, fs * 1.5);
      ctx.fillStyle = '#fff';
      ctx.fillText(label, 13, h - fs * 0.45);
    }
    return canvas;
  }

  function seekTo(video, time) {
    return new Promise(resolve => {
      if (Math.abs(video.currentTime - time) < 0.05) { resolve(); return; }
      let settled = false;
      const done = () => { if (!settled) { settled = true; resolve(); } };
      video.addEventListener('seeked', done, { once: true });
      video.currentTime = time;
      setTimeout(() => { if (!settled) { settled = true; resolve(); } }, 2500);
    });
  }

  function buildTimestamps(opts, duration) {
    if (!opts.isInterval) {
      return (opts.tsRaw || '').replace(/\n/g, ',').split(',')
        .map(s => parseFloat(s.trim())).filter(v => !isNaN(v) && v >= 0 && v <= duration + 0.1);
    }
    const ivl = Math.max(0.1, parseFloat(opts.interval) || 1);
    const st = Math.max(0, parseFloat(opts.start) || 0);
    let en = parseFloat(opts.end) || 0;
    const mx = parseInt(opts.max) || 0;
    if (!en || en > duration) en = duration;
    const stamps = [];
    for (let t = st; t <= en + 0.001; t = parseFloat((t + ivl).toFixed(6))) {
      stamps.push(parseFloat(t.toFixed(3)));
      if (mx && stamps.length >= mx) break;
    }
    return stamps;
  }

  chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {

    if (msg.action === 'getVideoInfo') {
      const video = getVideo();
      if (!video || !video.videoWidth) {
        sendResponse({ found: false });
      } else {
        sendResponse({ found: true, duration: video.duration || 0, width: video.videoWidth, height: video.videoHeight, readyState: video.readyState });
      }
      return true;
    }

    if (msg.action === 'extractFrames') {
      const video = getVideo();
      if (!video) { sendResponse({ error: 'No video found. Let the YouTube video load.' }); return true; }
      if (video.readyState < 2) { sendResponse({ error: 'Video not ready. Press play first, then extract.' }); return true; }

      sendResponse({ started: true });

      const duration = isFinite(video.duration) ? video.duration : 0;
      if (!duration) {
        chrome.runtime.sendMessage({ type: 'extractionError', error: 'Duration unknown — start playback first.' });
        return true;
      }

      const timestamps = buildTimestamps(msg.opts, duration);
      if (!timestamps.length) {
        chrome.runtime.sendMessage({ type: 'extractionError', error: 'No timestamps. Check settings.' });
        return true;
      }

      const wasPaused = video.paused;
      video.pause();

      (async () => {
        try {
          for (let i = 0; i < timestamps.length; i++) {
            await seekTo(video, timestamps[i]);
            const canvas = drawFrame(video, msg.opts.overlay);
            const dataUrl = canvas.toDataURL(msg.opts.mime || 'image/png', (msg.opts.quality || 92) / 100);
            chrome.runtime.sendMessage({ type: 'frameProgress', current: i + 1, total: timestamps.length });
            chrome.runtime.sendMessage({ type: 'frameData', dataUrl, timestamp: video.currentTime, index: i });
            await new Promise(r => setTimeout(r, 60));
          }
          if (!wasPaused) { try { video.play(); } catch(e){} }
          chrome.runtime.sendMessage({ type: 'extractionDone', count: timestamps.length });
        } catch (err) {
          chrome.runtime.sendMessage({ type: 'extractionError', error: err.message });
        }
      })();

      return true;
    }
  });
})();
