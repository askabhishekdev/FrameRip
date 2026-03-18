// FrameRip popup.js v1.3 — offline video frame extractor

const $ = id => document.getElementById(id);

// ── Toast ──────────────────────────────────────────────────────────────────────
function toast(msg, type = '') {
  const el = $('toast');
  el.textContent = msg;
  el.className = 'toast' + (type ? ' ' + type : '') + ' show';
  clearTimeout(toast._t);
  toast._t = setTimeout(() => { el.className = 'toast'; }, 3000);
}

// ── Utils ──────────────────────────────────────────────────────────────────────
function fmtSec(s) {
  if (!isFinite(s)) return '??:??';
  const m = Math.floor(s / 60);
  return String(m).padStart(2, '0') + ':' + (s % 60).toFixed(1).padStart(4, '0');
}

function setProgress(pct, label, count) {
  $('off-prog-fill').style.width = pct + '%';
  $('off-prog-label').textContent = label;
  $('off-prog-count').textContent = count;
}

function updateBadge() {
  const n = offFrames.length;
  $('frame-count-badge').textContent = n + ' frame' + (n !== 1 ? 's' : '');
}

// ── Open frame in popup window (Blob URL — Chrome blocks data: navigation) ────
function openFrameWindow(dataUrl) {
  try {
    const parts   = dataUrl.split(',');
    const mime    = parts[0].split(':')[1].split(';')[0];
    const bin     = atob(parts[1]);
    const arr     = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    const blobUrl = URL.createObjectURL(new Blob([arr], { type: mime }));
    const w = 960, h = 600;
    const left = Math.round((screen.width  - w) / 2);
    const top  = Math.round((screen.height - h) / 2);
    window.open(blobUrl, '_blank',
      'width='+w+',height='+h+',left='+left+',top='+top+
      ',menubar=no,toolbar=no,location=no,scrollbars=yes,resizable=yes'
    );
    setTimeout(() => URL.revokeObjectURL(blobUrl), 15000);
  } catch (e) {
    console.error('[FrameRip] openFrameWindow:', e);
  }
}

// ── Format selector ────────────────────────────────────────────────────────────
let selectedFmt = 'image/png';
document.querySelectorAll('#off-fmt-grid .format-opt').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('#off-fmt-grid .format-opt').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    selectedFmt = opt.dataset.fmt;
  });
});

// ── PDF Orientation selector ───────────────────────────────────────────────────
let pdfLandscape = true; // default: landscape (fits wide video frames better)
document.querySelectorAll('#orient-grid .orient-opt').forEach(opt => {
  opt.addEventListener('click', () => {
    document.querySelectorAll('#orient-grid .orient-opt').forEach(o => o.classList.remove('selected'));
    opt.classList.add('selected');
    pdfLandscape = opt.dataset.orient === 'landscape';
  });
});

// ── Quality slider ─────────────────────────────────────────────────────────────
$('off-quality').addEventListener('input', e => { $('off-qual-val').textContent = e.target.value; });

// ── Mode toggle ────────────────────────────────────────────────────────────────
$('off-mode-toggle').addEventListener('change', e => {
  $('off-interval-fields').style.display  = e.target.checked ? '' : 'none';
  $('off-timestamps-fields').style.display= e.target.checked ? 'none' : '';
});

// ── ZIP download ───────────────────────────────────────────────────────────────
function downloadZip(frames, mimeType) {
  if (!frames.length) { toast('No frames to download.', 'error'); return; }
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/jpeg' ? 'jpg' : 'webp';
  toast('Building ZIP (' + frames.length + ' frames)\u2026');
  try {
    const zip = new SimpleZip();
    frames.forEach((f, i) => {
      const name = 'frame_' + String(i+1).padStart(4,'0') + '_t' + f.timestamp.toFixed(2) + 's.' + ext;
      const b64 = f.dataUrl.split(',')[1];
      if (b64) zip.addBase64(name, b64);
    });
    zip.download('frames_' + Date.now() + '.zip');
    toast('ZIP downloaded!', 'success');
  } catch (err) {
    toast('ZIP failed: ' + err.message, 'error');
  }
}

