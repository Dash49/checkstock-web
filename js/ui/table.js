/* ==========================================================================
 * ui/table.js — ตารางผลการเทียบ
 * คลิกหัวคอลัมน์เพื่อเรียง คลิกแถวเพื่อดูรายละเอียด
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.table = (function () {
  'use strict';

  const COLUMNS = [
    { key: 'skuMain',     label: 'SKU หลัก',      cls: 'mono-cell', sortable: true },
    { key: 'skuShopee',   label: 'SKU Shopee',    cls: 'mono-cell', sortable: true },
    { key: 'nameMain',    label: 'ชื่อ หลัก',      cls: 'name-cell', sortable: true },
    { key: 'nameShopee',  label: 'ชื่อ Shopee',    cls: 'name-cell', sortable: true },
    { key: 'qtyMain',     label: 'จำนวน หลัก',    cls: 'right num', sortable: true },
    { key: 'qtyShopee',   label: 'จำนวน Shopee',  cls: 'right num', sortable: true },
    { key: 'priceMain',   label: 'ราคา หลัก',     cls: 'right num', sortable: true },
    { key: 'priceShopee', label: 'ราคา Shopee',   cls: 'right num', sortable: true },
    { key: 'errors',      label: 'ปัญหา',          cls: '',          sortable: true },
  ];

  let headEl, bodyEl, countEl;

  function mount(refs) {
    headEl = refs.head;
    bodyEl = refs.body;
    countEl = refs.count;

    headEl.addEventListener('click', (e) => {
      const th = e.target.closest('th.sortable');
      if (th) CS.store.setSort(th.dataset.key);
    });

    bodyEl.addEventListener('click', (e) => {
      const tr = e.target.closest('tr[data-key]');
      if (tr) CS.store.select(tr.dataset.key);
    });

    bodyEl.addEventListener('keydown', (e) => {
      if (e.key !== 'Enter' && e.key !== ' ') return;
      const tr = e.target.closest('tr[data-key]');
      if (tr) { e.preventDefault(); CS.store.select(tr.dataset.key); }
    });

    CS.store.subscribe(render);
  }

  function render(state) {
    renderHead(state);
    const rows = CS.store.visibleRows();
    countEl.textContent = rows.length === state.result.rows.length
      ? `${CS.fmt.int(rows.length)} รายการ`
      : `${CS.fmt.int(rows.length)} จาก ${CS.fmt.int(state.result.rows.length)} รายการ`;

    if (!rows.length) {
      bodyEl.innerHTML = `<tr><td colspan="${COLUMNS.length}"><div class="empty">
        ${state.error ? CS.fmt.esc(state.error) : 'ไม่พบรายการที่ตรงกับตัวกรอง'}
      </div></td></tr>`;
      return;
    }

    bodyEl.innerHTML = rows.map((r) => rowHtml(r, state.selectedKey)).join('');
  }

  function renderHead(state) {
    const { key, dir } = state.sort;
    headEl.innerHTML = '<tr>' + COLUMNS.map((c) => {
      const active = c.sortable && key === c.key;
      const ind = active ? `<span class="sort-ind">${dir === 'asc' ? '↑' : '↓'}</span>` : '';
      const cls = [c.sortable ? 'sortable' : '', c.cls.indexOf('right') !== -1 ? 'right' : ''].join(' ').trim();
      return `<th class="${cls}" data-key="${c.key}"
                  ${active ? `aria-sort="${dir === 'asc' ? 'ascending' : 'descending'}"` : ''}
              >${CS.fmt.esc(c.label)} ${ind}</th>`;
    }).join('') + '</tr>';
  }

  function rowHtml(r, selectedKey) {
    const f = CS.fmt;
    const dash = '<span style="color:var(--muted)">—</span>';
    const has = (tag) => r.errors.indexOf(tag) !== -1;

    const textCell = (v, mismatch) => v
      ? `<span${mismatch ? ' style="color:var(--bad)"' : ''}>${f.esc(v)}</span>`
      : dash;
    const numCell = (v, mismatch) => (v === null || v === undefined)
      ? dash
      : `<span${mismatch ? ' style="color:var(--bad)"' : ''}>${f.int(v)}</span>`;
    const moneyCell = (v, mismatch) => (v === null || v === undefined)
      ? dash
      : `<span${mismatch ? ' style="color:var(--bad)"' : ''}>${f.money(v)}</span>`;

    const errorPills = r.errors.length
      ? r.errors.map((k) => `<span class="pill" data-tone="${CS.TAGS[k].tone}" style="margin-right:.25rem">${f.esc(CS.TAGS[k].label)}</span>`).join('')
      : `<span class="pill" data-tone="ok">ตรงกัน</span>`;

    return `
      <tr data-key="${f.esc(r.key)}" tabindex="0"
          aria-selected="${selectedKey === r.key}">
        <td class="mono-cell">${textCell(r.sku.pos, has('SKU_MISMATCH'))}</td>
        <td class="mono-cell">${textCell(r.sku.shopee, has('SKU_MISMATCH'))}</td>
        <td class="name-cell">${textCell(r.name.pos, has('NAME_MISMATCH'))}</td>
        <td class="name-cell">${textCell(r.name.shopee, has('NAME_MISMATCH'))}</td>
        <td class="right num">${numCell(r.qty.pos, has('QTY_MISMATCH'))}</td>
        <td class="right num">${numCell(r.qty.shopee, has('QTY_MISMATCH'))}</td>
        <td class="right num">${moneyCell(r.price.pos, has('PRICE_MISMATCH'))}</td>
        <td class="right num">${moneyCell(r.price.shopee, has('PRICE_MISMATCH'))}</td>
        <td>${errorPills}</td>
      </tr>`;
  }

  /** ใช้ตอนส่งออก CSV — คอลัมน์เดียวกับที่เห็นบนจอ */
  function exportColumns() {
    return [
      { key: 'sku.pos',      label: 'SKU หลัก' },
      { key: 'sku.shopee',   label: 'SKU Shopee' },
      { key: 'name.pos',     label: 'ชื่อ หลัก' },
      { key: 'name.shopee',  label: 'ชื่อ Shopee' },
      { key: 'qty.pos',      label: 'จำนวน หลัก' },
      { key: 'qty.shopee',   label: 'จำนวน Shopee' },
      { key: 'price.pos',    label: 'ราคา หลัก' },
      { key: 'price.shopee', label: 'ราคา Shopee' },
      { key: 'errorsText',   label: 'ปัญหา' },
      { key: 'matchedBy',    label: 'วิธีจับคู่' },
    ];
  }

  return { mount, exportColumns, COLUMNS };
})();
