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
  NAME_MISMATCH:     { key: 'NAME_MISMATCH',     label: 'ชื่อไม่ตรงกัน',     tone: 'warn', order: 6, desc: 'ชื่อสินค้าสองฝั่งไม่เหมือนกัน' },
  QTY_MISMATCH:      { key: 'QTY_MISMATCH',      label: 'จำนวนไม่ตรงกัน',    tone: 'warn', order: 7, desc: 'จำนวนสินค้าสองฝั่งไม่เท่ากัน' },
  PRICE_MISMATCH:    { key: 'PRICE_MISMATCH',    label: 'ราคาไม่ตรงกัน',     tone: 'warn', order: 8, desc: 'ราคาขายสองฝั่งไม่เท่ากัน' },
};

CS.TAG_ORDER = Object.values(CS.TAGS)
  .sort((a, b) => a.order - b.order)
  .map((s) => s.key);
