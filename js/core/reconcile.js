/* ==========================================================================
 * core/reconcile.js — เครื่องมือเทียบสต็อก (หัวใจของระบบ)
 *
 * รับข้อมูลรูปแบบกลางสองฝั่ง (Shopee / stock หลัก) แล้วจับคู่กันด้วย SKU
 * (หรือบาร์โค้ดถ้า SKU ไม่ตรง) จากนั้นเทียบ SKU, จำนวน, ราคา ระหว่างสองฝั่ง
 * ค่าไหนไม่ตรงก็ติดป้ายปัญหาไว้ (ติดได้หลายป้ายพร้อมกัน)
 *   - จำนวน: floor(จำนวนหลัก ÷ 3) ต้องเท่ากับสต๊อก Shopee
 *   - ราคา : ต่างกันน้อยกว่า 1 บาท = ตรงกัน / ตั้งแต่ 1 บาทขึ้นไป = ไม่ตรง
 *   - ชื่อ : แสดงให้เทียบด้วยตาเท่านั้น ไม่นำมาคำนวณ
 * แต่ละแถวมี group: audit (ตรวจร้าน) / noSku (Shopee ไม่มี SKU) /
 * notListed (มีในสต๊อกหลักแต่ไม่มีใน Shopee) — สรุปตัวเลขคิดเฉพาะ audit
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
    const shName = sh.itemName || sh.displayName || '';
    const posName = posRow ? (posRow.name || '') : '';
    const shQty = sh.availableForCompare;
    const posQty = posRow ? posRow.onHand : null;
    const posQtyCompare = dividedQty(posQty);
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
      if (shQty !== null && posQtyCompare !== null && shQty !== posQtyCompare) errors.add('QTY_MISMATCH');
      if (shPrice && posPrice && !priceMatches(shPrice, posPrice)) errors.add('PRICE_MISMATCH');
    }

    return {
      key: sh.key,
      /* Shopee ไม่มี SKU = สินค้ายกเลิกขาย / ยังไม่วางขาย → แยกหมวด ไม่คิดสัดส่วน */
      group: shSku ? 'audit' : 'noSku',
      matchedBy,
      unit: (posRow && posRow.unit) || 'ชิ้น',
      name: { shopee: shName || null, pos: posRow ? (posName || null) : null },
      variation: sh.modelName || null,
      sku: { shopee: shSku || null, pos: posRow ? (posSku || null) : null },
      qty: { shopee: shQty, pos: posQty, posCompare: posQtyCompare },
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
      /* มีในสต๊อกหลักแต่ไม่มีใน Shopee = สินค้ายังไม่ลงขาย → แยกหมวด ไม่คิดสัดส่วน */
      group: 'notListed',
      matchedBy: 'none',
      unit: p.unit || 'ชิ้น',
      name: { shopee: null, pos: p.name || null },
      variation: null,
      sku: { shopee: null, pos: p.sku || null },
      qty: { shopee: null, pos: p.onHand, posCompare: dividedQty(p.onHand) },
      price: { shopee: null, pos: p.price || null },
      shopee: null,
      pos: p,
      errors: sortErrors(errors),
    };
  }

  function sortErrors(set) {
    return CS.TAG_ORDER.filter((k) => set.has(k));
  }

  /** จำนวนหลักที่ใช้เทียบ = floor(จำนวนหลัก ÷ qtyDivisor) */
  function dividedQty(qty) {
    if (qty === null || qty === undefined) return null;
    const d = CS.config.qtyDivisor || 1;
    return Math.floor(qty / d);
  }

  /** ราคาต่างกันน้อยกว่า priceTolerance บาท = ตรงกัน (เทียบเป็นสตางค์ กันทศนิยมเพี้ยน) */
  function priceMatches(a, b) {
    const diffSatang = Math.round(Math.abs(a - b) * 100);
    const tolSatang = Math.round((CS.config.priceTolerance || 0) * 100);
    return diffSatang < tolSatang;
  }

  /* ------------------------------------------------------------------ */
  /* สรุปภาพรวม                                                          */
  /* ------------------------------------------------------------------ */
  function summarize(allRows) {
    const counts = {};
    CS.TAG_ORDER.forEach((k) => { counts[k] = 0; });
    const groups = {};
    CS.GROUP_ORDER.forEach((g) => { groups[g] = 0; });
    allRows.forEach((r) => { groups[r.group] = (groups[r.group] || 0) + 1; });

    /* ตัวเลขสรุปและสัดส่วน คิดเฉพาะหมวด "ตรวจร้าน" */
    const rows = allRows.filter((r) => r.group === 'audit');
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
      groups,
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
