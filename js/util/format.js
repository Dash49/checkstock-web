/* ==========================================================================
 * util/format.js — ฟอร์แมตตัวเลข วันเวลา และตัวช่วยเล็ก ๆ
 * ========================================================================== */
window.CS = window.CS || {};
CS.fmt = (function () {
  'use strict';

  const locale = () => (CS.config && CS.config.locale) || 'th-TH';

  /** เลขจำนวนเต็ม เช่น 1,240 */
  function int(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    return new Intl.NumberFormat(locale()).format(Math.round(n));
  }

  /** เลขพร้อมเครื่องหมายหน้า เช่น +12 / −3 */
  function signed(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    if (n === 0) return '0';
    const s = new Intl.NumberFormat(locale()).format(Math.abs(Math.round(n)));
    return (n > 0 ? '+' : '−') + s;
  }

  /** จำนวนเงินบาท เช่น ฿1,240 */
  function money(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    return new Intl.NumberFormat(locale(), {
      style: 'currency',
      currency: (CS.config && CS.config.currency) || 'THB',
      maximumFractionDigits: 0,
    }).format(n);
  }

  /** จำนวนเงินบาท 2 ตำแหน่ง เช่น ฿1,240.50 — ใช้ในตารางเทียบราคา ให้เห็นส่วนต่างหลักสตางค์ */
  function money2(n) {
    if (n === null || n === undefined || Number.isNaN(n)) return '—';
    return new Intl.NumberFormat(locale(), {
      style: 'currency',
      currency: (CS.config && CS.config.currency) || 'THB',
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(n);
  }

  /** วันเวลาแบบสั้น เช่น 25 ส.ค. 09:32 */
  function dateTime(value) {
    if (!value) return '—';
    const d = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(d.getTime())) return String(value);
    return new Intl.DateTimeFormat(locale(), {
      day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit',
    }).format(d);
  }

  /** เวลาผ่านมาแล้วกี่นาที เช่น "2 นาทีที่แล้ว" */
  function ago(value) {
    if (!value) return '—';
    const d = value instanceof Date ? value : new Date(value);
    const mins = Math.round((Date.now() - d.getTime()) / 60000);
    if (Number.isNaN(mins)) return '—';
    if (mins < 1) return 'เมื่อสักครู่';
    if (mins < 60) return mins + ' นาทีที่แล้ว';
    const hrs = Math.round(mins / 60);
    if (hrs < 24) return hrs + ' ชั่วโมงที่แล้ว';
    return Math.round(hrs / 24) + ' วันที่แล้ว';
  }

  /** ตัดช่องว่าง ทำเป็นตัวใหญ่ ใช้เทียบ SKU */
  function normSku(v) {
    if (v === null || v === undefined) return '';
    return String(v).trim().toUpperCase().replace(/\s+/g, '');
  }

  /** ป้องกัน HTML injection เวลาแทรกข้อความลง innerHTML */
  function esc(v) {
    if (v === null || v === undefined) return '';
    return String(v)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  return { int, signed, money, money2, dateTime, ago, normSku, esc };
})();
