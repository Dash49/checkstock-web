#!/usr/bin/env node
/* ==========================================================================
 * tools/selftest.js — ทดสอบกฎการเทียบโดยไม่ต้องติดตั้งอะไร (Node 16+)
 *
 *   node tools/selftest.js
 *
 * โหลดสคริปต์ของเว็บตามลำดับใน index.html (ยกเว้น CDN และ ui/app) เข้า vm
 * แล้วตรวจกฎหลักด้วยข้อมูลสังเคราะห์ ไม่ใช้ข้อมูลจริงของร้าน
 * ทุกครั้งที่แก้โค้ดต้องรันให้ผ่านก่อน push (ระบบแก้อัตโนมัติก็ใช้ตัวนี้)
 * ========================================================================== */
'use strict';
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
let failed = 0;
let passed = 0;
function check(name, cond, detail) {
  if (cond) { passed++; return; }
  failed++;
  console.log('FAIL ' + name + (detail !== undefined ? '  → ' + JSON.stringify(detail) : ''));
}

/* ---------- 1) ทุก <script src> ใน index.html ต้องมีไฟล์อยู่จริง ---------- */
const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const localScripts = [...html.matchAll(/<script src="([^"]+)"/g)]
  .map((m) => m[1]).filter((s) => !/^https?:/.test(s)).map((s) => s.split('?')[0]);
// ทุกไฟล์ .js/.css ของเว็บต้องมี ?v=<CS.config.version> (กันเบราว์เซอร์ใช้ไฟล์เก่าที่แคชไว้ 10 นาที)
const cfgVersion = (fs.readFileSync(path.join(ROOT, 'js/config.js'), 'utf8').match(/version: '([^']+)'/) || [])[1];
const assetRefs = [...html.matchAll(/(?:<script src|<link rel="stylesheet" href)="((?!https?:)[^"]+)"/g)].map((m) => m[1]);
assetRefs.forEach((ref) => check('index.html ใส่ ?v=' + cfgVersion + ' ให้ ' + ref.split('?')[0], ref.endsWith('?v=' + cfgVersion), ref));
localScripts.forEach((s) => check('index.html อ้างไฟล์ที่มีอยู่: ' + s, fs.existsSync(path.join(ROOT, s))));
const ids = [...html.matchAll(/id="([^"]+)"/g)].map((m) => m[1]);
const dupIds = ids.filter((v, i) => ids.indexOf(v) !== i);
check('index.html ไม่มี id ซ้ำ', dupIds.length === 0, dupIds);

/* ---------- 2) โหลดสคริปต์เข้า vm ---------- */
const ctx = { console, Intl, Date, Math, Number, String, Set, Map, Array, Object, JSON, Promise };
ctx.window = ctx;
vm.createContext(ctx);
localScripts
  .filter((s) => !/js\/ui\/(statusbar|filters|table|detail|importer)\.js|js\/app\.js/.test(s))
  .forEach((s) => vm.runInContext(fs.readFileSync(path.join(ROOT, s), 'utf8'), ctx, { filename: s }));
const CS = ctx.CS;

/* ---------- 3) ข้อมูลจำลองต้องคำนวณได้ไม่พัง ---------- */
const mockRes = CS.reconcile.run(
  CS.adapters.shopee.normalize(CS.mock.shopee),
  CS.adapters.stockPrice.normalize(CS.mock.stock, CS.mock.price),
);
check('ข้อมูลจำลองคำนวณได้', mockRes.rows.length > 0 && !!mockRes.summary);
check('ทุกแถวมี group ที่รู้จัก', mockRes.rows.every((r) => CS.GROUPS[r.group]));
check('ทุกป้ายปัญหามีนิยามใน CS.TAGS', mockRes.rows.every((r) => r.errors.every((e) => CS.TAGS[e])));

