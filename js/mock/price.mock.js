/* ==========================================================================
 * mock/price.mock.js — ข้อมูลจำลอง "ราคา หลัก" (ชื่อสินค้า + ราคาขาย)
 *
 * คอลัมน์ตรงกับไฟล์ data/price_sample.csv
 * เวลาต่อระบบราคาจริง ให้ export ออกมาเป็นไฟล์รูปแบบนี้
 * ========================================================================== */
window.CS = window.CS || {};
CS.mock = CS.mock || {};

CS.mock.price = [
  { sku: 'TS-CTN-BLK-M', name: 'เสื้อยืดคอกลม ดำ M',      category: 'เสื้อผ้า', price: 259 },
  { sku: 'TS-CTN-BLK-L', name: 'เสื้อยืดคอกลม ดำ L',      category: 'เสื้อผ้า', price: 259 },
  { sku: 'TS-CTN-WHT-M', name: 'เสื้อยืดคอกลม ขาว M',     category: 'เสื้อผ้า', price: 259 },
  { sku: 'TS-CTN-WHT-L', name: 'เสื้อยืดคอกลม ขาว L',     category: 'เสื้อผ้า', price: 259 },
  { sku: 'PN-LIN-BEI-M', name: 'กางเกงขาสั้นลินิน เบจ M',  category: 'เสื้อผ้า', price: 420 },
  { sku: 'PN-LIN-BEI-L', name: 'กางเกงขาสั้นลินิน เบจ L',  category: 'เสื้อผ้า', price: 420 },
  { sku: 'HAT-BKT-01',   name: 'หมวกบักเก็ตแคนวาส',       category: 'เครื่องประดับ', price: 350 },
  { sku: 'SCK-CUT',      name: 'ถุงเท้าข้อสั้น (นับเป็นคู่)', category: 'เสื้อผ้า', price: 69  },
  { sku: 'BAG-CNV-NAT',  name: 'กระเป๋าผ้าแคนวาส สีธรรมชาติ', category: 'กระเป๋า', price: 290 },
  { sku: 'BAG-CNV-BLK',  name: 'กระเป๋าผ้าแคนวาส สีดำ',    category: 'กระเป๋า', price: 290 },
  { sku: 'BLT-PU-GLD',   name: 'เข็มขัดหนัง PU หัวทอง',    category: 'เครื่องประดับ', price: 240 },
  { sku: 'SCF-01',       name: 'ผ้าพันคอผ้าฝ้าย',          category: 'เครื่องประดับ', price: 190 },
  { sku: 'SHO-WHT-40',   name: 'รองเท้าผ้าใบขาว เบอร์ 40',  category: 'รองเท้า', price: 890 },
  { sku: 'SHO-WHT-41',   name: 'รองเท้าผ้าใบขาว เบอร์ 41',  category: 'รองเท้า', price: 890 },
  { sku: 'SHO-WHT-42',   name: 'รองเท้าผ้าใบขาว เบอร์ 42',  category: 'รองเท้า', price: 890 },
  { sku: 'HRB-10',       name: 'ยางรัดผม แพ็ค 10 เส้น',    category: 'เครื่องประดับ', price: 39  },
  { sku: 'BOX-L',        name: 'กล่องเก็บของพลาสติก L',    category: 'ของใช้บ้าน', price: 320 },
  { sku: 'UMB-3F-AUTO',  name: 'ร่มพับ 3 ตอน ระบบออโต้',   category: 'ของใช้บ้าน', price: 320 },
];
