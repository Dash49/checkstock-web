/* ==========================================================================
 * ui/kpi.js — การ์ดตัวเลขสรุปด้านบน
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.kpi = (function () {
  'use strict';

  let root;

  function mount(el) {
    root = el;
    CS.store.subscribe(render);
  }

  function render(state) {
    const s = state.result.summary;
    if (!s) { root.innerHTML = ''; return; }
    const f = CS.fmt;
    const pct = Math.round(s.matchRate * 100);

    const tiles = [
      {
        label: 'ทั้งหมด',
        value: f.int(s.total),
        foot: 'รายการตรวจร้าน (ไม่รวมหมวดที่แยกไว้)',
        tone: 'accent',
      },
      {
        label: 'ตรงกันสมบูรณ์',
        value: pct + '%',
        foot: f.int(s.matched) + ' รายการ',
        // นับรายการที่ถูกต้อง จึงเป็นสีเขียวเสมอ ส่วนสัญญาณว่ามีปัญหาดูที่การ์ด "มีปัญหา" (#2)
        tone: 'ok',
      },
      {
        label: 'มีปัญหา',
        value: f.int(s.withErrors),
        foot: 'อย่างน้อยหนึ่งป้าย',
        tone: s.withErrors > 0 ? 'warn' : 'ok',
      },
      {
        label: 'ไม่มีใน stock หลัก',
        value: f.int(s.counts.MISSING_IN_STOCK),
        foot: 'ขายบน Shopee แต่ไม่พบในคลัง',
        tone: s.counts.MISSING_IN_STOCK > 0 ? 'bad' : 'ok',
      },
      {
        label: 'จำนวนไม่ตรงกัน',
        value: f.int(s.counts.QTY_MISMATCH),
        foot: 'รายการ',
        tone: s.counts.QTY_MISMATCH > 0 ? 'warn' : 'ok',
      },
      {
        label: 'ราคาไม่ตรงกัน',
        value: f.int(s.counts.PRICE_MISMATCH),
        foot: 'รายการ',
        tone: s.counts.PRICE_MISMATCH > 0 ? 'warn' : 'ok',
      },
    ];

    root.innerHTML = tiles.map((t) => `
      <div class="kpi" data-tone="${t.tone}">
        <span class="kpi__label">${f.esc(t.label)}</span>
        <span class="kpi__value">${f.esc(t.value)}</span>
        <span class="kpi__foot">${f.esc(t.foot)}</span>
      </div>
    `).join('');
  }

  return { mount };
})();
