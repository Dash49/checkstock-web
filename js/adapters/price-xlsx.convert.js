/* ==========================================================================
 * adapters/price-xlsx.convert.js
 * แปลงไฟล์ "ราคา หลัก" (Stock Online.xlsx) ให้เป็น array ของ {sku,name,category,price}
 *
 * ไฟล์นี้มีตารางย่อยหลายหมวดวางเรียงข้างกันในชีตเดียว แต่ละหมวดกว้างไม่เท่ากัน
 * (บางหมวดมีคอลัมน์แทรกเพิ่ม เช่น EL-ไฟฟ้า ที่คอลัมน์ราคาเลื่อนไป 2 ช่อง)
 * จึงต้องหาตำแหน่งเริ่มต้นแต่ละหมวดจากคำว่า "หมวด" ในแถวที่ 3 แล้วหา
 * ตำแหน่งคอลัมน์จาก "ชื่อหัวคอลัมน์" ในแถวที่ 7 ของหมวดนั้นเอง (ไม่ใช้ระยะคงที่)
 *
 * ราคาที่ใช้ = "ระดับ 3" (ราคาขาย: สินเชื่อ Credit 30 วัน)
 * SKU ซ้ำกันหลายแถว → ใช้แถวที่ "วันที่อัปเดตราคาทุน" ล่าสุด
 *   (วันเท่ากัน → ดู "วันที่ตรวจสอบ" ล่าสุด → ยังเท่ากันอีก ใช้แถวที่อยู่ท้ายสุดในไฟล์)
 *
 * header จริงอยู่แถว 7 (index 6), ข้อมูลเริ่มแถว 8 (index 7)
 * ต้องใช้ SheetJS (window.XLSX) โหลดจาก CDN ก่อน
 * ========================================================================== */
window.CS = window.CS || {};
CS.convert = CS.convert || {};

CS.convert.priceXlsx = (function () {
  'use strict';

  const HEADER_ROW_INDEX = 6;     // แถว 7 แบบ 1-indexed
  const DATA_START_ROW_INDEX = 7; // แถว 8 แบบ 1-indexed

  /* ชื่อหัวคอลัมน์ (แถว 7) ที่ใช้หาตำแหน่ง — เทียบหลังตัดช่องว่างหัวท้าย */
  const HEADERS = {
    productId: 'Product ID',
    barcode: 'Barcode',
    category: 'Category',
    name: 'Product Name',
    price: 'ระดับ 3',                 // ราคาขาย: สินเชื่อ Credit (30วัน)
    updatedAt: 'วันที่อัปเดตราคาทุน',
    checkedAt: 'วันที่ตรวจสอบ',
  };
  const REQUIRED = ['productId', 'name', 'price'];

  function fromWorkbook(workbook) {
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
    return fromGrid(grid);
  }

  function fromGrid(grid) {
    const row3 = grid[2] || [];
    const header = grid[HEADER_ROW_INDEX] || [];
    const blockStarts = [];
    row3.forEach((v, idx) => { if (str(v) === 'หมวด') blockStarts.push(idx); });

    if (!blockStarts.length) {
      throw new Error('หาหัวข้อ "หมวด" ในไฟล์ไม่เจอ — ไฟล์นี้อาจไม่ใช่ฟอร์แมตที่รองรับ (Stock Online.xlsx)');
    }

    const bySku = new Map();
    let seq = 0;

    blockStarts.forEach((base, b) => {
      const end = b + 1 < blockStarts.length ? blockStarts[b + 1] : header.length;
      const col = findColumns(header, base, end);
      const missing = REQUIRED.filter((k) => col[k] === undefined);
      if (missing.length) {
        throw new Error(
          'หมวด "' + str(row3[base + 1]) + '" หาคอลัมน์ไม่เจอ: ' +
          missing.map((k) => '"' + HEADERS[k] + '"').join(', ') +
          ' — ตรวจชื่อหัวคอลัมน์แถวที่ 7 ใน Stock Online.xlsx'
        );
      }

      for (let r = DATA_START_ROW_INDEX; r < grid.length; r++) {
        const row = grid[r];
        if (!row) continue;
        const get = (k) => (col[k] === undefined ? '' : row[col[k]]);
        const productId = str(get('productId'));
        const barcode = str(get('barcode'));
        const name = str(get('name'));
        if (!productId && !barcode) continue;
        if (!name) continue;

        const sku = productId || barcode;
        const rec = {
          sku,
          barcode,
          name,
          category: str(get('category')),
          price: toNum(get('price')),
          updatedAt: toTime(get('updatedAt')),
          checkedAt: toTime(get('checkedAt')),
          seq: seq++,
        };
        const prev = bySku.get(sku);
        if (!prev || isNewer(rec, prev)) bySku.set(sku, rec);
      }
    });

    const rows = Array.from(bySku.values()).map((r) => ({
      sku: r.sku,
      barcode: r.barcode,
      name: r.name,
      category: r.category,
      price: r.price,
      updatedAt: r.updatedAt === -Infinity ? null : new Date(r.updatedAt).toISOString(),
    }));
    if (!rows.length) {
      throw new Error(
        'หาข้อมูลสินค้าในไฟล์นี้ไม่เจอ — โครงคอลัมน์อาจไม่ตรงกับที่ระบบรู้จัก (Stock Online.xlsx) ' +
        'ลองส่งออกไฟล์ใหม่แล้วอัปโหลดอีกครั้ง'
      );
    }
    return rows;
  }

  /** หาตำแหน่งคอลัมน์จากชื่อหัวคอลัมน์ภายในช่วงของหมวดนั้น (เจอตัวแรกใช้ตัวแรก) */
  function findColumns(header, start, end) {
    const col = {};
    for (let i = start; i < end; i++) {
      const h = str(header[i]);
      Object.keys(HEADERS).forEach((k) => {
        if (col[k] === undefined && h === HEADERS[k]) col[k] = i;
      });
    }
    return col;
  }

  /** a ใหม่กว่า b ไหม: วันที่อัปเดตราคาทุน → วันที่ตรวจสอบ → แถวที่อยู่ท้ายกว่าในไฟล์ */
  function isNewer(a, b) {
    if (a.updatedAt !== b.updatedAt) return a.updatedAt > b.updatedAt;
    if (a.checkedAt !== b.checkedAt) return a.checkedAt > b.checkedAt;
    return a.seq > b.seq;
  }

  /** แปลงวันที่จาก Excel (เลข serial / Date / ข้อความ) เป็นมิลลิวินาที — ไม่มีค่า = -Infinity */
  function toTime(v) {
    if (v === undefined || v === null || v === '') return -Infinity;
    if (v instanceof Date) return v.getTime();
    if (typeof v === 'number') return Math.round((v - 25569) * 86400000);
    const t = Date.parse(String(v));
    return Number.isFinite(t) ? t : -Infinity;
  }

  function toNum(v) {
    if (v === undefined || v === null || v === '') return null;
    const n = Number(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : null;
  }

  function str(v) {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  return { fromWorkbook, fromGrid };
})();
