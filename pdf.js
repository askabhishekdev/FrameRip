// pdf.js — FrameRip v1.3 — pure JS PDF builder, no dependencies
// One frame per page. Supports landscape (16:9) and portrait (9:16).

class FramePDF {
  constructor(opts) {
    opts = opts || {};
    this.landscape = !!opts.landscape;
    // A4 in points (72pt = 1 inch). Landscape = rotated A4.
    const W = 841.89, H = 595.28; // landscape dims
    this.pw = this.landscape ? W : H;
    this.ph = this.landscape ? H : W;
    this.margin = 20;
    this._frames = [];
  }

  addFrame(dataUrl, timestamp, index) {
    this._frames.push({ dataUrl, timestamp, index });
  }

  async download(filename) {
    const bytes = await this._generate();
    const blob  = new Blob([bytes], { type: 'application/pdf' });
    const url   = URL.createObjectURL(blob);
    const a     = document.createElement('a');
    a.href = url;
    a.download = filename || 'frames.pdf';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  // ── PDF generation ─────────────────────────────────────────────────────────
  async _generate() {
    // Convert all frames to JPEG data
    const imgs = await Promise.all(this._frames.map(f => this._toJpeg(f.dataUrl)));

    // Simple byte buffer
    const buf = [];
    const push = str => { for (let i = 0; i < str.length; i++) buf.push(str.charCodeAt(i)); };
    const pushBytes = arr => { for (let i = 0; i < arr.length; i++) buf.push(arr[i]); };
    const pushLine = str => push(str + '\n');
    const tell = () => buf.length;

    const n = this._frames.length;

    // Object layout:
    //  obj 1  = Catalog
    //  obj 2  = Pages
    //  obj 3..3+n-1       = Page objects
    //  obj 3+n..3+2n-1    = Image XObjects
    //  obj 3+2n..3+3n-1   = Content streams

    const OBJ_CATALOG = 1;
    const OBJ_PAGES   = 2;
    const oPage  = i => 3 + i;
    const oImage = i => 3 + n + i;
    const oCont  = i => 3 + 2 * n + i;
    const NOBJ   = 3 + 3 * n;

    const xref = new Array(NOBJ + 1).fill(0);

    const beginObj = id => { xref[id] = tell(); pushLine(id + ' 0 obj'); };
    const endObj   = ()  => { pushLine('endobj'); push('\n'); };

    const fmtTime = s => {
      if (!isFinite(s)) return '';
      const m = Math.floor(s / 60);
      return String(m).padStart(2, '0') + ':' + (s % 60).toFixed(1).padStart(4, '0');
    };
    const escapePdf = s => s.replace(/\\/g, '\\\\').replace(/\(/g, '\\(').replace(/\)/g, '\\)');

    // ── Header ───────────────────────────────────────────────────────────────
    pushLine('%PDF-1.4');
    pushBytes([0x25, 0xC2, 0xA5, 0xC2, 0xB1, 0xC3, 0xAB, 0x0A]); // binary comment

    // ── Image XObjects (one per frame) ───────────────────────────────────────
    for (let i = 0; i < n; i++) {
      const img = imgs[i];
      beginObj(oImage(i));
      pushLine('<<');
      pushLine('/Type /XObject');
      pushLine('/Subtype /Image');
      pushLine('/Width ' + img.w);
      pushLine('/Height ' + img.h);
      pushLine('/ColorSpace /DeviceRGB');
      pushLine('/BitsPerComponent 8');
      pushLine('/Filter /DCTDecode');
      pushLine('/Length ' + img.bytes.length);
      pushLine('>>');
      pushLine('stream');
      pushBytes(img.bytes);
      push('\n');
      pushLine('endstream');
      endObj();
    }

    // ── Content streams (one per page) ───────────────────────────────────────
    for (let i = 0; i < n; i++) {
      const frame = this._frames[i];
      const img   = imgs[i];
      const m     = this.margin;
      const pw    = this.pw, ph = this.ph;

      // Fit image inside page margins keeping aspect ratio
      const maxW = pw - 2 * m;
      const maxH = ph - 2 * m - 18; // 18pt for label row
      const ar   = img.w / img.h;
      let iw = maxW, ih = iw / ar;
      if (ih > maxH) { ih = maxH; iw = ih * ar; }
      // Center horizontally, align top (with margin)
      const ix = ((pw - iw) / 2).toFixed(2);
      const iy = (ph - m - ih).toFixed(2);   // top-aligned

      const label = 'Frame ' + (frame.index + 1) + '   ' + fmtTime(frame.timestamp);
      const lx    = ((pw - label.length * 5.5) / 2).toFixed(2);
      const ly    = (m - 4).toFixed(2);

      let cs = '';
      // Draw image
      cs += 'q\n';
      cs += iw.toFixed(2) + ' 0 0 ' + ih.toFixed(2) + ' ' + ix + ' ' + iy + ' cm\n';
      cs += '/Im' + i + ' Do\n';
      cs += 'Q\n';
      // Draw label
      cs += 'BT\n';
      cs += '/F1 9 Tf\n';
      cs += '0.45 0.45 0.50 rg\n';
      cs += lx + ' ' + ly + ' Td\n';
      cs += '(' + escapePdf(label) + ') Tj\n';
      cs += 'ET\n';

      const csBytes = [];
      for (let k = 0; k < cs.length; k++) csBytes.push(cs.charCodeAt(k));

      beginObj(oCont(i));
      pushLine('<< /Length ' + csBytes.length + ' >>');
      pushLine('stream');
      pushBytes(csBytes);
      push('\n');
      pushLine('endstream');
      endObj();
    }

    // ── Page objects ─────────────────────────────────────────────────────────
    for (let i = 0; i < n; i++) {
      beginObj(oPage(i));
      pushLine('<<');
      pushLine('/Type /Page');
      pushLine('/Parent ' + OBJ_PAGES + ' 0 R');
      pushLine('/MediaBox [0 0 ' + this.pw.toFixed(2) + ' ' + this.ph.toFixed(2) + ']');
      pushLine('/Resources <<');
      pushLine('  /Font << /F1 << /Type /Font /Subtype /Type1 /BaseFont /Helvetica >> >>');
      pushLine('  /XObject << /Im' + i + ' ' + oImage(i) + ' 0 R >>');
      pushLine('>>');
      pushLine('/Contents ' + oCont(i) + ' 0 R');
      pushLine('>>');
      endObj();
    }

    // ── Pages dictionary ─────────────────────────────────────────────────────
    beginObj(OBJ_PAGES);
    push('<<\n');
    push('/Type /Pages\n');
    push('/Count ' + n + '\n');
    push('/Kids [');
    for (let i = 0; i < n; i++) push(' ' + oPage(i) + ' 0 R');
    push(' ]\n');
    push('>>\n');
    endObj();

    // ── Catalog ───────────────────────────────────────────────────────────────
    beginObj(OBJ_CATALOG);
    pushLine('<< /Type /Catalog /Pages ' + OBJ_PAGES + ' 0 R >>');
    endObj();

    // ── Cross-reference table ─────────────────────────────────────────────────
    const xrefOffset = tell();
    pushLine('xref');
    pushLine('0 ' + (NOBJ + 1));
    push('0000000000 65535 f \n');
    for (let id = 1; id <= NOBJ; id++) {
      push(String(xref[id]).padStart(10, '0') + ' 00000 n \n');
    }

    // ── Trailer ───────────────────────────────────────────────────────────────
    pushLine('trailer');
    pushLine('<< /Size ' + (NOBJ + 1) + ' /Root ' + OBJ_CATALOG + ' 0 R >>');
    pushLine('startxref');
    pushLine(String(xrefOffset));
    push('%%EOF');

    return new Uint8Array(buf);
  }

  // Convert any dataUrl → { bytes: Uint8Array, w, h } as JPEG
  _toJpeg(dataUrl) {
    return new Promise((resolve, reject) => {
      const img = new Image();
      img.onload = () => {
        const c   = document.createElement('canvas');
        c.width   = img.naturalWidth  || img.width  || 1280;
        c.height  = img.naturalHeight || img.height || 720;
        c.getContext('2d').drawImage(img, 0, 0);
        const jpegUrl = c.toDataURL('image/jpeg', 0.92);
        const b64     = jpegUrl.split(',')[1];
        const bin     = atob(b64);
        const bytes   = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
        resolve({ bytes, w: c.width, h: c.height });
      };
      img.onerror = () => reject(new Error('Failed to load image for PDF'));
      img.src = dataUrl;
    });
  }
}
