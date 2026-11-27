/* ==========================================================================
 * ui/importer.js — นำเข้าไฟล์จริงมาแทนข้อมูลจำลอง และส่งออกผลเป็น CSV
 *
 * รองรับ
 *   Shopee    : .xlsx (ปรับปรุงสต็อกแบบกลุ่ม) หรือ .json (payload จาก Open API)
 *   stock หลัก : .pdf (รายงาน R01.102) หรือ .csv/.json
 *   ราคา หลัก  : .xlsx (Stock Online.xlsx) หรือ .csv/.json
 * อ่านไฟล์ในเบราว์เซอร์ล้วน ๆ ไม่มีการอัปโหลดไปที่ไหน
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.importer = (function () {
  'use strict';

  let zones = [];

  function mount(refs) {
    zones = refs.zones;

    zones.forEach((z) => {
      const input = z.el.querySelector('input[type="file"]');
      const btn = z.el.querySelector('[data-pick]');

      btn.addEventListener('click', () => input.click());
      input.addEventListener('change', (e) => {
        const file = e.target.files && e.target.files[0];
        if (file) handleFile(z, file);
        input.value = '';
      });

      ['dragenter', 'dragover'].forEach((ev) =>
        z.el.addEventListener(ev, (e) => {
          e.preventDefault();
          z.el.dataset.dragover = 'true';
        }));
      ['dragleave', 'drop'].forEach((ev) =>
        z.el.addEventListener(ev, (e) => {
          e.preventDefault();
          z.el.dataset.dragover = 'false';
        }));
      z.el.addEventListener('drop', (e) => {
        const file = e.dataTransfer.files && e.dataTransfer.files[0];
        if (file) handleFile(z, file);
      });
    });

    refs.exportBtn.addEventListener('click', exportCsv);
    refs.resetBtn.addEventListener('click', () => {
      CS.store.loadMock();
      zones.forEach((z) => setState(z, 'ข้อมูลจำลอง', true));
      CS.ui.toast('กลับมาใช้ข้อมูลจำลองแล้ว');
    });

    CS.store.subscribe(() => {
      const o = CS.store.state.origin;
      zones.forEach((z) => {
        if (o[z.which] === 'mock') setState(z, 'ข้อมูลจำลอง', true);
      });
    });
  }

  async function handleFile(zone, file) {
    setState(zone, 'กำลังอ่าน ' + file.name + ' …', false);
    try {
      const data = await readAsData(zone.which, file);
      CS.store.setSource(zone.which, data, 'import');
      if (CS.store.state.error) throw new Error(CS.store.state.error);
      setState(zone, file.name, false);
      CS.ui.toast('นำเข้า ' + file.name + ' เรียบร้อย');
    } catch (err) {
      setState(zone, 'อ่านไฟล์ไม่สำเร็จ', true);
      CS.ui.toast('อ่านไฟล์ไม่สำเร็จ: ' + (err.message || err));
      console.error('[CheckStock] import error', err);
    }
  }

  /** อ่านไฟล์ตามประเภทและโซนที่วาง แล้วคืนข้อมูลรูปแบบที่ store.setSource ต้องการ */
  async function readAsData(which, file) {
    const isXlsx = /\.xlsx$/i.test(file.name);
    const isPdf = /\.pdf$/i.test(file.name);

    if (isXlsx && which === 'shopee') {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      return CS.convert.shopeeXlsx.fromWorkbook(wb);
    }
    if (isXlsx && which === 'price') {
      const wb = XLSX.read(await file.arrayBuffer(), { type: 'array' });
      return CS.convert.priceXlsx.fromWorkbook(wb);
    }
    if (isPdf && which === 'stock') {
      return CS.convert.stockPdf.fromArrayBuffer(await file.arrayBuffer());
    }

    // ทางเลือกเดิม — ไฟล์ .csv หรือ .json ที่แปลงมาก่อนแล้ว
    const text = await file.text();
    const isJson = /\.json$/i.test(file.name) || text.trim().startsWith('{') || text.trim().startsWith('[');
    return isJson ? JSON.parse(text) : CS.csv.parse(text);
  }

  function setState(zone, text, isEmpty) {
    const el = zone.el.querySelector('.dropzone__state');
    el.textContent = text;
    el.dataset.empty = String(!!isEmpty);
  }

  function exportCsv() {
    const rows = CS.store.visibleRows();
    if (!rows.length) { CS.ui.toast('ไม่มีรายการให้ส่งออก'); return; }

    const flat = rows.map((r) => Object.assign({}, r, {
      errorsText: r.errors.length ? r.errors.map((k) => CS.TAGS[k].label).join(' | ') : 'ตรงกัน',
      matchedBy: r.matchedBy,
      groupText: CS.GROUPS[r.group] ? CS.GROUPS[r.group].label : r.group,
      priceDiff: (r.price.pos && r.price.shopee)
        ? (Math.round((r.price.shopee - r.price.pos) * 100) / 100).toFixed(2)
        : '',
      stockAlert: [
        r.qty.pos === 0 ? 'ของหมด' : '',
        r.qty.shopee === 0 ? 'สินค้าหมด / ต้องเติมสต๊อก' : '',
      ].filter(Boolean).join(' | '),
    }));
    const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, '-');
    CS.csv.download('เทียบสต็อก-' + stamp + '.csv',
      CS.csv.stringify(flat, CS.ui.table.exportColumns()));
    CS.ui.toast('ส่งออก ' + rows.length + ' รายการแล้ว');
  }

  return { mount };
})();
