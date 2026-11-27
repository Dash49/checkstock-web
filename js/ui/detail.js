/* ==========================================================================
 * ui/detail.js — แผงรายละเอียดด้านข้าง
 * แสดงตัวเลขดิบทั้งสองฝั่ง และป้ายปัญหาที่ตรวจพบสำหรับรายการนี้
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.detail = (function () {
  'use strict';

  let drawer, scrim, titleEl, bodyEl, badgeEl;

  function mount(refs) {
    drawer = refs.drawer;
    scrim = refs.scrim;
    titleEl = refs.title;
    bodyEl = refs.body;
    badgeEl = refs.badge;

    refs.close.addEventListener('click', close);
    scrim.addEventListener('click', close);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && drawer.dataset.open === 'true') close();
    });

    CS.store.subscribe(render);
  }

  function close() { CS.store.select(null); }

  function render() {
    const row = CS.store.selectedRow();
    const open = !!row;
    drawer.dataset.open = String(open);
    scrim.dataset.open = String(open);
    drawer.setAttribute('aria-hidden', String(!open));
    if (!row) return;

    const f = CS.fmt;
    titleEl.textContent = row.name.pos || row.name.shopee || '(ไม่มีชื่อ)';
    badgeEl.innerHTML = row.errors.length
      ? row.errors.map((k) => `<span class="pill" data-tone="${CS.TAGS[k].tone}" style="margin-right:.25rem">${f.esc(CS.TAGS[k].label)}</span>`).join('')
      : `<span class="pill" data-tone="ok">ตรงกัน</span>`;

    bodyEl.innerHTML = [
      identityBlock(row),
      shopeeBlock(row),
      posBlock(row),
      errorsBlock(row),
    ].filter(Boolean).join('');
  }

  /* ---------- บล็อกย่อย ---------- */

  function identityBlock(row) {
    const f = CS.fmt;
    const how = {
      sku: 'จับคู่อัตโนมัติด้วย SKU',
      barcode: 'จับคู่อัตโนมัติด้วยบาร์โค้ด',
      duplicate: 'จับคู่ไม่ได้ เพราะ SKU ซ้ำ',
      none: 'ยังไม่มีคู่',
    }[row.matchedBy] || row.matchedBy;

    return `
      <div>
        <div class="eyebrow" style="margin-bottom:.4rem">ข้อมูลรายการ</div>
        <dl class="kv">
          <dt>SKU หลัก</dt><dd class="mono">${row.sku.pos ? f.esc(row.sku.pos) : '(ว่าง)'}</dd>
          <dt>SKU Shopee</dt><dd class="mono">${row.sku.shopee ? f.esc(row.sku.shopee) : '(ว่าง)'}</dd>
          <dt>หน่วย</dt><dd>${f.esc(row.unit)}</dd>
          <dt>วิธีจับคู่</dt><dd>${f.esc(how)}</dd>
        </dl>
      </div>`;
  }

  function shopeeBlock(row) {
    if (!row.shopee) {
      return `<div><div class="eyebrow" style="margin-bottom:.4rem">ฝั่ง Shopee</div>
        <p style="font-size:.85rem;color:var(--muted)">ไม่พบรายการที่ตรงกันบน Shopee</p></div>`;
    }
    const f = CS.fmt;
    const s = row.shopee;
    return `
      <div>
        <div class="eyebrow" style="margin-bottom:.4rem">ฝั่ง Shopee</div>
        <dl class="kv">
          <dt>item_id</dt><dd class="mono">${f.esc(s.itemId)}</dd>
          <dt>model_id</dt><dd class="mono">${s.modelId ? f.esc(s.modelId) : '— (ไม่มีตัวเลือก)'}</dd>
          <dt>SKU</dt><dd class="mono">${s.sku ? f.esc(s.sku) : '(ว่าง)'}</dd>
          <dt>ชื่อบนร้าน</dt><dd>${f.esc(s.itemName || s.displayName)}</dd>
          <dt>ตัวเลือกสินค้า</dt><dd>${s.modelName ? f.esc(s.modelName) : '—'}</dd>
          <dt>ของที่ร้าน</dt><dd>${f.int(s.sellerStock)} ${f.esc(row.unit)}</dd>
          <dt>ถูกจองไว้</dt><dd>${f.int(s.reserved)}</dd>
          <dt>ฝากคลัง Shopee</dt><dd>${s.warehouseStock ? f.int(s.warehouseStock) + ' (ไม่นับ)' : '—'}</dd>
          <dt>ที่ใช้เทียบ</dt><dd>${f.int(s.availableForCompare)}${s.availableForCompare === 0 ? ' · สินค้าหมด / ต้องเติมสต๊อก' : ''}</dd>
          <dt>ราคาขาย</dt><dd>${f.money2(s.price)}</dd>
          <dt>แก้ล่าสุด</dt><dd>${f.dateTime(s.updateTime)}</dd>
        </dl>
      </div>`;
  }

  function posBlock(row) {
    if (!row.pos) {
      return `<div><div class="eyebrow" style="margin-bottom:.4rem">ฝั่ง stock หลัก</div>
        <p style="font-size:.85rem;color:var(--muted)">ไม่พบสินค้าตัวนี้ในไฟล์ stock หลัก</p></div>`;
    }
    const f = CS.fmt;
    const p = row.pos;
    return `
      <div>
        <div class="eyebrow" style="margin-bottom:.4rem">ฝั่ง stock หลัก</div>
        <dl class="kv">
          <dt>รหัสสินค้า</dt><dd class="mono">${f.esc(p.posProductId)}</dd>
          <dt>SKU</dt><dd class="mono">${p.sku ? f.esc(p.sku) : '(ว่าง)'}</dd>
          <dt>บาร์โค้ด</dt><dd class="mono">${p.barcode ? f.esc(p.barcode) : '—'}</dd>
          <dt>ชื่อในระบบร้าน</dt><dd>${f.esc(p.name)}</dd>
          <dt>คงเหลือ</dt><dd>${f.int(p.onHand)} ${f.esc(p.unit)}${p.onHand === 0 ? ' · ของหมด' : ''}</dd>
          <dt>ควรจะเป็น</dt><dd>${f.int(row.qty.posCompare)} (÷${CS.config.qtyDivisor} ปัดลง) · ค่าที่ควรตั้งใน Shopee</dd>
          <dt>ราคา ระดับ 3</dt><dd>${f.money2(p.price)}</dd>
        </dl>
      </div>`;
  }

  function errorsBlock(row) {
    if (!row.errors.length) {
      return `
      <div>
        <div class="eyebrow" style="margin-bottom:.4rem">ปัญหาที่พบ</div>
        <p style="font-size:.85rem;color:var(--muted)">ไม่พบปัญหา — ค่าทั้งหมดตรงกันทั้งสองฝั่ง</p>
      </div>`;
    }
    return `
      <div>
        <div class="eyebrow" style="margin-bottom:.4rem">ปัญหาที่พบ</div>
        <ul class="reasons">
          ${row.errors.map((k) => `<li><b>${CS.fmt.esc(CS.TAGS[k].label)}</b> — ${CS.fmt.esc(CS.TAGS[k].desc)}</li>`).join('')}
        </ul>
      </div>`;
  }

  return { mount };
})();