/* ---------- 4) กฎการเทียบ ---------- */
function one(shQty, shPrice, posQty, posPrice, opts) {
  const o = opts || {};
  const sh = CS.adapters.shopee.normalize({
    items: [{
      item_id: 1, item_sku: o.shSku === undefined ? 'X' : o.shSku, item_name: 'ชื่อ Shopee', item_status: 'NORMAL',
      models: [{ model_id: 0, model_sku: o.shSku === undefined ? 'X' : o.shSku, model_name: o.variation || '',
        price_info: { current_price: shPrice },
        stock_info_v2: { summary_info: { total_reserved_stock: 0 }, seller_stock: [{ stock: shQty }] } }],
    }],
    orders: [],
  });
  const pos = CS.adapters.stockPrice.normalize([{ sku: 'X', qty_on_hand: posQty }], [{ sku: 'X', name: 'ชื่อหลักต่างกัน', price: posPrice }]);
  return CS.reconcile.run(sh, pos);
}
const errs = (...a) => one(...a).rows[0].errors;

check('จำนวน: 9÷3=3 เทียบ 3 → ตรง', errs(3, 100, 9, 100).length === 0, errs(3, 100, 9, 100));
check('จำนวน: 10÷3 ปัดลง=3 เทียบ 3 → ตรง', errs(3, 100, 10, 100).length === 0);
check('จำนวน: 11÷3 ปัดลง=3 เทียบ 4 → ไม่ตรง', errs(4, 100, 11, 100).includes('QTY_MISMATCH'));
check('ควรจะเป็น = floor(สต๊อกหลัก/3)', one(3, 100, 11, 100).rows[0].qty.posCompare === 3);
check('ราคา: 100.00 vs 100.50 → ตรง', errs(3, 100.5, 9, 100).length === 0);
check('ราคา: 99.99 vs 100.00 → ตรง', errs(3, 99.99, 9, 100).length === 0);
check('ราคา: 100.00 vs 100.99 → ตรง', errs(3, 100.99, 9, 100).length === 0);
check('ราคา: ต่าง 1.00 พอดี → ไม่ตรง', errs(3, 101, 9, 100).includes('PRICE_MISMATCH'));
check('ราคา: ทศนิยมเพี้ยน 0.1+0.2 vs 1.30 → ไม่ตรง', errs(3, 1.3, 9, 0.1 + 0.2).includes('PRICE_MISMATCH'));
check('ชื่อต่างกันไม่ติดป้าย', !errs(3, 100, 9, 100).some((e) => /NAME/.test(e)));
check('ตัวเลือกสินค้าส่งต่อไปที่แถว', one(3, 100, 9, 100, { variation: 'แดง, L' }).rows[0].variation === 'แดง, L');

const noSku = one(3, 100, 9, 100, { shSku: '' });
check('Shopee ไม่มี SKU → หมวด noSku', noSku.rows.some((r) => r.shopee && r.group === 'noSku'));
check('สต๊อกหลักที่ไม่มีใน Shopee → หมวด notListed', noSku.rows.some((r) => !r.shopee && r.group === 'notListed'));
check('สรุปนับเฉพาะหมวด audit', noSku.summary.total === 0 && noSku.summary.groups.noSku === 1 && noSku.summary.groups.notListed === 1, noSku.summary);

/* ---------- 5) ตัวกรองต้องเติมสต๊อก ---------- */
if (CS.store && CS.store.needsRestock) {
  const nr = CS.store.needsRestock;
  check('ต้องเติม: Shopee 0, ควรจะเป็น 3 → ใช่', nr({ qty: { shopee: 0, posCompare: 3 } }) === true);
  check('ต้องเติม: Shopee 0, ควรจะเป็น 0 → ไม่ใช่', nr({ qty: { shopee: 0, posCompare: 0 } }) === false);
  check('ต้องเติม: Shopee 2 → ไม่ใช่', nr({ qty: { shopee: 2, posCompare: 3 } }) === false);
}

