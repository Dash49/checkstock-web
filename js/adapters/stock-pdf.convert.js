/* ==========================================================================
 * adapters/stock-pdf.convert.js
 * แปลงรายงาน "สินค้าคงเหลือตามคลังสินค้า" (R01.102, PDF) ให้เป็น array ของ
 * {sku, qty, unit} — เฉพาะคลัง Main Warehouse (คลังก่อนคำว่า "Online" ในรายงาน)
 *
 * PDF ตัวนี้ font ภาษาไทย decode ไม่ตรง (ชื่อสินค้าอ่านไม่ออก) แต่รหัสสินค้า/
 * ตัวเลข (SKU, จำนวน, ราคา, จำนวนเงิน) เป็น ASCII ล้วน ถอดได้ตรงเสมอ
 *
 * แต่ละรายการพิมพ์เป็น 2 ส่วน (อาจมีบรรทัดชื่อสินค้าคั่นได้หลายบรรทัด):
 *   บรรทัด 1: "รหัสสินค้า หน่วย"
 *   บรรทัด 2..N: "[ชื่อสินค้า...] จำนวน ราคา/หน่วย จำนวนเงิน"
 * เอา "3 ตัวเลขท้ายสุด" ของบรรทัดตัวเลขเป็น (qty, price, amount) เสมอ เพื่อไม่ให้
 * ตัวเลขที่แฝงอยู่ในสเปกสินค้า (เช่น "V1.25-5") ปนเข้ามา
 *
 * ต้องใช้ pdf.js (window.pdfjsLib) โหลดจาก CDN ก่อน
 * ========================================================================== */
window.CS = window.CS || {};
CS.convert = CS.convert || {};

