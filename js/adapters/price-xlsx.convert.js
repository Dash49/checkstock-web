/* ==========================================================================
 * adapters/price-xlsx.convert.js
 * แปลงไฟล์ "ราคา หลัก" (Stock Online.xlsx) ให้เป็น array ของ {sku,name,category,price}
 *
 * ไฟล์นี้มีตารางย่อยหลายหมวดวางเรียงข้างกันในชีตเดียว แต่ละหมวดกว้างไม่เท่ากัน
 * (บางหมวดมีคอลัมน์แทรกเพิ่ม) จึงต้องหาตำแหน่งเริ่มต้นแต่ละหมวดจากคำว่า "หมวด"
 * ในแถวที่ 3 จริง ๆ แทนการคำนวณระยะคงที่
 *
 * โครงคอลัมน์ในแต่ละหมวด (นับจากคอลัมน์แรกของหมวด = 0):
 *   0 สถานะสินค้า  1 Product ID  2 Barcode  3 Category  4 ชื่อกลุ่มย่อย 1
 *   5 Product Name 6 Uom ... 18 ระดับ 2 (ราคาขายออนไลน์ Shopee/Tiktok)
 * header จริงอยู่แถว 7 (index 6), ข้อมูลเริ่มแถว 8 (index 7)
 *
 * ต้องใช้ SheetJS (window.XLSX) โหลดจาก CDN ก่อน
 * ========================================================================== */
window.CS = window.CS || {};
CS.convert = CS.convert || {};

CS.convert.priceXlsx = (function () {
  'use strict';

  const OFFSET = { productId: 1, barcode: 2, category: 3, name: 5, priceS: 18 };
  const DATA_START_ROW_INDEX = 7; // แถว 8 แบบ 1-indexed

  function fromWorkbook(workbook) {
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
    return fromGrid(grid);
  }

  function fromGrid(grid) {
    const row3 = grid[2] || [];
    const blockStarts = [];
    row3.forEach((v, idx) => { if (str(v) === 'หมวด') blockStarts.push(idx); });

    if (!blockStarts.length) {
      throw new Error('หาหัวข้อ "หมวด" ในไฟล์ไม่เจอ — ไฟล์นี้อาจไม่ใช่ฟอร์แมตที่รองรับ (Stock Online.xlsx)');
    }

    const bySku = new Map();

    blockStarts.forEach((base) => {
      for (let r = DATA_START_ROW_INDEX; r < grid.length; r++) {
        const row = grid[r];
        if (!row) continue;
        const productId = str(row[base + OFFSET.productId]);
        const barcode = str(row[base + OFFSET.barcode]);
        const name = str(row[base + OFFSET.name]);
        if (!productId && !barcode) continue;
        if (!name) continue;
        const sku = productId || barcode;
        const price = toNum(row[base + OFFSET.priceS]);
        const category = str(row[base + OFFSET.category]);
        bySku.set(sku, { sku, barcode, name, category, price });
      }
    });

    const rows = Array.from(bySku.values());
    if (!rows.length) {
      throw new Error(
        'หาข้อมูลสินค้าในไฟล์นี้ไม่เจอ — โครงคอลัมน์อาจไม่ตรงกับที่ระบบรู้จัก (Stock Online.xlsx) ' +
        'ลองส่งออกไฟล์ใหม่แล้วอัปโหลดอีกครั้ง'
      );
    }
    return rows;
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
