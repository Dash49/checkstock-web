/* ==========================================================================
 * ui/filters.js — ช่องค้นหา ปุ่มกรองตามสถานะ และสวิตช์ "เฉพาะที่มีปัญหา"
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.filters = (function () {
  'use strict';

  let els;

  function mount(refs) {
    els = refs;

    let t;
    els.search.addEventListener('input', (e) => {
      clearTimeout(t);
      const v = e.target.value;
      t = setTimeout(() => CS.store.setQuery(v), 120);
    });

    els.chipset.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip-toggle');
      if (btn) CS.store.toggleTag(btn.dataset.tag);
    });

    els.onlyProblems.addEventListener('change', (e) => {
      CS.store.setOnlyProblems(e.target.checked);
    });

    els.clear.addEventListener('click', () => {
      els.search.value = '';
      els.onlyProblems.checked = false;
      CS.store.state.filters.q = '';
      CS.store.state.filters.onlyProblems = false;
      CS.store.clearTags();
    });

    CS.store.subscribe(render);
  }

  function render(state) {
    const s = state.result.summary;
    const f = CS.fmt;
    if (!s) { els.chipset.innerHTML = ''; return; }

    els.chipset.innerHTML = CS.TAG_ORDER.map((k) => {
      const def = CS.TAGS[k];
      const n = s.counts[k] || 0;
      if (!n) return '';
      const on = state.filters.tags.has(k);
      return `
        <button type="button" class="chip-toggle" data-tag="${k}"
                aria-pressed="${on}" title="${f.esc(def.desc)}">
          <span class="legend__dot" data-tone="${def.tone}"></span>
          ${f.esc(def.label)}
          <span class="chip-toggle__n">${f.int(n)}</span>
        </button>`;
    }).join('');

    const active = state.filters.tags.size || state.filters.q || state.filters.onlyProblems;
    els.clear.hidden = !active;
  }

  return { mount };
})();
