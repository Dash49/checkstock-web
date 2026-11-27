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
    { key: 'variation',   label: 'ตัวเลือกสินค้า',  cls: 'name-cell', sortable: true },
    { key: 'qtyMain',     label: 'สต๊อกหลัก',      cls: 'right num', sortable: true },
    { key: 'qtyTarget',   label: 'ควรจะเป็น (÷3)', cls: 'right num', sortable: true },
    { key: 'qtyShopee',   label: 'สต๊อก Shopee',   cls: 'right num', sortable: true },
    { key: 'priceMain',   label: 'ราคา หลัก (ระดับ 3)', cls: 'right num', sortable: true },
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
    /* นับเทียบกับจำนวนในหมวดที่เลือกอยู่ ไม่ใช่ทุกหมวดรวมกัน */
    const groupTotal = state.result.rows.filter((r) => r.group === state.filters.group).length;
    countEl.textContent = rows.length === groupTotal
      ? `${CS.fmt.int(rows.length)} รายการ`
      : `${CS.fmt.int(rows.length)} จาก ${CS.fmt.int(groupTotal)} รายการ`;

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
      : `<span${mismatch ? ' style="color:var(--bad)"' : ''}>${f.money2(v)}</span>`;
    /* ชื่อแสดงไว้เทียบด้วยตาเท่านั้น ไม่ระบายสีว่าตรง/ไม่ตรง */
    const nameCell = (v) => (v ? f.esc(v) : dash);
    /* ป้ายเตือนเมื่อสต๊อกเป็น 0 */
    const zeroPill = (text) => `<br><span class="pill" data-tone="bad" style="margin-top:.2rem">${f.esc(text)}</span>`;
    const qtyMismatch = has('QTY_MISMATCH');
    const mainQtyCell = (r.qty.pos === null || r.qty.pos === undefined)
      ? dash
      : numCell(r.qty.pos, false) + (r.qty.pos === 0 ? zeroPill('ของหมด') : '');
    /* ค่าที่ควรตั้งใน Shopee = สต๊อกหลัก ÷ 3 ปัดลง */
    const targetCell = (r.qty.posCompare === null || r.qty.posCompare === undefined)
      ? dash
      : `<b title="สต๊อกหลัก ÷ ${CS.config.qtyDivisor} ปัดเศษลง · ตั้งค่านี้ใน Shopee">${f.int(r.qty.posCompare)}</b>`;
    /* ส่วนต่างราคา = Shopee − หลัก (คิดเป็นสตางค์ กันทศนิยมเพี้ยน) */
    const priceDiffLine = (() => {
      if (!r.price.pos || !r.price.shopee) return '';
      const satang = Math.round((r.price.shopee - r.price.pos) * 100);
      if (!satang) return '';
      const txt = (satang > 0 ? '+' : '−') + (Math.abs(satang) / 100).toFixed(2);
      const bad = has('PRICE_MISMATCH');
      return `<br><span style="font-size:.75rem;color:${bad ? 'var(--bad)' : 'var(--muted)'}"
                   title="ราคา Shopee − ราคาหลัก (ระดับ 3)">${txt}</span>`;
    })();
    const shopeeQtyCell = (r.qty.shopee === null || r.qty.shopee === undefined)
      ? dash
      : numCell(r.qty.shopee, qtyMismatch) +
        (r.qty.shopee === 0 ? zeroPill('สินค้าหมด / ต้องเติมสต๊อก') : '');

    const errorPills = r.errors.length
      ? r.errors.map((k) => `<span class="pill" data-tone="${CS.TAGS[k].tone}" style="margin-right:.25rem">${f.esc(CS.TAGS[k].label)}</span>`).join('')
      : `<span class="pill" data-tone="ok">ตรงกัน</span>`;

    return `
      <tr data-key="${f.esc(r.key)}" tabindex="0"
          aria-selected="${selectedKey === r.key}">
        <td class="mono-cell">${textCell(r.sku.pos, has('SKU_MISMATCH'))}</td>
        <td class="mono-cell">${textCell(r.sku.shopee, has('SKU_MISMATCH'))}</td>
        <td class="name-cell">${nameCell(r.name.pos)}</td>
        <td class="name-cell">${nameCell(r.name.shopee)}</td>
        <td class="name-cell">${nameCell(r.variation)}</td>
        <td class="right num">${mainQtyCell}</td>
        <td class="right num">${targetCell}</td>
        <td class="right num">${shopeeQtyCell}</td>
        <td class="right num">${moneyCell(r.price.pos, has('PRICE_MISMATCH'))}</td>
        <td class="right num">${moneyCell(r.price.shopee, has('PRICE_MISMATCH'))}${priceDiffLine}</td>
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
      { key: 'variation',    label: 'ตัวเลือกสินค้า' },
      { key: 'qty.pos',      label: 'สต๊อกหลัก' },
      { key: 'qty.posCompare', label: 'ควรจะเป็น (สต๊อกหลัก ÷3 ปัดลง)' },
      { key: 'qty.shopee',   label: 'สต๊อก Shopee' },
      { key: 'stockAlert',   label: 'แจ้งเตือนสต๊อก' },
      { key: 'price.pos',    label: 'ราคา หลัก (ระดับ 3)' },
      { key: 'price.shopee', label: 'ราคา Shopee' },
      { key: 'priceDiff',    label: 'ส่วนต่างราคา (Shopee − หลัก)' },
      { key: 'errorsText',   label: 'ปัญหา' },
      { key: 'matchedBy',    label: 'วิธีจับคู่' },
      { key: 'groupText',    label: 'หมวด' },
    ];
  }

  return { mount, exportColumns, COLUMNS };
})();