/* ---------- 6) แปลง Stock Online.xlsx (ตารางสังเคราะห์) ---------- */
// หมวด A กว้าง 26 คอลัมน์ / หมวด B มีคอลัมน์แทรก 2 ช่อง (แบบ EL-ไฟฟ้า)
function block(extra) {
  const h = ['สถานะสินค้า', 'Product ID', 'Barcode', 'Category', 'ชื่อกลุ่มย่อย 1', 'Product Name', 'Uom', 'Brand',
    'Supplier Name', 'Condition ID', 'ภาษี', 'วันที่อัปเดตราคาทุน', 'ราคาต้นทุน ', 'ราคาตลาด', 'ผลลัพธ์', 'ราคาแนะนำขาย ', 'ราคาขาย'];
  for (let i = 0; i < extra; i++) h.push('แทรก' + i);
  return h.concat(['ระดับ 1', 'ระดับ 2            ', 'ระดับ 3      ', 'ระดับ 4       ', 'หมายเหตุ', 'สถานะออนไลน์', 'วันที่ตรวจสอบ', 'Promaxx']);
}
const hA = block(0); const hB = block(2);
const row = (h, o) => h.map((name) => {
  const n = name.trim();
  if (n === 'Product ID') return o.id;
  if (n === 'Product Name') return o.name;
  if (n === 'ระดับ 2') return o.l2;
  if (n === 'ระดับ 3') return o.l3;
  if (n === 'วันที่อัปเดตราคาทุน') return o.upd;
  if (n === 'ราคาขาย') return 1;
  return '';
});
const grid = [[], [], ['หมวด', 'A'].concat(Array(hA.length - 2).fill('')).concat(['หมวด', 'B']), [], [], [],
  hA.concat(hB)];
const xl = (d) => (Date.parse(d) / 86400000) + 25569; // Excel serial
grid.push(row(hA, { id: 'P1', name: 'สินค้า 1', l2: 10, l3: 11.5, upd: xl('2025-01-01') })
  .concat(row(hB, { id: 'P2', name: 'สินค้า 2', l2: 20, l3: 21.25, upd: xl('2025-01-01') })));
grid.push(row(hA, { id: 'DUP', name: 'เก่า', l2: 1, l3: 50, upd: xl('2026-06-01') })
  .concat(row(hB, { id: 'DUP', name: 'ใหม่กว่า', l2: 1, l3: 40, upd: xl('2026-08-13') })));
grid.push(row(hA, { id: 'DUP2', name: 'ใหม่กว่า', l2: 1, l3: 70, upd: xl('2026-09-01') })
  .concat(row(hB, { id: 'DUP2', name: 'เก่า', l2: 1, l3: 60, upd: xl('2026-01-01') })));
const prices = CS.convert.priceXlsx.fromGrid(grid);
const P = Object.fromEntries(prices.map((r) => [r.sku, r]));
check('ราคาใช้คอลัมน์ ระดับ 3', P.P1 && P.P1.price === 11.5, P.P1);
check('หมวดที่คอลัมน์เลื่อน (แบบ EL) ยังอ่าน ระดับ 3 ถูก', P.P2 && P.P2.price === 21.25, P.P2);
check('SKU ซ้ำ: ใช้แถวที่อัปเดตล่าสุด (แถวหลัง)', P.DUP && P.DUP.price === 40, P.DUP);
check('SKU ซ้ำ: ใช้แถวที่อัปเดตล่าสุด (แถวแรก)', P.DUP2 && P.DUP2.price === 70, P.DUP2);
check('SKU ไม่ซ้ำหลังแปลง', new Set(prices.map((r) => r.sku)).size === prices.length);

