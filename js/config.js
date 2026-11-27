/* ==========================================================================
 * config.js — ค่าคงที่และเกณฑ์ของระบบ
 * ปรับตรงนี้ที่เดียวเพื่อเปลี่ยนพฤติกรรมการเทียบ
 * ========================================================================== */
window.CS = window.CS || {};

CS.config = {
  /* ร้านและคลังที่ผูกกับ Shopee — ยอด POS จะนับเฉพาะคลังนี้ */
  shopId: 118842057,
  linkedWarehouse: 'WH-MAIN',

  /* สถานะออเดอร์ Shopee ที่ถือว่า "ของยังค้างท่อ" (ตัดจาก Shopee แล้ว แต่ POS ยังไม่ตัด) */
  pipelineOrderStatus: ['UNPAID', 'READY_TO_SHIP', 'PROCESSED'],

  /* สถานะสินค้าที่จะเอามาเทียบ — ตัวที่ปิดขาย/โดนแบนไม่ต้องเตือน */
  activeItemStatus: ['NORMAL'],

  /* นับ shopee_stock (ของฝากคลัง Shopee) รวมในการเทียบหรือไม่ — ปกติต้องเป็น false */
  includeShopeeWarehouseStock: false,

  /* จำนวนหลัก (จากรายงานสต๊อก) หารด้วยค่านี้ก่อน แล้วปัดเศษลง (floor) จึงนำไปเทียบกับสต๊อก Shopee */
  qtyDivisor: 3,

  /* ราคาสองฝั่งต่างกัน "น้อยกว่า" ค่านี้ (บาท) ถือว่าตรงกัน / ตั้งแต่ค่านี้ขึ้นไปถือว่าราคาไม่ตรง */
  priceTolerance: 1,

  /* เวอร์ชันของเว็บ — แนบไปกับเรื่องที่แจ้ง ให้รู้ว่าเจอปัญหาในเวอร์ชันไหน
     (ปรับทุกครั้งที่อัปเดตเว็บ รูปแบบ YYYY-MM-DD.N)
     ต้องตรงกับ ?v= ท้ายไฟล์ .js/.css ใน index.html เสมอ (กันเบราว์เซอร์ใช้ไฟล์เก่าที่แคชไว้
     GitHub Pages ให้แคชไฟล์ 10 นาที) — ชุดทดสอบตรวจให้ */
  version: '2026-11-27.4',

  /* ระบบแจ้งปัญหา / ขอแก้ไข — เก็บเป็น GitHub Issue ในรีโปนี้ */
  feedback: {
    repo: 'Dash49/checkstock-web',
  },

  currency: 'THB',
  locale: 'th-TH',
  timezone: 'Asia/Bangkok',
};

/* นิยาม "ป้ายปัญหา" — แต่ละรายการมีได้หลายป้ายพร้อมกัน (ไม่ใช่สถานะเดียวแบบเดิม) */
CS.TAGS = {
  MISSING_IN_STOCK:  { key: 'MISSING_IN_STOCK',  label: 'ไม่มีใน stock หลัก', tone: 'bad',  order: 1, desc: 'ขายอยู่บน Shopee แต่ไม่พบสินค้ารหัสนี้ในไฟล์ stock หลัก' },
  MISSING_IN_SHOPEE: { key: 'MISSING_IN_SHOPEE', label: 'ไม่มีใน Shopee',    tone: 'neutral', order: 2, desc: 'มีของในคลังแต่ไม่พบรายการที่ตรงกันบน Shopee' },
  NO_SKU:            { key: 'NO_SKU',            label: 'ไม่มี SKU',         tone: 'bad',  order: 3, desc: 'ฝั่งใดฝั่งหนึ่งไม่ได้กรอก SKU ไว้' },
  DUP_SKU:           { key: 'DUP_SKU',           label: 'SKU ซ้ำ',           tone: 'bad',  order: 4, desc: 'SKU เดียวกันถูกใช้มากกว่าหนึ่งรายการ จับคู่ให้อัตโนมัติไม่ได้' },
  SKU_MISMATCH:      { key: 'SKU_MISMATCH',      label: 'SKU ไม่ตรงกัน',     tone: 'warn', order: 5, desc: 'จับคู่รายการนี้ได้ แต่ตัว SKU ที่กรอกไว้สองฝั่งเขียนไม่เหมือนกันเป๊ะ ๆ (ตัวพิมพ์เล็กใหญ่/ช่องว่าง/พิมพ์ผิด) — เช็คว่าใส่ผิดหรือเปล่า' },
  QTY_MISMATCH:      { key: 'QTY_MISMATCH',      label: 'จำนวนไม่ตรงกัน',    tone: 'warn', order: 7, desc: 'จำนวนหลัก ÷ 3 (ปัดเศษลง) ไม่เท่ากับสต๊อก Shopee' },
  PRICE_MISMATCH:    { key: 'PRICE_MISMATCH',    label: 'ราคาไม่ตรงกัน',     tone: 'warn', order: 8, desc: 'ราคา Shopee ต่างจากราคาหลัก (ระดับ 3 สินเชื่อ Credit 30 วัน) ตั้งแต่ 1 บาทขึ้นไป' },
};

/* หมวดของรายการ — เฉพาะ "audit" (ตรวจร้าน) ที่นำมาคิดสัดส่วนบนหน้า Dashboard
   อีกสองหมวดแยกไว้ดูต่างหาก ไม่นับรวมในตัวเลขสรุป/แถบสัดส่วน */
CS.GROUPS = {
  audit:     { key: 'audit',     label: 'ตรวจร้าน',                      desc: 'รายการ Shopee ที่มี SKU — นำมาคิดสัดส่วนบนหน้า Dashboard' },
  noSku:     { key: 'noSku',     label: 'ยกเลิกขาย / ยังไม่วางขาย',     desc: 'รายการ Shopee ที่ไม่มี SKU — แยกไว้ ไม่นำมาคิดสัดส่วน' },
  notListed: { key: 'notListed', label: 'สินค้ายังไม่ลงขาย',             desc: 'มีในสต๊อกหลัก แต่ไม่พบใน Shopee — เก็บไว้เป็นฐานข้อมูลเผื่อลงขาย ไม่นำมาคิดสัดส่วน' },
};
CS.GROUP_ORDER = ['audit', 'noSku', 'notListed'];

CS.TAG_ORDER = Object.values(CS.TAGS)
  .sort((a, b) => a.order - b.order)
  .map((s) => s.key);