CS.convert.stockPdf = (function () {
  'use strict';

  const NUM_RE = /-?[\d,]+\.\d{2}/g;
  // ทั้งบรรทัดเป็นแค่ "รหัส" (+ หน่วยสั้น ๆ ต่อท้ายก็ได้) เท่านั้น — ใช้ตัดสินว่าเป็น
  // บรรทัดรหัสเดี่ยว ๆ ของกรณี (ข) ไม่ใช่แค่บรรทัดที่ขึ้นต้นด้วยคำคล้ายรหัส
  const CODE_LINE_RE = /^([A-Za-z0-9][A-Za-z0-9./-]*)\s*([A-Za-z/0-9.]*)$/;
  const FIRST_TOKEN_RE = /^([A-Za-z0-9][A-Za-z0-9./-]*)/;
  const WAREHOUSE_BOUNDARY = 'Online'; // คลังถัดจาก Main Warehouse ในรายงาน — หยุดที่นี่

  /**
   * @param {ArrayBuffer} arrayBuffer เนื้อไฟล์ PDF
   * @returns {Promise<Array<{sku:string, unit:string, qty:number}>>}
   */
  async function fromArrayBuffer(arrayBuffer) {
    const lines = await extractLines(arrayBuffer);
    const rows = fromLines(lines);
    if (!rows.length) {
      const sample = lines.slice(0, 8).map((l) => '  · ' + l).join('\n');
      console.error('[CheckStock] stock-pdf.convert: อ่านได้ ' + lines.length + ' บรรทัด แต่แยกรายการไม่ได้เลย\n' + sample);
      throw new Error(
        'อ่านไฟล์นี้ไม่ออก (แกะได้ ' + lines.length + ' บรรทัดจาก PDF แต่จับรูปแบบรายการไม่ได้เลย) ' +
        'หน้าตารายงานอาจไม่ตรงกับที่ระบบรู้จัก (R01.102) — เปิด Console (F12) ดูตัวอย่างบรรทัดที่อ่านได้ ' +
        'หรือลองส่งออกรายงานใหม่แล้วอัปโหลดไฟล์ .pdf อีกครั้ง'
      );
    }
    return rows;
  }

  async function extractLines(arrayBuffer) {
    const doc = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    const lines = [];
    for (let p = 1; p <= doc.numPages; p++) {
      const page = await doc.getPage(p);
      const content = await page.getTextContent();

      // pdf.js ไม่ได้ส่งรายการข้อความมาตามลำดับตำแหน่งบนหน้าเสมอไป (ต่างจาก
      // poppler -raw) ต้องเรียงตามตำแหน่งจริงเอง: บนลงล่างก่อน (Y มาก -> น้อย
      // เพราะแกน Y ของ PDF ชี้ขึ้น) แล้วซ้ายไปขวาในแถวเดียวกัน (X น้อย -> มาก)
      const items = content.items
        .filter((it) => it.str)
        .map((it) => ({ str: it.str, x: it.transform[4], y: it.transform[5], w: it.width || 0 }))
        .sort((a, b) => (b.y - a.y) || (a.x - b.x));

      let curLine = [];
      let curY = null;
      items.forEach((it) => {
        const sameLine = curY !== null && Math.abs(it.y - curY) < 2;
        if (!sameLine) {
          if (curLine.length) lines.push(joinLine(curLine));
          curLine = [it];
        } else {
          curLine.push(it);
        }
        curY = it.y;
      });
      if (curLine.length) lines.push(joinLine(curLine));
    }
    return lines;
  }

  /** ต่อข้อความในแถวเดียวกัน (เรียงซ้าย->ขวาแล้ว) ใส่ช่องว่างเมื่อระยะห่างเกินตัวอักษรทั่วไป */
  function joinLine(items) {
    let out = '';
    let prevEndX = null;
    items.forEach((it) => {
      if (prevEndX !== null && it.x - prevEndX > 1) out += ' ';
      out += it.str;
      prevEndX = it.x + it.w;
    });
    return out;
  }

  /**
   * รองรับ 2 รูปแบบที่พบได้ในรายงานนี้:
   *  (ก) ทุกอย่างอยู่บรรทัดเดียว: "รหัส ชื่อสินค้า... จำนวน หน่วย ราคา จำนวนเงิน"
   *  (ข) แยกเป็นหลายบรรทัด: บรรทัดแรกมีแค่ "รหัส หน่วย" แล้วชื่อ+ตัวเลขตามมาบรรทัดถัดไป
   *      (ชื่อสินค้ายาวอาจพิมพ์ล้นไปอีกหลายบรรทัดก่อนถึงตัวเลขจริง)
   * เมื่อ "รอรหัสค้างไว้" (pendingCode) จากกรณี (ข) จะอิงรหัสนั้นก่อนเสมอ ถึงแม้
   * บรรทัดชื่อที่ตามมาจะขึ้นต้นด้วยคำภาษาอังกฤษที่หน้าตาคล้ายรหัสก็ตาม
   */
  function fromLines(lines) {
    const bySku = new Map();
    let pendingCode = null;

    for (const line of lines) {
      const trimmed = line.trim();
      if (trimmed === WAREHOUSE_BOUNDARY) break; // ถึงคลังถัดไปแล้ว หยุด

      const nums = line.match(NUM_RE) || [];

      if (nums.length >= 3) {
        let code = pendingCode;
        if (!code) {
          const m = trimmed.match(FIRST_TOKEN_RE);
          if (m && m[1].length >= 2) code = m[1];
        }
        if (code) {
          const qty = nums.slice(-3).map(toNum)[0];
          const rec = bySku.get(code) || { sku: code, qty: 0 };
          rec.qty += qty;
          bySku.set(code, rec);
        }
        pendingCode = null;
        continue;
      }

      if (nums.length === 0) {
        const m = trimmed.match(CODE_LINE_RE);
        if (m && m[1] && m[1].length >= 2 && trimmed !== '') {
          pendingCode = m[1];
          continue;
        }
        continue; // ชื่อสินค้าต่อบรรทัด/หัวตาราง/หมวด - อย่าเคลียร์ pendingCode
      }

      pendingCode = null; // บรรทัดมีตัวเลข 1-2 ตัวที่ไม่เข้าเงื่อนไขไหน (เช่นยอดรวมกลุ่ม) - รีเซต
    }

    return Array.from(bySku.values());
  }

  function toNum(s) {
    return Number(String(s).replace(/,/g, ''));
  }

  return { fromArrayBuffer, fromLines };
})();
