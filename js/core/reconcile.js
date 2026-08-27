/* ==========================================================================
 * core/reconcile.js — เครื่องมือเทียบสต็อก (หัวใจของระบบ)
 *
 * รับข้อมูลรูปแบบกลางสองฝั่ง (Shopee / stock หลัก) แล้วจับคู่กันด้วย SKU
 * (หรือบาร์โค้ดถ้า SKU ไม่ตรง) จากนั้นเทียบค่าดิบ 4 อย่างตรง ๆ ระหว่างสองฝั่ง:
 * ชื่อ, SKU, จำนวน, ราคา — ค่าไหนไม่ตรงก็ติดป้ายปัญหาไว้ (ติดได้หลายป้ายพร้อมกัน)
 * ไม่ยุ่งกับ DOM เลย — ทดสอบแยกได้ และย้ายไปรันฝั่งเซิร์ฟเวอร์ได้ทันที
 * ========================================================================== */
window.CS = window.CS || {};

CS.reconcile = (function () {
  'use strict';

  const norm = (v) => CS.fmt.normSku(v);

  /**
   * @param {Object} shopee ผลจาก CS.adapters.shopee.normalize
   * @param {Object} pos    ผลจาก CS.adapters.stockPrice.normalize
   * @returns {{rows:Array, summary:Object, meta:Object}}
   */
  function run(shopee, pos) {
    const dupShopee = countDuplicates(shopee.rows.map((r) => r.sku));
    const dupPos = countDuplicates(pos.rows.map((r) => r.sku));
    const posBySku = indexUnique(pos.rows, (r) => norm(r.sku));
    const posByBarcode = indexUnique(pos.rows, (r) => norm(r.barcode));

    const usedPosIds = new Set();
    const rows = [];

    /* ---------- เดินทีละรายการฝั่ง Shopee ---------- */
    shopee.rows.forEach((sh) => {
      let posRow = null;
      let matchedBy = 'none';

      if (sh.sku) {
        const k = norm(sh.sku);
        if (dupShopee[k] > 1 || dupPos[k] > 1) {
          matchedBy = 'duplicate';
        } else if (posBySku.has(k)) {
          posRow = posBySku.get(k);
          matchedBy = 'sku';
        } else if (posByBarcode.has(k)) {
          posRow = posByBarcode.get(k);
          matchedBy = 'barcode';
        }
      }

      if (posRow) usedPosIds.add(posRow.posProductId);
      rows.push(buildRow(sh, posRow, matchedBy));
    });

    /* ---------- รายการฝั่ง stock หลัก ที่ไม่มีคู่ ---------- */
    pos.rows.forEach((p) => {
      if (usedPosIds.has(p.posProductId)) return;
      rows.push(buildPosOnlyRow(p));
    });

    rows.sort(byPriority);
    return { rows, summary: summarize(rows), meta: buildMeta(shopee, pos, rows) };
  }

  /* ------------------------------------------------------------------ */
  /* สร้างผลการเทียบหนึ่งแถว                                             */
  /* ------------------------------------------------------------------ */
  function buildRow(sh, posRow, matchedBy) {
    const shSku = sh.sku || '';
    const posSku = posRow ? (posRow.sku || '') : '';
    const shName = sh.displayName || '';
    const posName = posRow ? (posRow.name || '') : '';
    const shQty = sh.availableForCompare;
    const posQty = posRow ? posRow.onHand : null;
    const shPrice = sh.price || 0;
    const posPrice = posRow ? (posRow.price || 0) : 0;

    const errors = new Set();
    if (matchedBy === 'duplicate') errors.add('DUP_SKU');
    if (!shSku) errors.add('NO_SKU');

    if (!posRow) {
      errors.add('MISSING_IN_STOCK');
    } else {
      if (!posSku) errors.add('NO_SKU');
      if (shSku && posSku && shSku.trim() !== posSku.trim()) errors.add('SKU_MISMATCH');
      if (shName.trim() !== posName.trim()) errors.add('NAME_MISMATCH');
      if (shQty !== null && posQty !== null && shQty !== posQty) errors.add('QTY_MISMATCH');
      if (shPrice && posPrice && shPrice !== posPrice) errors.add('PRICE_MISMATCH');
    }

    return {
      key: sh.key,
      matchedBy,
      unit: (posRow && posRow.unit) || 'ชิ้น',
      name: { shopee: shName || null, pos: posRow ? (posName || null) : null },
      sku: { shopee: shSku || null, pos: posRow ? (posSku || null) : null },
      qty: { shopee: shQty, pos: posQty },
      price: { shopee: shPrice || null, pos: posRow ? (posPrice || null) : null },
      shopee: sh,
      pos: posRow,
      errors: sortErrors(errors),
    };
  }

  /** รายการที่มีเฉพาะฝั่ง stock หลัก */
  function buildPosOnlyRow(p) {
    const errors = new Set(['MISSING_IN_SHOPEE']);
    if (!p.sku) errors.add('NO_SKU');

    return {
      key: 'pos:' + p.posProductId,
      matchedBy: 'none',
      unit: p.unit || 'ชิ้น',
      name: { shopee: null, pos: p.name || null },
      sku: { shopee: null, pos: p.sku || null },
      qty: { shopee: null, pos: p.onHand },
      price: { shopee: null, pos: p.price || null },
      shopee: null,
      pos: p,
      errors: sortErrors(errors),
    };
  }

  function sortErrors(set) {
    return CS.TAG_ORDER.filter((k) => set.has(k));
  }

  /* ------------------------------------------------------------------ */
  /* สรุปภาพรวม                                                          */
  /* ------------------------------------------------------------------ */
  function summarize(rows) {
    const counts = {};
    CS.TAG_ORDER.forEach((k) => { counts[k] = 0; });

    let matched = 0;
    rows.forEach((r) => {
      r.errors.forEach((k) => { counts[k] = (counts[k] || 0) + 1; });
      if (!r.errors.length) matched++;
    });

    return {
      total: rows.length,
      matched,
      withErrors: rows.length - matched,
      counts,
      matchRate: rows.length ? matched / rows.length : 0,
    };
  }

  function buildMeta(shopee, pos, rows) {
    return {
      shopName: shopee.shopName,
      shopId: shopee.shopId,
      posSystem: pos.system,
      shopeeFetchedAt: shopee.fetchedAt,
      posFetchedAt: pos.fetchedAt,
      snapshotAt: new Date().toISOString(),
      /* ห่างกันกี่นาที — ถ้าห่างมากตัวเลขจะเพี้ยนเอง */
      skewMinutes: Math.abs(
        new Date(shopee.fetchedAt).getTime() - new Date(pos.fetchedAt).getTime()
      ) / 60000,
      shopeeRows: shopee.rows.length,
      shopeeSkipped: shopee.skipped.length,
      posRows: pos.rows.length,
      linkedWarehouse: CS.config.linkedWarehouse,
      resultRows: rows.length,
    };
  }

  /* ------------------------------------------------------------------ */
  /* ตัวช่วย                                                             */
  /* ------------------------------------------------------------------ */
  function countDuplicates(list) {
    const c = {};
    list.forEach((v) => {
      const k = norm(v);
      if (!k) return;
      c[k] = (c[k] || 0) + 1;
    });
    return c;
  }

  /** ทำ index เฉพาะคีย์ที่ไม่ซ้ำ — คีย์ซ้ำถือว่าใช้ไม่ได้ */
  function indexUnique(rows, keyFn) {
    const seen = new Map();
    const dup = new Set();
    rows.forEach((r) => {
      const k = keyFn(r);
      if (!k) return;
      if (seen.has(k)) dup.add(k);
      else seen.set(k, r);
    });
    dup.forEach((k) => seen.delete(k));
    return seen;
  }

  /** เรียงให้รายการที่มีปัญหาเยอะ/รุนแรงอยู่บนสุด รายการที่ตรงกันสมบูรณ์อยู่ล่างสุด */
  function byPriority(a, b) {
    if (a.errors.length !== b.errors.length) return b.errors.length - a.errors.length;
    const oa = a.errors.length ? CS.TAGS[a.errors[0]].order : Infinity;
    const ob = b.errors.length ? CS.TAGS[b.errors[0]].order : Infinity;
    return oa - ob;
  }

  return { run };
})();
