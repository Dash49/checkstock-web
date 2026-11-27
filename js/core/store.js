/* ==========================================================================
 * core/store.js — เก็บสถานะของหน้าเว็บไว้ที่เดียว
 * ส่วน UI ทุกตัวอ่านจากที่นี่ และสมัครรับแจ้งเมื่อข้อมูลเปลี่ยน
 * ========================================================================== */
window.CS = window.CS || {};

CS.store = (function () {
  'use strict';

  const listeners = [];

  const state = {
    /* ข้อมูลดิบ: Shopee + stock หลัก + ราคา หลัก */
    raw: { shopee: null, stock: null, price: null },
    /* ที่มาของข้อมูล: 'mock' = ข้อมูลจำลอง, 'import' = ไฟล์ที่นำเข้า */
    origin: { shopee: 'mock', stock: 'mock', price: 'mock' },
    /* ผลการเทียบ */
    result: { rows: [], summary: null, meta: null },
    /* ประวัติการเช็ค (จำลองการเก็บย้อนหลัง) */
    history: [],
    /* ตัวกรองหน้าจอ */
    filters: { q: '', tags: new Set(), onlyProblems: false, onlyRestock: false, group: 'audit' },
    /* การเรียงตาราง */
    sort: { key: 'priority', dir: 'asc' },
    /* แถวที่เปิดดูรายละเอียดอยู่ */
    selectedKey: null,
    error: null,
  };

  function subscribe(fn) {
    listeners.push(fn);
    return () => {
      const i = listeners.indexOf(fn);
      if (i >= 0) listeners.splice(i, 1);
    };
  }

  function emit() {
    listeners.forEach((fn) => fn(state));
  }

  /** ตั้งข้อมูลฝั่งใดฝั่งหนึ่ง แล้วคำนวณใหม่ */
  function setSource(which, data, origin) {
    state.raw[which] = data;
    state.origin[which] = origin || 'import';
    recompute();
  }

  /** โหลดข้อมูลจำลองทั้งชุด */
  function loadMock() {
    state.raw.shopee = CS.mock.shopee;
    state.raw.stock = CS.mock.stock;
    state.raw.price = CS.mock.price;
    state.origin = { shopee: 'mock', stock: 'mock', price: 'mock' };
    recompute();
  }

  /** รันการเทียบใหม่ทั้งหมด */
  function recompute() {
    try {
      const shopee = CS.adapters.shopee.normalize(state.raw.shopee);
      const pos = CS.adapters.stockPrice.normalize(state.raw.stock, state.raw.price);
      state.result = CS.reconcile.run(shopee, pos);
      state.error = null;
      pushHistory();
    } catch (err) {
      state.error = err.message || String(err);
      state.result = { rows: [], summary: null, meta: null };
      console.error('[CheckStock] คำนวณไม่สำเร็จ:', err);
    }
    emit();
  }

  /** เก็บผลแต่ละรอบไว้ดูย้อนหลัง (ของจริงจะเก็บลงฐานข้อมูล) */
  function pushHistory() {
    const s = state.result.summary;
    if (!s) return;
    state.history.unshift({
      at: new Date().toISOString(),
      withErrors: s.withErrors,
      matchRate: s.matchRate,
    });
    state.history = state.history.slice(0, 30);
  }

  /* ---------- ตัวกรอง ---------- */
  function setQuery(q) { state.filters.q = q; emit(); }

  function toggleTag(key) {
    const set = state.filters.tags;
    if (set.has(key)) set.delete(key); else set.add(key);
    emit();
  }

  function clearTags() { state.filters.tags.clear(); emit(); }

  function setOnlyProblems(v) { state.filters.onlyProblems = !!v; emit(); }

  /** เฉพาะรายการที่ต้องเติมสต๊อก: Shopee เหลือ 0 แต่ "ควรจะเป็น" มากกว่า 0 (ร้านมีของให้เติม) */
  function setOnlyRestock(v) { state.filters.onlyRestock = !!v; emit(); }

  /** สลับหมวดที่แสดงในตาราง: audit / noSku / notListed */
  function setGroup(g) {
    if (!CS.GROUPS[g]) return;
    state.filters.group = g;
    state.filters.tags.clear();
    emit();
  }

  function setSort(key) {
    if (state.sort.key === key) {
      state.sort.dir = state.sort.dir === 'asc' ? 'desc' : 'asc';
    } else {
      state.sort.key = key;
      state.sort.dir = (key === 'skuMain' || key === 'skuShopee' ||
        key === 'nameMain' || key === 'nameShopee' || key === 'variation') ? 'asc' : 'desc';
    }
    emit();
  }

  function select(key) { state.selectedKey = key; emit(); }

  /** แถวที่ผ่านตัวกรองแล้ว พร้อมเรียงตามที่เลือก */
  function visibleRows() {
    const { q, tags, onlyProblems, onlyRestock, group } = state.filters;
    const needle = q.trim().toLowerCase();

    let rows = state.result.rows.filter((r) => {
      if (group && r.group !== group) return false;
      if (tags.size && !r.errors.some((e) => tags.has(e))) return false;
      if (onlyProblems && !r.errors.length) return false;
      if (onlyRestock && !needsRestock(r)) return false;
      if (!needle) return true;
      const hay = [
        r.sku.pos, r.sku.shopee, r.name.pos, r.name.shopee, r.variation,
        r.pos && r.pos.barcode,
        r.shopee && r.shopee.itemId, r.shopee && r.shopee.modelId,
      ].filter(Boolean).join(' ').toLowerCase();
      return hay.indexOf(needle) !== -1;
    });

    const { key, dir } = state.sort;
    const mul = dir === 'asc' ? 1 : -1;
    if (key !== 'priority') {
      rows = rows.slice().sort((a, b) => {
        const va = sortValue(a, key);
        const vb = sortValue(b, key);
        if (typeof va === 'string' || typeof vb === 'string') {
          return String(va).localeCompare(String(vb), 'th') * mul;
        }
        return ((va === null ? -Infinity : va) - (vb === null ? -Infinity : vb)) * mul;
      });
    }
    return rows;
  }

  /** ต้องเติมสต๊อก = Shopee เหลือ 0 และ ควรจะเป็น (สต๊อกหลัก ÷ 3 ปัดลง) มากกว่า 0 */
  function needsRestock(r) {
    return r.qty.shopee === 0 && r.qty.posCompare !== null &&
      r.qty.posCompare !== undefined && r.qty.posCompare > 0;
  }

  function sortValue(row, key) {
    switch (key) {
      case 'skuMain':     return row.sku.pos || '';
      case 'skuShopee':   return row.sku.shopee || '';
      case 'nameMain':    return row.name.pos || '';
      case 'nameShopee':  return row.name.shopee || '';
      case 'variation':   return row.variation || '';
      case 'qtyMain':     return row.qty.pos;
      case 'qtyShopee':   return row.qty.shopee;
      case 'qtyTarget':   return row.qty.posCompare;
      case 'priceMain':   return row.price.pos || 0;
      case 'priceShopee': return row.price.shopee || 0;
      case 'errors':      return row.errors.length;
      default:            return 0;
    }
  }

  function selectedRow() {
    if (!state.selectedKey) return null;
    return state.result.rows.find((r) => r.key === state.selectedKey) || null;
  }

  return {
    state, subscribe, emit,
    loadMock, setSource, recompute,
    setQuery, toggleTag, clearTags, setOnlyProblems, setOnlyRestock, setGroup, setSort,
    select, selectedRow, visibleRows, needsRestock,
  };
})();
