/* ==========================================================================
 * ui/feedback.js — ฟอร์ม "แจ้งปัญหา / ขอแก้ไข"
 *
 * กดส่งแล้วจะเปิดหน้า "New issue" ของ GitHub ในแท็บใหม่ โดยกรอกหัวข้อและ
 * รายละเอียดไว้ให้แล้ว ผู้แจ้งแค่กด "Create" (ต้องล็อกอิน GitHub)
 * เรื่องที่แจ้งเก็บเป็น GitHub Issue ในรีโป CS.config.feedback.repo
 *
 * ไม่ส่ง labels ไปใน URL เพราะคนที่ไม่มีสิทธิ์ติด label จะเจอหน้า 404
 * ประเภทเรื่อง (บั๊ก / ขอแก้ไข) จึงอยู่ในหัวข้อแทน เช่น "[บั๊ก] ..."
 *
 * ข้อมูลหน้าจอที่แนบไป: เวอร์ชันเว็บ, เบราว์เซอร์, ตัวเลขสรุป, ตัวกรองที่ใช้อยู่,
 * ชนิดข้อมูลที่โหลด (จำลอง/นำเข้า) — ไม่แนบรายชื่อสินค้า ราคา หรือชื่อไฟล์
 * เพราะรีโปเป็น public
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

CS.ui.feedback = (function () {
  'use strict';

  const MARKER = '<!-- checkstock-report v1 -->';
  const MAX_URL = 7000; // เผื่อจากเพดานความยาว URL ของ GitHub/เบราว์เซอร์

  const TYPES = {
    bug:     { label: 'บั๊ก',          prefix: '[บั๊ก]' },
    request: { label: 'ขอแก้ไข / เพิ่ม', prefix: '[ขอแก้ไข]' },
  };

  let els;

  function mount(refs) {
    els = refs;
    const cfg = (CS.config && CS.config.feedback) || {};
    if (!cfg.repo) { els.open.hidden = true; return; }

    els.issuesLink.href = 'https://github.com/' + cfg.repo + '/issues';

    els.open.addEventListener('click', open);
    els.cancel.addEventListener('click', close);
    els.dialog.addEventListener('click', (e) => { if (e.target === els.dialog) close(); });
    els.form.addEventListener('input', () => { els.error.hidden = true; });
    els.form.addEventListener('submit', (e) => {
      e.preventDefault();
      submit();
    });
  }

  function open() {
    els.error.hidden = true;
    if (typeof els.dialog.showModal === 'function') els.dialog.showModal();
    else els.dialog.setAttribute('open', '');
    els.form.elements.title.focus();
  }

  function close() {
    if (typeof els.dialog.close === 'function') els.dialog.close();
    else els.dialog.removeAttribute('open');
  }

  function submit() {
    const f = els.form.elements;
    const type = TYPES[f.type.value] ? f.type.value : 'bug';
    const title = f.title.value.trim();
    const detail = f.detail.value.trim();
    const steps = f.steps.value.trim();
    const attach = f.attach.checked;

    if (!title || !detail) {
      showError('กรอกหัวข้อและรายละเอียดก่อนส่ง');
      return;
    }

    const url = buildIssueUrl({ type, title, detail, steps, attach });
    // ไม่ใส่ 'noopener' ใน window.open เพราะจะทำให้คืนค่า null เสมอ (แยกไม่ออกว่าป๊อปอัปถูกบล็อก)
    // ตัด opener ทิ้งเองแทน เพื่อไม่ให้หน้า GitHub ควบคุมหน้านี้ได้
    const win = window.open(url, '_blank');
    if (!win) {
      // ป๊อปอัปถูกบล็อก — เปิดในแท็บเดิมแทน
      window.location.href = url;
      return;
    }
    try { win.opener = null; } catch (e) { /* ไม่เป็นไร */ }
    els.form.reset();
    close();
    CS.ui.toast('เปิดหน้า GitHub แล้ว กด "Create" เพื่อส่งเรื่อง');
  }

  /** ประกอบ URL หน้า New issue พร้อมหัวข้อ/รายละเอียด (ตัดให้สั้นลงถ้ายาวเกิน) */
  function buildIssueUrl(input) {
    const repo = CS.config.feedback.repo;
    const fullTitle = TYPES[input.type].prefix + ' ' + input.title;
    let detail = input.detail;
    let steps = input.steps;

    const make = () => {
      const body = buildBody(Object.assign({}, input, { detail, steps }));
      return 'https://github.com/' + repo + '/issues/new' +
        '?title=' + encodeURIComponent(fullTitle) +
        '&body=' + encodeURIComponent(body);
    };

    let url = make();
    // ยาวเกิน: ตัดข้อความยาวลงทีละส่วนจนพอดี
    while (url.length > MAX_URL && (detail.length > 200 || steps.length > 0)) {
      if (steps.length) steps = steps.length > 200 ? steps.slice(0, Math.floor(steps.length / 2)) + ' …(ตัด)' : '';
      else detail = detail.slice(0, Math.floor(detail.length * 0.7)) + ' …(ตัด)';
      url = make();
    }
    return url;
  }

  function buildBody(input) {
    const lines = [
      MARKER,
      '',
      '**ประเภท:** ' + TYPES[input.type].label,
      '',
      '### รายละเอียด',
      input.detail,
    ];
    if (input.steps) {
      lines.push('', '### ขั้นตอนที่ทำ / ตัวอย่าง (SKU, ปุ่มที่กด)', input.steps);
    }
    if (input.attach) {
      lines.push('', '### ข้อมูลหน้าจอ (แนบอัตโนมัติ)', '```', contextText(), '```');
    }
    return lines.join('\n');
  }

  /** สรุปสถานะหน้าเว็บตอนกดแจ้ง — ไม่มีข้อมูลสินค้า */
  function contextText() {
    const st = CS.store.state;
    const s = st.result.summary;
    const fl = st.filters;
    const out = [
      'เวอร์ชันเว็บ: ' + (CS.config.version || '-'),
      'หน้า: ' + location.origin + location.pathname,
      'เวลา: ' + new Date().toISOString(),
      'เบราว์เซอร์: ' + navigator.userAgent,
      'ข้อมูล: Shopee=' + st.origin.shopee + ', stock=' + st.origin.stock + ', ราคา=' + st.origin.price +
        ' (mock = ข้อมูลจำลอง, import = ไฟล์ที่นำเข้า)',
      'หมวดที่เปิด: ' + fl.group +
        ' | เฉพาะที่มีปัญหา: ' + fl.onlyProblems +
        ' | ต้องเติมสต๊อก: ' + !!fl.onlyRestock +
        ' | ป้ายที่กรอง: ' + (Array.from(fl.tags).join(',') || '-') +
        ' | มีคำค้น: ' + (fl.q ? 'ใช่' : 'ไม่'),
    ];
    if (s) {
      out.push('สรุป: ตรวจร้าน=' + s.total + ', ตรงกัน=' + s.matched +
        ', แยกหมวด noSku=' + s.groups.noSku + ', notListed=' + s.groups.notListed);
      out.push('ป้าย: ' + CS.TAG_ORDER.map((k) => k + '=' + (s.counts[k] || 0)).join(', '));
    }
    if (st.error) out.push('ข้อผิดพลาด: ' + st.error);
    return out.join('\n');
  }

  function showError(msg) {
    els.error.textContent = msg;
    els.error.hidden = false;
  }

  return { mount, buildIssueUrl, buildBody, MARKER };
})();
