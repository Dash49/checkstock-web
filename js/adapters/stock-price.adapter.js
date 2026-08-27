/* ==========================================================================
 * adapters/stock-price.adapter.js
 * รวมไฟล์ "stock หลัก" (จำนวนคงเหลือ) + "ราคา หลัก" (ราคาขาย) เข้าด้วยกัน
 * ด้วย SKU แล้วแปลงเป็นรูปแบบกลางแบบเดียวกับ CS.adapters.pos
 *
 * ทั้งสองไฟล์แยกกันได้ — ยังไม่มีไฟล์ใดไฟล์หนึ่งก็ทำงานได้ (อีกฝั่งใช้ค่าว่าง/0)
 * ไม่มีตาราง SKU กลางอีกต่อไป — จับคู่กับ Shopee ด้วย SKU ตรงตัวโดยตรง
 * (ดูลำดับการจับคู่ที่ js/core/reconcile.js — ทำงานได้แม้ mapping ว่างเปล่า)
 * ========================================================================== */
window.CS = window.CS || {};
CS.adapters = CS.adapters || {};

CS.adapters.stockPrice = (function () {
  'use strict';

  const STOCK_ALIASES = {
    sku: ['sku', 'product_id', 'pos_product_id', 'id', 'code', 'รหัสสินค้า', 'Product ID'],
    barcode: ['barcode', 'ean', 'บาร์โค้ด'],
    qty: ['qty_on_hand', 'on_hand', 'stock', 'quantity', 'qty', 'จำนวนคงเหลือ', 'Promaxx'],
    unit: ['unit', 'uom', 'หน่วย'],
  };

  const PRICE_ALIASES = {
    sku: ['sku', 'product_id', 'id', 'code', 'รหัสสินค้า', 'Product ID'],
    barcode: ['barcode', 'ean', 'บาร์โค้ด'],
    name: ['name', 'product_name', 'ชื่อสินค้า', 'Product Name', 'รายการ'],
    category: ['category', 'หมวดหมู่', 'Category'],
    price: ['price', 'price_online', 'sale_price', 'ราคาขาย', 'ราคา'],
  };

  /**
   * @param {Array} stockRaw  array ของแถวจากไฟล์ "stock หลัก" (อาจว่าง)
   * @param {Array} priceRaw  array ของแถวจากไฟล์ "ราคา หลัก" (อาจว่าง)
   * @returns {{source:string, system:string, fetchedAt:string, warehouses:Array, rows:Array}}
   */
  function normalize(stockRaw, priceRaw) {
    const stockRows = toArray(stockRaw);
    const priceRows = toArray(priceRaw);
    const linked = CS.config.linkedWarehouse;

    const bySku = new Map();
    const order = [];

    stockRows.forEach((r) => {
      const sku = str(pick(r, STOCK_ALIASES, 'sku'));
      if (!sku) return;
      if (!bySku.has(sku)) { bySku.set(sku, blank(sku)); order.push(sku); }
      const rec = bySku.get(sku);
      rec.barcode = rec.barcode || str(pick(r, STOCK_ALIASES, 'barcode'));
      rec.unit = str(pick(r, STOCK_ALIASES, 'unit')) || rec.unit;
      rec.onHand += num(pick(r, STOCK_ALIASES, 'qty'));
      rec.hasStock = true;
    });

    priceRows.forEach((r) => {
      const sku = str(pick(r, PRICE_ALIASES, 'sku'));
      if (!sku) return;
      if (!bySku.has(sku)) { bySku.set(sku, blank(sku)); order.push(sku); }
      const rec = bySku.get(sku);
      rec.barcode = rec.barcode || str(pick(r, PRICE_ALIASES, 'barcode'));
      rec.name = str(pick(r, PRICE_ALIASES, 'name')) || rec.name;
      rec.category = str(pick(r, PRICE_ALIASES, 'category')) || rec.category;
      const price = num(pick(r, PRICE_ALIASES, 'price'));
      if (price) rec.price = price;
      rec.hasPrice = true;
    });

    const rows = order.map((sku) => {
      const rec = bySku.get(sku);
      rec.available = Math.max(0, rec.onHand - rec.reserved);
      return rec;
    });

    return {
      source: 'stockPrice',
      system: 'stock หลัก + ราคา หลัก',
      fetchedAt: new Date().toISOString(),
      warehouses: [{ warehouse_id: linked, name: linked }],
      rows,
    };
  }

  function blank(sku) {
    return {
      posProductId: sku,
      sku,
      barcode: '',
      name: '',
      category: '',
      unit: 'ชิ้น',
      cost: 0,
      price: 0,
      onHand: 0,
      reserved: 0,
      available: 0,
      otherWarehouses: [],
      totalAllWarehouses: 0,
      updatedAt: null,
      hasStock: false,
      hasPrice: false,
    };
  }

  function toArray(raw) {
    if (Array.isArray(raw)) return raw;
    if (raw && Array.isArray(raw.rows)) return raw.rows;
    return [];
  }

  function pick(obj, aliasMap, field) {
    const names = aliasMap[field] || [field];
    for (const n of names) {
      if (obj[n] !== undefined && obj[n] !== '') return obj[n];
    }
    if (obj[field] !== undefined) return obj[field];
    return undefined;
  }

  function num(v) {
    if (v === undefined || v === null || v === '') return 0;
    const n = Number(String(v).replace(/,/g, ''));
    return Number.isFinite(n) ? n : 0;
  }

  function str(v) {
    return v === undefined || v === null ? '' : String(v).trim();
  }

  return { normalize };
})();
