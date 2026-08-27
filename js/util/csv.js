/* ==========================================================================
 * util/csv.js — อ่าน/เขียน CSV เองโดยไม่พึ่งไลบรารีภายนอก
 * รองรับเครื่องหมายคำพูด คอมมาในค่า และขึ้นบรรทัดใหม่ในค่า
 * ========================================================================== */
window.CS = window.CS || {};
CS.csv = (function () {
  'use strict';

  /**
   * แปลงข้อความ CSV เป็น array ของ object โดยใช้แถวแรกเป็นชื่อคอลัมน์
   * @param {string} text
   * @param {{delimiter?: string}} [opts]
   * @returns {Array<Object<string,string>>}
   */
  function parse(text, opts) {
    const delim = (opts && opts.delimiter) || detectDelimiter(text);
    const rows = parseRows(stripBom(text), delim);
    if (!rows.length) return [];

    const header = rows[0].map((h) => h.trim());
    const out = [];
    for (let i = 1; i < rows.length; i++) {
      const row = rows[i];
      // ข้ามบรรทัดว่าง
      if (row.length === 1 && row[0].trim() === '') continue;
      const obj = {};
      for (let c = 0; c < header.length; c++) {
        obj[header[c]] = row[c] !== undefined ? row[c].trim() : '';
      }
      out.push(obj);
    }
    return out;
  }

  /** เดาว่าคั่นด้วยอะไรจากบรรทัดแรก */
  function detectDelimiter(text) {
    const line = stripBom(text).split(/\r?\n/)[0] || '';
    const counts = { ',': 0, ';': 0, '\t': 0 };
    let inQuote = false;
    for (const ch of line) {
      if (ch === '"') inQuote = !inQuote;
      else if (!inQuote && ch in counts) counts[ch]++;
    }
    return Object.keys(counts).reduce((a, b) => (counts[b] > counts[a] ? b : a), ',');
  }

  function stripBom(t) {
    return t && t.charCodeAt(0) === 0xfeff ? t.slice(1) : t;
  }

  /** ตัวอ่านหลัก — เดินทีละตัวอักษรเพื่อรองรับค่าที่มีคอมมา/บรรทัดใหม่ */
  function parseRows(text, delim) {
    const rows = [];
    let row = [];
    let field = '';
    let inQuote = false;

    for (let i = 0; i < text.length; i++) {
      const ch = text[i];

      if (inQuote) {
        if (ch === '"') {
          if (text[i + 1] === '"') { field += '"'; i++; }
          else inQuote = false;
        } else {
          field += ch;
        }
        continue;
      }

      if (ch === '"') { inQuote = true; continue; }
      if (ch === delim) { row.push(field); field = ''; continue; }
      if (ch === '\r') continue;
      if (ch === '\n') { row.push(field); rows.push(row); row = []; field = ''; continue; }
      field += ch;
    }
    row.push(field);
    if (row.length > 1 || row[0] !== '') rows.push(row);
    return rows;
  }

  /**
   * แปลง array ของ object เป็นข้อความ CSV (ใส่ BOM ให้ Excel อ่านภาษาไทยได้)
   * @param {Array<Object>} rows
   * @param {Array<{key:string,label:string}>} columns
   */
  function stringify(rows, columns) {
    const cols = columns || inferColumns(rows);
    const head = cols.map((c) => quote(c.label || c.key)).join(',');
    const body = rows.map((r) => cols.map((c) => quote(valueOf(r, c.key))).join(','));
    return '﻿' + [head].concat(body).join('\r\n');
  }

  function inferColumns(rows) {
    const keys = rows.length ? Object.keys(rows[0]) : [];
    return keys.map((k) => ({ key: k, label: k }));
  }

  /** รองรับ key แบบ "shopee.available" */
  function valueOf(obj, path) {
    return path.split('.').reduce((o, k) => (o === null || o === undefined ? o : o[k]), obj);
  }

  function quote(v) {
    if (v === null || v === undefined) return '';
    const s = String(v);
    return /[",\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }

  /** สั่งให้เบราว์เซอร์ดาวน์โหลดข้อความเป็นไฟล์ */
  function download(filename, text, mime) {
    const blob = new Blob([text], { type: (mime || 'text/csv') + ';charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return { parse, stringify, download, detectDelimiter };
})();