/* ---------- 7) ลิงก์แจ้งปัญหา ---------- */
// ยังไม่ล็อกอิน GitHub + ลิงก์ยาว = หน้า "Whoops" (HTTP 500) วัดจริงแล้ว 3,380 ผ่าน / 4,370 พัง
if (CS.ui && CS.ui.feedback) {
  const fb = CS.ui.feedback;
  const MAX = fb.MAX_URL;
  check('เพดานลิงก์ต่ำกว่าจุดที่วัดได้ว่าผ่าน (3,380)', MAX <= 3000, MAX);

  const longIn = { type: 'bug', title: 'ทดสอบ & #1', detail: 'ก'.repeat(12000), steps: 'ข'.repeat(4000), attach: false };
  const big = fb.buildIssue(longIn);
  const q = new URL(big.url).searchParams;
  check('ลิงก์ไปที่รีโปที่ตั้งไว้', big.url.startsWith('https://github.com/' + CS.config.feedback.repo + '/issues/new?'));
  check('ลิงก์ไม่ส่ง labels (กัน 404)', !q.has('labels'));
  check('ข้อความยาว: ลิงก์ไม่เกินเพดาน', big.url.length <= MAX, big.url.length);
  check('ข้อความยาว: แจ้งว่าถูกตัด', big.trimmed === true);
  check('ข้อความยาว: ข้อความเต็มครบสำหรับคลิปบอร์ด', big.fullText.includes(longIn.detail) && big.fullText.includes(longIn.steps));
  check('ข้อความยาว: เนื้อหาในลิงก์บอกให้วางจากคลิปบอร์ด', q.get('body').includes('คลิปบอร์ด'));
  check('หัวข้อมีประเภทนำหน้า', q.get('title') === '[บั๊ก] ทดสอบ & #1', q.get('title'));
  check('เนื้อหามี marker', q.get('body').startsWith(fb.MARKER));

  const longTitle = fb.buildIssue({ type: 'request', title: 'ก'.repeat(120), detail: 'ข'.repeat(3000), steps: '', attach: false });
  check('หัวข้อยาว 120 ตัว + รายละเอียดยาว: ลิงก์ไม่เกินเพดาน', longTitle.url.length <= MAX, longTitle.url.length);

  const small = fb.buildIssue({ type: 'request', title: 'เพิ่มปุ่ม', detail: 'อยากให้เรียงตามคอลัมน์ ควรจะเป็น มากไปน้อย', steps: 'กดหัวคอลัมน์', attach: false });
  check('ข้อความสั้น: ไม่ถูกตัด', small.trimmed === false && small.url.length <= MAX, small.url.length);
  check('ข้อความสั้น: ไม่มีข้อความเรื่องคลิปบอร์ด', !new URL(small.url).searchParams.get('body').includes('คลิปบอร์ด'));
  check('ข้อความไทยประมาณ 150 ตัวยังใส่ลิงก์ได้ครบ', fb.buildIssue({ type: 'bug', title: 'ราคาไม่ตรง', detail: 'ก'.repeat(150), steps: '', attach: false }).trimmed === false);
}

/* ---------- 8) การ์ดสรุปด้านบน ---------- */
// #2: การ์ด "ตรงกันสมบูรณ์" นับของที่ถูกต้อง ต้องเป็นสีเขียวเสมอ (เดิมเป็นสีแดงเมื่อสัดส่วนต่ำกว่า 70%)
if (CS.ui && CS.ui.kpi && CS.store.loadMock) {
  const kpiRoot = { innerHTML: '' };
  CS.ui.kpi.mount(kpiRoot);
  CS.store.loadMock();
  const tile = (kpiRoot.innerHTML.split('<div class="kpi"').find((t) => t.includes('ตรงกันสมบูรณ์')) || '');
  const pct = Math.round(CS.store.state.result.summary.matchRate * 100);
  check('การ์ด ตรงกันสมบูรณ์ เป็นสีเขียว (ข้อมูลจำลองตรง ' + pct + '%)', /data-tone="ok"/.test(tile), tile.slice(0, 40));
}

console.log((failed ? 'FAILED ' + failed : 'ALL PASS') + ' · ' + passed + ' passed');
process.exit(failed ? 1 : 0);
