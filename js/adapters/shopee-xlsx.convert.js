/* ==========================================================================
 * adapters/shopee-xlsx.convert.js
 * แปลงไฟล์ export "ปรับปรุงสต็อกแบบกลุ่ม" จาก Shopee Seller Centre (.xlsx)
 * ให้เป็น JSON โครงเดียวกับ data/shopee_sample.json (พร้อมส่งต่อให้
 * CS.adapters.shopee.normalize ใช้ได้เลย)
 *
 * คอลัมน์ในไฟล์: ชื่อสินค้า / ชื่อตัวเลือกสินค้า / Parent SKU / เลข SKU / ราคา / คลัง
 * แถวข้อมูลเริ่มหลัง header 2 แถว (แถว header + แถว "จำเป็นต้องกรอก")
 * ต้องใช้ SheetJS (window.XLSX) โหลดจาก CDN ก่อน
 * ========================================================================== */
window.CS = window.CS || {};
CS.convert = CS.convert || {};

CS.convert.shopeeXlsx = (function () {
  'use strict';

  function fromWorkbook(workbook) {
    const sheet = workbook.Sheets[workbook.SheetNames[0]];
    const grid = XLSX.utils.sheet_to_json(sheet, { header: 1, defval: '', raw: true });
    return fromGrid(grid);
  }

  function fromGrid(grid) {
    const headerIdx = grid.findIndex((r) => str(r[0]) === 'ชื่อสินค้า');
    if (headerIdx === -1) {
      throw new Error('หา header แถว "ชื่อสินค้า" ไม่เจอ — ไฟล์นี้อาจไม่ใช่ฟอร์แมตที่รองรับ');
    }
    const dataRows = grid.slice(headerIdx + 2); // ข้าม header + แถว "จำเป็นต้องกรอก"

    const itemsByName = new Map();
    const order = [];

    dataRows.forEach((row) => {
      const productName = str(row[0]);
      const variationName = str(row[1]);
      const parentSku = str(row[2]);
      const variationSku = str(row[3]);
      const price = row[4];
      const stock = row[5];

      if (!productName) return;
      if (price === '' && stock === '' && !variationSku && !parentSku) return; // แถวว่าง/หมายเหตุ

      if (!itemsByName.has(productName)) {
        itemsByName.set(productName, { item_name: productName, item_sku: parentSku, models: [] });
        order.push(productName);
      }
      const entry = itemsByName.get(productName);
      entry.models.push({
        model_name: variationName,
        model_sku: variationSku,
        price: toNum(price),
        stock: toNum(stock),
      });
      if (parentSku && !entry.item_sku) entry.item_sku = parentSku;
    });

    const linkedWarehouse = (window.CS && CS.config && CS.config.linkedWarehouse) || 'WH-MAIN';
    const itemsOut = [];
    let nextItemId = 1;

    order.forEach((name) => {
      const entry = itemsByName.get(name);
      const hasVariant = entry.models.length > 1 || entry.models.some((m) => m.model_name);
      const itemId = nextItemId++;

      const modelsOut = [];
      let nextModelId = 1;
      entry.models.forEach((m) => {
        const modelId = hasVariant ? nextModelId++ : 0;
        const modelSku = m.model_sku || (!hasVariant ? entry.item_sku : '');
        modelsOut.push({
          model_id: modelId,
          model_sku: modelSku,
          model_name: m.model_name,
          price_info: { current_price: m.price, original_price: m.price },
          stock_info_v2: {
            summary_info: { total_available_stock: m.stock, total_reserved_stock: 0 },
            seller_stock: [{ location_id: linkedWarehouse, stock: m.stock }],
            shopee_stock: [],
          },
        });
      });

      itemsOut.push({
        item_id: itemId,
        item_sku: hasVariant ? '' : entry.item_sku,
        item_name: entry.item_name,
        item_status: 'NORMAL',
        has_model: hasVariant,
        update_time: Math.floor(Date.now() / 1000),
        models: modelsOut,
      });
    });

    if (!itemsOut.length) {
      throw new Error(
        'หาข้อมูลสินค้าในไฟล์นี้ไม่เจอ — โครงคอลัมน์อาจไม่ตรงกับที่ระบบรู้จัก (export "ปรับปรุงสต็อกแบบกลุ่ม" จาก Seller Centre) ' +
        'ลองส่งออกไฟล์ใหม่แล้วอัปโหลดอีกครั้ง'
      );
    }

    return {
      shop_id: 0,
      shop_name: 'ร้านค้า (นำเข้าจาก Seller Centre)',
      fetched_at: new Date().toISOString(),
      region: 'TH',
      items: itemsOut,
      orders: [],
    };
  }

  function toNum(v) {
    if (v === undefined || v === null || v === '') return 0;
    const n = Number(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  function str(v) {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  return { fromWorkbook, fromGrid };
})();