// ── PDF download ───────────────────────────────────────────────────────────────
async function downloadPdf(frames) {
  if (!frames.length) { toast('No frames to export.', 'error'); return; }
  const orient = pdfLandscape ? 'Landscape' : 'Portrait';
  toast('Building PDF (' + frames.length + ' pages, ' + orient + ')\u2026');
  try {
    const pdf = new FramePDF({ landscape: pdfLandscape, title: 'FrameRip Export' });
    frames.forEach(f => pdf.addFrame(f.dataUrl, f.timestamp, f.index));
    await pdf.download('frames_' + orient.toLowerCase() + '_' + Date.now() + '.pdf');
    toast('PDF downloaded (' + frames.length + ' pages)!', 'success');
  } catch (err) {
    console.error('[FrameRip] PDF error:', err);
    toast('PDF failed: ' + err.message, 'error');
  }
}

// ── File loading ───────────────────────────────────────────────────────────────
let offFrames = [];
let offLoaded = false;
const videoEl  = $('offline-video');
const dropZone = $('drop-zone');
const fileInput= $('video-file-input');

dropZone.addEventListener('click', () => fileInput.click());
dropZone.addEventListener('dragover', e => { e.preventDefault(); dropZone.classList.add('dragover'); });
dropZone.addEventListener('dragleave', () => dropZone.classList.remove('dragover'));
dropZone.addEventListener('drop', e => {
  e.preventDefault(); dropZone.classList.remove('dragover');
  const f = e.dataTransfer.files[0];
  if (f && f.type.startsWith('video/')) loadFile(f);
  else toast('Please drop a video file.', 'error');
});
fileInput.addEventListener('change', () => { if (fileInput.files[0]) loadFile(fileInput.files[0]); });

function loadFile(file) {
  $('file-name-display').textContent = file.name;
  if (videoEl.src && videoEl.src.startsWith('blob:')) URL.revokeObjectURL(videoEl.src);
  videoEl.src = URL.createObjectURL(file);
  videoEl.style.display = 'block';
  videoEl.load();
  videoEl.onloadedmetadata = () => {
    offLoaded = true;
    $('off-extract-btn').disabled = false;
    toast('Loaded: ' + file.name.slice(0, 40), 'success');
  };
  videoEl.onerror = () => toast('Cannot load video. Try another format.', 'error');
}

// ── Seek helper ────────────────────────────────────────────────────────────────
function seekTo(video, time) {
  return new Promise(resolve => {
    if (Math.abs(video.currentTime - time) < 0.05) { resolve(); return; }
    let done = false;
    const cb = () => { if (done) return; done = true; video.removeEventListener('seeked', cb); resolve(); };
    video.addEventListener('seeked', cb);
    video.currentTime = time;
    setTimeout(() => { if (!done) { done = true; resolve(); } }, 2500);
  });
}

// ── Draw frame ─────────────────────────────────────────────────────────────────
function drawFrame(video, overlay) {
  const w = video.videoWidth || 1280, h = video.videoHeight || 720;
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d');
  ctx.drawImage(video, 0, 0, w, h);
  if (overlay) {
    const label    = fmtSec(video.currentTime);
    const fontSize = Math.max(16, Math.round(h * 0.028));
    ctx.font = 'bold ' + fontSize + 'px monospace';
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(0,0,0,0.6)';
    ctx.fillRect(8, h - fontSize - 14, tw + 16, fontSize + 10);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(label, 16, h - 10);
  }
  return c;
}

