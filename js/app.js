/* ==========================================================================
 * app.js — จุดเริ่มต้น: ต่อชิ้นส่วน UI เข้ากับ store แล้วโหลดข้อมูลจำลอง
 * ========================================================================== */
window.CS = window.CS || {};
CS.ui = CS.ui || {};

(function () {
  'use strict';

  const $ = (sel) => document.querySelector(sel);

  /* ---------- ข้อความแจ้งเตือนสั้น ๆ ---------- */
  let toastTimer;
  CS.ui.toast = function (msg) {
    const el = $('#toast');
    el.textContent = msg;
    el.dataset.open = 'true';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { el.dataset.open = 'false'; }, 2600);
  };

  /* ---------- สลับโหมดสว่าง/มืด ---------- */
  function initTheme() {
    const btn = $('#themeToggle');
    const saved = safeGet('cs-theme');
    if (saved) document.documentElement.dataset.theme = saved;
    btn.addEventListener('click', () => {
      const cur = document.documentElement.dataset.theme;
      const next = cur === 'dark' ? 'light' : cur === 'light' ? 'dark'
        : (matchMedia('(prefers-color-scheme: dark)').matches ? 'light' : 'dark');
      document.documentElement.dataset.theme = next;
      safeSet('cs-theme', next);
    });
  }

  function safeGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function safeSet(k, v) { try { localStorage.setItem(k, v); } catch (e) { /* ไม่เป็นไร */ } }

  /* ---------- แถบข้อมูล snapshot ---------- */
  function renderMeta(state) {
    const el = $('#metaRow');
    const m = state.result.meta;
    const f = CS.fmt;
    if (!m) { el.innerHTML = state.error ? `<span style="color:var(--bad)">${f.esc(state.error)}</span>` : ''; return; }

    const origin = state.origin;
    const tag = (which, label) => origin[which] === 'mock'
      ? `<b>${label}</b> ข้อมูลจำลอง`
      : `<b>${label}</b> ไฟล์ที่นำเข้า`;

    const countDiff = m.shopeeRows - m.posRows;
    const countTone = countDiff === 0 ? '' : ' style="color:var(--warn)"';
    const countHint = countDiff === 0
      ? ''
      : ` (ต่างกัน ${f.int(Math.abs(countDiff))} รายการ — เช็คว่าไฟล์ที่นำเข้าครบทุกแถวไหม ถ้าไม่ครบลองส่งไฟล์มาใหม่)`;

    el.innerHTML = [
      `<span><b>ร้าน</b> ${f.esc(m.shopName)} · shop_id ${f.esc(m.shopId)}</span>`,
      `<span><b>คลังที่เทียบ</b> ${f.esc(m.linkedWarehouse)}</span>`,
      `<span>${tag('shopee', 'Shopee')} · ดึงเมื่อ ${f.ago(m.shopeeFetchedAt)}</span>`,
      `<span>${tag('stock', 'stock หลัก')}</span>`,
      `<span>${tag('price', 'ราคา หลัก')}</span>`,
      `<span${countTone}><b>จำนวนสินค้า</b> Shopee ${f.int(m.shopeeRows)} รายการ · stock หลัก ${f.int(m.posRows)} รายการ${countHint}</span>`,
      `<span><b>เวลาสองฝั่งห่างกัน</b> ${m.skewMinutes.toFixed(0)} นาที</span>`,
      `<span><b>สินค้าที่ข้าม</b> ${f.int(m.shopeeSkipped)} รายการ (ปิดการขาย)</span>`,
    ].filter(Boolean).join('');
  }

  /* ---------- ประวัติการเช็ค ---------- */
  function renderHistory(state) {
    const el = $('#historyList');
    const f = CS.fmt;
    if (!state.history.length) { el.innerHTML = ''; return; }
    el.innerHTML = state.history.slice(0, 8).map((h, i) => `
      <div style="display:flex;gap:.6rem;align-items:baseline;font-size:.82rem;
                  padding:.35rem 0;border-top:${i ? '1px solid var(--rule-soft)' : '0'}">
        <span class="mono" style="color:var(--muted);min-width:5.5rem">${f.dateTime(h.at)}</span>
        <span style="margin-right:auto">มีปัญหา <b class="num">${f.int(h.withErrors)}</b> รายการ</span>
        <span class="pill" data-tone="${h.withErrors ? 'warn' : 'ok'}">ตรงกัน ${Math.round(h.matchRate * 100)}%</span>
      </div>`).join('');
  }

  /* ---------- ต่อทุกอย่างเข้าด้วยกัน ---------- */
  function init() {
    initTheme();

    CS.ui.kpi.mount($('#kpiGrid'));
    CS.ui.statusbar.mount($('#statusBar'), $('#statusLegend'));
    CS.ui.filters.mount({
      search: $('#search'),
      groups: $('#groupTabs'),
      chipset: $('#statusChips'),
      onlyProblems: $('#onlyProblems'),
      onlyRestock: $('#onlyRestock'),
      restockCount: $('#restockCount'),
      clear: $('#clearFilters'),
    });
    CS.ui.table.mount({ head: $('#tableHead'), body: $('#tableBody'), count: $('#rowCount') });
    CS.ui.detail.mount({
      drawer: $('#drawer'), scrim: $('#scrim'),
      title: $('#drawerTitle'), body: $('#drawerBody'),
      badge: $('#drawerBadge'), close: $('#drawerClose'),
    });
    CS.ui.importer.mount({
      zones: [
        { which: 'shopee', el: $('#zoneShopee') },
        { which: 'stock',  el: $('#zoneStock') },
        { which: 'price',  el: $('#zonePrice') },
      ],
      exportBtn: $('#exportCsv'),
      resetBtn: $('#resetMock'),
    });

    CS.ui.feedback.mount({
      open: $('#feedbackOpen'), dialog: $('#feedbackDialog'), form: $('#feedbackForm'),
      cancel: $('#feedbackCancel'), error: $('#feedbackError'), notice: $('#feedbackNotice'),
      issuesLink: $('#feedbackIssues'),
    });

    CS.store.subscribe(renderMeta);
    CS.store.subscribe(renderHistory);

    $('#recheck').addEventListener('click', () => {
      CS.store.recompute();
      CS.ui.toast('เช็คใหม่เรียบร้อย · ' + CS.fmt.dateTime(new Date()));
    });

    CS.store.loadMock();
    console.info('[CheckStock] พร้อมใช้งาน · ผลการเทียบ', CS.store.state.result.rows.length, 'รายการ');
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
