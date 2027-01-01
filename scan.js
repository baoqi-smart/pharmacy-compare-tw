// SPDX-License-Identifier: AGPL-3.0-only
// Local image only. No pixel data, file names or barcode results are retained.
(() => {
  'use strict';
  const parity = ['LLLLLL','LLGLGG','LLGGLG','LLGGGL','LGLLGG',
                  'LGGLLG','LGGGLL','LGLGLG','LGLGGL','LGGLGL'];
  const left = ['3211','2221','2122','1411','1132','1231','1114','1312','1213','3112']
    .map(s => Array.from(s, Number));
  const patterns = left.concat(left.map(widths => widths.slice().reverse()));

  function valid(code) {
    if (!/^(?:\d{8}|\d{12}|\d{13})$/.test(code) || /^0+$/.test(code)) return false;
    let sum = 0;
    for (let i = code.length - 1, weight = 1; i >= 0; i--, weight = 4 - weight)
      sum += Number(code[i]) * weight;
    return sum % 10 === 0;
  }

  // A digit has four alternating runs covering seven modules. Match the
  // widths locally to tolerate a modest perspective change across the label.
  function digit(runs, i, unit, allowG) {
    const scale = (runs[i] + runs[i+1] + runs[i+2] + runs[i+3]) / 7;
    if (scale < unit * .72 || scale > unit * 1.28) return -1;
    let best = Infinity, second = Infinity, id = -1;
    for (let n = 0; n < (allowG ? 20 : 10); n++) {
      let error = 0;
      for (let k = 0; k < 4; k++) error += Math.abs(runs[i+k] / scale - patterns[n][k]);
      if (error < best) { second = best; best = error; id = n; }
      else if (error < second) second = error;
    }
    return best <= 1.55 && second - best >= .26 ? id : -1;
  }

  function decode(r, start, half) {
    const middle = start + 3 + 4 * half, end = middle + 5 + 4 * half;
    if (end + 3 >= r.length) return '';
    let span = 0;
    for (let i = start; i < end + 3; i++) span += r[i];
    const unit = span / (11 + 14 * half);
    if (unit < 1.5 || r[start - 1] < unit * 4 || r[end + 3] < unit * 4) return '';
    for (const i of [start, middle, end]) {
      for (let j = 0; j < (i === middle ? 5 : 3); j++)
        if (Math.abs(r[i+j] / unit - 1) > .58) return '';
    }
    let code = '', flags = '';
    for (let i = 0; i < half * 2; i++) {
      const first = i < half;
      const n = digit(r, first ? start + 3 + 4*i : middle + 5 + 4*(i-half),
                      unit, first && half === 6);
      if (n < 0) return '';
      if (first) flags += n < 10 ? 'L' : 'G';
      code += n % 10;
    }
    if (half === 6) {
      const prefix = parity.indexOf(flags);
      if (prefix < 0) return '';
      code = prefix + code;
    }
    return valid(code) ? code : '';
  }

  function scanRow(rgba, codes) {
    const gray = new Uint8Array(rgba.length / 4);
    let min = 255, max = 0;
    for (let i = 0; i < gray.length; i++) {
      const v = (rgba[4*i]*77 + rgba[4*i+1]*150 + rgba[4*i+2]*29) >> 8;
      gray[i] = v;
      min = Math.min(min,v);
      max = Math.max(max,v);
    }
    if (max - min < 55) return;
    for (const ratio of [.5, .35, .65]) {
      const threshold = min + (max - min) * ratio;
      const runs = [0];
      let dark = false;
      for (const v of gray) {
        if ((v < threshold) !== dark) { dark = !dark; runs.push(0); }
        runs[runs.length - 1]++;
      }
      if (dark) runs.push(0);
      for (let pass = 0; pass < 2; pass++, runs.reverse()) {
        for (let start = 1; start + 43 < runs.length; start += 2) {
          if (runs[start-1] < 6) continue;
          for (const half of [6,4]) {
            const value = decode(runs, start, half);
            if (value) codes.add(value);
          }
        }
      }
    }
  }

  async function detect(canvas) {
    if (typeof window.BarcodeDetector === 'function') {
      try {
        const supported = await window.BarcodeDetector.getSupportedFormats();
        const formats = ['ean_13','ean_8','upc_a'].filter(f => supported.includes(f));
        if (formats.length) {
          const hits = await new window.BarcodeDetector({formats}).detect(canvas);
          const values = new Set(hits
            .filter(h => formats.includes(h.format) && typeof h.rawValue === 'string' &&
              h.rawValue.length === ({ean_13:13,ean_8:8,upc_a:12})[h.format] && valid(h.rawValue))
            .map(h => h.rawValue));
          if (values.size) return values.size === 1 ? values.values().next().value : '';
        }
      } catch (_) { /* Some browsers expose the API but cannot run it. */ }
    }
    const ctx = canvas.getContext('2d');
    const votes = new Map();
    const lines = Math.min(96, canvas.height);
    for (let i = 0; i < lines; i++) {
      const y = Math.floor((i + .5) * canvas.height / lines);
      const found = new Set();
      scanRow(ctx.getImageData(0, y, canvas.width, 1).data, found);
      for (const value of found) votes.set(value, (votes.get(value) || 0) + 1);
      if (votes.size > 1) return '';
    }
    for (const [code, count] of votes) if (count >= 3) return code;
    return '';
  }

  window.readEAN = async function readEAN(file) {
    if (!(file instanceof Blob) || !file.size ||
        (file.type && !/^image\/(png|jpeg|webp|heic|heif|avif|bmp)$/i.test(file.type))) return '';
    let url, canvas;
    try {
      url = URL.createObjectURL(file);
      const img = new Image();
      await new Promise((resolve, reject) => {
        img.onload = resolve;
        img.onerror = reject;
        img.src = url;
      });
      const w = img.naturalWidth, h = img.naturalHeight;
      if (!w || !h) return '';
      const scale = Math.min(1, 2200 / Math.max(w,h));
      canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(w * scale));
      canvas.height = Math.max(1, Math.round(h * scale));
      const ctx = canvas.getContext('2d', {willReadFrequently:true});
      ctx.fillStyle = 'white';
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return await detect(canvas);
    } catch (_) { return ''; }
    finally {
      if (url) URL.revokeObjectURL(url);
      if (canvas) canvas.width = canvas.height = 0;
    }
  };
})();
