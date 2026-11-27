/* ==========================================================================
 * ui/feedback.js — ฟอร์ม "แจ้งปัญหา / ขอแก้ไข"
 *
 * กดส่งแล้วจะเปิดหน้า "New issue" ของ GitHub ในแท็บใหม่ โดยกรอกหัวข้อและ
 * รายละเอียดไว้ให้แล้ว ผู้แจ้งแค่กด "Create" (ต้องล็อกอิน GitHub)
 * เรื่องที่แจ้งเก็บเป็น GitHub Issue ในรีโป CS.config.feedback.repo
 *
 * ลิงก์ยาวไม่เกิน MAX_URL (ดูเหตุผลด้านล่าง) ถ้าข้อความยาวเกิน จะใส่ไว้บางส่วน
 * และคัดลอกข้อความเต็มไว้ในคลิปบอร์ดให้วางต่อบน GitHub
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

  /* เพดานความยาวลิงก์ที่ปลอดภัย: ถ้ายังไม่ได้ล็อกอิน GitHub จะพาไปหน้า login แล้วยัด
     ลิงก์ทั้งก้อนไว้ใน return_to (ยาวขึ้นราว 3 เท่า) ทดสอบในเบราว์เซอร์จริงแบบไม่ล็อกอิน:
     3,380 ตัวอักษรผ่าน / 4,370 ตัวอักษรเจอหน้า "Whoops" (HTTP 500) จึงตั้งไว้ต่ำกว่ามาก
     อักษรไทย 1 ตัว = 9 ตัวอักษรในลิงก์ หัวข้อย่อยและข้อมูลแนบจึงเขียนเป็นภาษาอังกฤษ */
  const MAX_URL = 2500;
  const CUT = ' …(ยาวเกิน วางข้อความเต็มจากคลิปบอร์ด)';

  const TYPES = {
    bug:     { label: 'บั๊ก',          prefix: '[บั๊ก]',     en: 'bug' },
    request: { label: 'ขอแก้ไข / เพิ่ม', prefix: '[ขอแก้ไข]', en: 'request' },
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
    els.notice.hidden = true;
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

    const issue = buildIssue({ type, title, detail, steps, attach });

    // ข้อความยาวเกินลิงก์: คัดลอกฉบับเต็มไว้ในคลิปบอร์ด (ต้องทำในจังหวะที่ผู้ใช้กดปุ่ม)
    if (issue.trimmed) copyText(issue.fullText);

    // ไม่ใส่ 'noopener' ใน window.open เพราะจะทำให้คืนค่า null เสมอ (แยกไม่ออกว่าป๊อปอัปถูกบล็อก)
    // ตัด opener ทิ้งเองแทน เพื่อไม่ให้หน้า GitHub ควบคุมหน้านี้ได้
    const win = window.open(issue.url, '_blank');
    if (!win) {
      // ป๊อปอัปถูกบล็อก: เปิดในแท็บเดิมแทน
      window.location.href = issue.url;
      return;
    }
    try { win.opener = null; } catch (e) { /* ไม่เป็นไร */ }

    if (issue.trimmed) {
      // เก็บข้อความไว้ในฟอร์ม ไม่ปิดหน้าต่าง เผื่อต้องคัดลอกใหม่
      showNotice('ข้อความยาวเกินลิงก์ ระบบใส่ไว้ให้บางส่วน และคัดลอกข้อความเต็มไว้ในคลิปบอร์ดแล้ว ' +
        'ที่หน้า GitHub คลิกในช่องรายละเอียด กด Ctrl+A แล้ว Ctrl+V จากนั้นกด Create');
      return;
    }
    els.form.reset();
    close();
    CS.ui.toast('เปิดหน้า GitHub แล้ว กด "Create" เพื่อส่งเรื่อง');
  }

  /** ลิงก์หน้า New issue (ใช้ในชุดทดสอบด้วย) */
  function buildIssueUrl(input) {
    return buildIssue(input).url;
  }

  /**
   * ประกอบลิงก์ให้ยาวไม่เกิน MAX_URL ตัดตามลำดับ: ข้อมูลแนบ → ขั้นตอน → รายละเอียด → หัวข้อ
   * @returns {{url:string, trimmed:boolean, fullText:string}}
   */
  function buildIssue(input) {
    const repo = CS.config.feedback.repo;
    const fullTitle = TYPES[input.type].prefix + ' ' + input.title;
    const fullBody = buildBody(input);
    const make = (t, b) => 'https://github.com/' + repo + '/issues/new' +
      '?title=' + encodeURIComponent(t) + '&body=' + encodeURIComponent(b);

    let url = make(fullTitle, fullBody);
    if (url.length <= MAX_URL) {
      return { url, trimmed: false, fullText: fullTitle + '\n\n' + fullBody };
    }

    const cur = { title: fullTitle, attach: input.attach, detail: input.detail, steps: input.steps };
    const build = () => make(cur.title, buildBody({
      type: input.type, detail: cur.detail, steps: cur.steps, attach: cur.attach, cut: true,
    }));
    const shrink = (s) => s.slice(0, Math.floor(s.length * 0.8));

    cur.attach = false;
    url = build();
    while (url.length > MAX_URL && cur.steps) { cur.steps = cur.steps.length > 20 ? shrink(cur.steps) : ''; url = build(); }
    while (url.length > MAX_URL && cur.detail.length > 20) { cur.detail = shrink(cur.detail); url = build(); }
    while (url.length > MAX_URL && cur.title.length > 30) { cur.title = shrink(cur.title); url = build(); }

    return { url, trimmed: true, fullText: fullTitle + '\n\n' + fullBody };
  }

  /** เนื้อหา issue: ข้อความของผู้แจ้งเป็นภาษาไทยตามที่พิมพ์ ส่วนหัวข้อย่อย/ข้อมูลแนบเป็นภาษาอังกฤษ (สั้นในลิงก์) */
  function buildBody(input) {
    const lines = [MARKER, 'type: ' + TYPES[input.type].en, '', '### Detail', input.detail];
    if (input.steps) lines.push('', '### Steps', input.steps);
    if (input.cut) lines.push('', CUT);
    if (input.attach) lines.push('', '### Context', '```', contextText(), '```');
    return lines.join('\n');
  }

  /** สรุปสถานะหน้าเว็บตอนกดแจ้ง (ภาษาอังกฤษ ไม่มีข้อมูลสินค้า) */
  function contextText() {
    const st = CS.store.state;
    const s = st.result.summary;
    const fl = st.filters;
    const out = [
      'version: ' + (CS.config.version || '-'),
      'page: ' + location.origin + location.pathname,
      'time: ' + new Date().toISOString(),
      'browser: ' + navigator.userAgent,
      'data: shopee=' + st.origin.shopee + ' stock=' + st.origin.stock + ' price=' + st.origin.price,
      'view: group=' + fl.group + ' onlyProblems=' + fl.onlyProblems + ' restock=' + !!fl.onlyRestock +
        ' tags=' + (Array.from(fl.tags).join(',') || '-') + ' search=' + (fl.q ? 'yes' : 'no'),
    ];
    if (s) {
      out.push('summary: audit=' + s.total + ' matched=' + s.matched +
        ' noSku=' + s.groups.noSku + ' notListed=' + s.groups.notListed);
      out.push('tags: ' + CS.TAG_ORDER.map((k) => k + '=' + (s.counts[k] || 0)).join(' '));
    }
    if (st.error) out.push('error: ' + st.error);
    return out.join('\n');
  }

  function copyText(text) {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
        return;
      }
    } catch (e) { /* ใช้วิธีสำรอง */ }
    fallbackCopy(text);
  }

  function fallbackCopy(text) {
    const ta = document.createElement('textarea');
    ta.value = text;
    ta.setAttribute('readonly', '');
    ta.style.position = 'fixed';
    ta.style.opacity = '0';
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* ไม่เป็นไร */ }
    ta.remove();
  }

  function showNotice(msg) {
    els.notice.textContent = msg;
    els.notice.hidden = false;
  }

  function showError(msg) {
    els.error.textContent = msg;
    els.error.hidden = false;
  }

  return { mount, buildIssue, buildIssueUrl, buildBody, MARKER, MAX_URL };
})();