// ── Timestamp builder ──────────────────────────────────────────────────────────
function buildTimestamps() {
  const isInterval = $('off-mode-toggle').checked;
  const duration   = videoEl.duration || 0;
  if (!isInterval) {
    return ($('off-timestamps').value || '').replace(/\n/g, ',').split(',')
      .map(s => parseFloat(s.trim())).filter(v => !isNaN(v) && v >= 0 && v <= duration);
  }
  const interval = Math.max(0.05, parseFloat($('off-interval').value) || 1);
  const start    = Math.max(0, parseFloat($('off-start').value) || 0);
  let   end      = parseFloat($('off-end').value) || 0;
  const maxF     = parseInt($('off-max').value) || 0;
  if (!end || end > duration) end = duration;
  const stamps = [];
  for (let t = start; t <= end + 0.0001; t = parseFloat((t + interval).toFixed(6))) {
    stamps.push(parseFloat(t.toFixed(4)));
    if (maxF > 0 && stamps.length >= maxF) break;
  }
  return stamps;
}

// ── Extract ────────────────────────────────────────────────────────────────────
$('off-extract-btn').addEventListener('click', async () => {
  if (!offLoaded || !videoEl.src) { toast('No video loaded.', 'error'); return; }
  const mimeType = selectedFmt;
  const quality  = parseInt($('off-quality').value) / 100;
  const overlay  = $('off-overlay').checked;
  const stamps   = buildTimestamps();
  if (!stamps.length) { toast('No valid timestamps. Adjust settings.', 'error'); return; }

  offFrames = [];
  $('off-extract-btn').disabled    = true;
  $('off-download-zip').disabled   = true;
  $('off-download-pdf').disabled   = true;
  $('off-clear').disabled          = true;
  $('off-progress').classList.add('visible');
  $('off-preview').innerHTML       = '';
  setProgress(0, 'Starting\u2026', '0 / ' + stamps.length);
  videoEl.pause();

  for (let i = 0; i < stamps.length; i++) {
    await seekTo(videoEl, stamps[i]);
    await new Promise(r => setTimeout(r, 80)); // let frame render

    const canvas    = drawFrame(videoEl, overlay);
    const dataUrl   = canvas.toDataURL(mimeType, quality);
    const actualT   = parseFloat(videoEl.currentTime.toFixed(4));
    offFrames.push({ dataUrl, timestamp: actualT, index: i });

    const img = document.createElement('img');
    img.className = 'preview-thumb';
    img.src       = dataUrl;
    img.title     = 'Frame ' + (i+1) + ' @ ' + fmtSec(actualT) + ' — click to view';
    img.addEventListener('click', () => openFrameWindow(dataUrl));
    $('off-preview').appendChild(img);

    const pct = Math.round(((i+1) / stamps.length) * 100);
    setProgress(pct, 'Extracting frame ' + (i+1) + ' of ' + stamps.length + '\u2026', (i+1) + ' / ' + stamps.length);
    updateBadge();
    await new Promise(r => setTimeout(r, 20));
  }

  setProgress(100, 'Done \u2014 ' + offFrames.length + ' frames extracted', offFrames.length + ' / ' + stamps.length);
  $('off-extract-btn').disabled  = false;
  $('off-download-zip').disabled = false;
  $('off-download-pdf').disabled = false;
  $('off-clear').disabled        = false;
  toast('Extracted ' + offFrames.length + ' frames!', 'success');
  updateBadge();
});

// ── Button handlers ────────────────────────────────────────────────────────────
$('off-download-zip').addEventListener('click', () => downloadZip(offFrames, selectedFmt));
$('off-download-pdf').addEventListener('click', () => downloadPdf(offFrames));
$('off-clear').addEventListener('click', () => {
  offFrames = [];
  $('off-preview').innerHTML = '';
  $('off-progress').classList.remove('visible');
  $('off-download-zip').disabled = true;
  $('off-download-pdf').disabled = true;
  $('off-clear').disabled        = true;
  updateBadge();
  toast('Cleared.');
});
