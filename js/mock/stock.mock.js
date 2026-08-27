/* ==========================================================================
 * mock/stock.mock.js — ข้อมูลจำลอง "stock หลัก" (จำนวนคงเหลือหน้าร้าน)
 *
 * คอลัมน์ตรงกับไฟล์ data/stock_sample.csv
 * เวลาต่อระบบสต็อกจริง ให้ export ออกมาเป็นไฟล์รูปแบบนี้
 * ========================================================================== */
window.CS = window.CS || {};
CS.mock = CS.mock || {};

CS.mock.stock = [
  { sku: 'TS-CTN-BLK-M', barcode: '8851001000011', qty_on_hand: 15, unit: 'ตัว' },
  { sku: 'TS-CTN-BLK-L', barcode: '8851001000028', qty_on_hand: 14, unit: 'ตัว' },
  { sku: 'TS-CTN-WHT-M', barcode: '8851001000035', qty_on_hand: 20, unit: 'ตัว' },
  { sku: 'TS-CTN-WHT-L', barcode: '8851001000042', qty_on_hand: 10, unit: 'ตัว' },
  { sku: 'PN-LIN-BEI-M', barcode: '8851001000059', qty_on_hand: 9,  unit: 'ตัว' },
  { sku: 'PN-LIN-BEI-L', barcode: '8851001000066', qty_on_hand: 3,  unit: 'ตัว' },
  { sku: 'HAT-BKT-01',   barcode: '8851001000073', qty_on_hand: 23, unit: 'ใบ' },
  { sku: 'SCK-CUT',      barcode: '8851001000080', qty_on_hand: 48, unit: 'คู่' },
  { sku: 'BAG-CNV-NAT',  barcode: '8851001000097', qty_on_hand: 30, unit: 'ใบ' },
  { sku: 'BAG-CNV-BLK',  barcode: '8851001000103', qty_on_hand: 9,  unit: 'ใบ' },
  { sku: 'BLT-PU-GLD',   barcode: '8851001000110', qty_on_hand: 11, unit: 'เส้น' },
  { sku: 'SCF-01',       barcode: '8851001000127', qty_on_hand: 20, unit: 'ผืน' },
  { sku: 'SHO-WHT-40',   barcode: '8851001000134', qty_on_hand: 5,  unit: 'คู่' },
  { sku: 'SHO-WHT-41',   barcode: '8851001000141', qty_on_hand: 4,  unit: 'คู่' },
  { sku: 'SHO-WHT-42',   barcode: '8851001000158', qty_on_hand: 1,  unit: 'คู่' },
  { sku: 'HRB-10',       barcode: '8851001000165', qty_on_hand: 60, unit: 'แพ็ค' },
  { sku: 'BOX-L',        barcode: '8851001000172', qty_on_hand: 8,  unit: 'ใบ' },
  { sku: 'UMB-3F-AUTO',  barcode: '8851001000189', qty_on_hand: 18, unit: 'คัน' },
];
