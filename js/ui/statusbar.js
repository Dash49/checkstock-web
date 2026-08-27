/* ==========================================================================
 * ui/statusbar.js — แถบกระจายสถานะ + คำอธิบายสี
 * คลิกที่ช่วงใดช่วงหนึ่งเพื่อกรองตารางตามสถานะนั้น
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.statusbar = (function () {
  'use strict';

  let barEl, legendEl;

  function mount(bar, legend) {
    barEl = bar;
    legendEl = legend;

    barEl.addEventListener('click', (e) => {
      const seg = e.target.closest('[data-tag]');
      if (seg) CS.store.toggleTag(seg.dataset.tag);
    });
    legendEl.addEventListener('click', (e) => {
      const item = e.target.closest('[data-tag]');
      if (item) CS.store.toggleTag(item.dataset.tag);
    });

    CS.store.subscribe(render);
  }

  function render(state) {
    const s = state.result.summary;
    if (!s) { barEl.innerHTML = ''; legendEl.innerHTML = ''; return; }

    const f = CS.fmt;
    const total = s.total || 1;
    const present = CS.TAG_ORDER
      .map((k) => ({ def: CS.TAGS[k], n: s.counts[k] || 0 }))
      .filter((x) => x.n > 0);

    barEl.innerHTML = present.map((x) => `
      <div class="statusbar__seg"
           data-tone="${x.def.tone}"
           data-tag="${x.def.key}"
           style="flex: ${x.n} 0 0"
           role="button" tabindex="0"
           title="${f.esc(x.def.label)} · ${x.n} รายการ (${Math.round(x.n / total * 100)}%)"></div>
    `).join('');

    legendEl.innerHTML = present.map((x) => `
      <span class="legend__item" data-tag="${x.def.key}" role="button" tabindex="0"
            title="${f.esc(x.def.desc)}">
        <span class="legend__dot" data-tone="${x.def.tone}"></span>
        ${f.esc(x.def.label)}
        <span class="legend__count">${f.int(x.n)}</span>
      </span>
    `).join('');
  }

  return { mount };
})();
