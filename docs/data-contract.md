# สเปกข้อมูล (Data Contract)

เอกสารนี้บอกว่าแต่ละฝั่งต้องส่งอะไรเข้ามาบ้าง ใช้เป็นข้อตกลงตอนไปคุยกับ
คนทำ POS หรือตอนเขียนตัวดึงข้อมูลจาก Shopee

---

## 1. ฝั่ง Shopee — `data/shopee_sample.json`

โครงสร้างเหมือนที่ประกอบจาก Shopee Open API v2 โดยตรง

```
get_item_list        → รายการ item_id ทั้งหมด
get_item_base_info   → ข้อมูลสินค้า (ครั้งละไม่เกิน 50 รายการ)
get_model_list       → ตัวเลือกและสต็อก (ยิงทีละ item)
get_order_list       → ออเดอร์ในช่วงเวลา
get_order_detail     → รายการสินค้าในออเดอร์
```

```jsonc
{
  "shop_id": 118842057,
  "shop_name": "ชื่อร้าน",
  "fetched_at": "2026-08-25T09:00:00+07:00",   // เวลาที่ดึง — สำคัญมาก
  "items": [
    {
      "item_id": 220101,
      "item_sku": "TS-CTN",
      "item_name": "เสื้อยืดคอกลม",
      "item_status": "NORMAL",                  // NORMAL | UNLIST | BANNED | DELETED
      "has_model": true,
      "update_time": 1787000100,                // unix seconds
      "models": [
        {
          "model_id": 3310011,
          "model_sku": "TS-CTN-BLK-M",
          "model_name": "ดำ, M",
          "price_info": { "current_price": 259, "original_price": 320 },
          "stock_info_v2": {
            "summary_info": {
              "total_available_stock": 12,      // Shopee บอกว่าขายได้เท่าไร
              "total_reserved_stock": 3         // ถูกจองกับออเดอร์ค้าง
            },
            "seller_stock":  [ { "location_id": "TH-MAIN",    "stock": 15 } ],
            "shopee_stock":  [ { "location_id": "TH-FBS-BKK", "stock": 6  } ]
          }
        }
      ]
    }
  ],
  "orders": [
    {
      "order_sn": "2608251AB4KX9T",
      "order_status": "READY_TO_SHIP",          // UNPAID | READY_TO_SHIP | PROCESSED | SHIPPED | COMPLETED | CANCELLED
      "create_time": 1787003900,
      "item_list": [
        { "item_id": 220101, "model_id": 3310011, "model_quantity_purchased": 2 }
      ]
    }
  ]
}
```

**ข้อควรระวัง**

- สินค้าที่ไม่มีตัวเลือกให้ใส่ `models: []` หรือ `model_id: 0` — adapter สร้าง model
  เทียมให้เอง โครงสร้างจะได้เหมือนกันหมด
- `seller_stock` = ของที่ร้าน / `shopee_stock` = ของฝากคลัง Shopee
  **สองอย่างนี้ห้ามรวมกัน** ตอนเทียบกับ POS
- `fetched_at` ของสองฝั่งควรห่างกันไม่เกินไม่กี่นาที ไม่งั้นตัวเลขเพี้ยนเอง

---

## 2. ฝั่ง stock หลัก — `data/stock_sample.csv`

| คอลัมน์ | ชนิด | จำเป็น | ความหมาย |
|---|---|---|---|
| `sku` | string | ✅ | ตัวจับคู่กับ Shopee (และกับไฟล์ราคา หลัก) |
| `barcode` | string | — | ตัวจับคู่สำรอง |
| `unit` | string | — | ชิ้น / คู่ / แพ็ค (ค่าเริ่มต้น "ชิ้น") |
| `qty_on_hand` | number | ✅ | ของที่นับได้จริงในคลัง (เฉพาะคลังที่ผูกกับ Shopee) |

รับได้ทั้งไฟล์ `.pdf` ของจริง (รายงานสินค้าคงเหลือตามคลังสินค้า รูปแบบ R01.102 —
เว็บจะอ่านเฉพาะคลัง Main Warehouse แล้วหยุดที่คลังถัดไปในรายงานเองอัตโนมัติ ผ่าน
`js/adapters/stock-pdf.convert.js`) และไฟล์ `.csv`/`.json` ตามตารางด้านบน

**ถ้าชื่อคอลัมน์ CSV ไม่ตรง** ไม่ต้องแก้ไฟล์ — เพิ่มชื่อลงใน `STOCK_ALIASES`
ที่ `js/adapters/stock-price.adapter.js`

---

## 3. ฝั่งราคา หลัก — `data/price_sample.csv`

| คอลัมน์ | ชนิด | จำเป็น | ความหมาย |
|---|---|---|---|
| `sku` | string | ✅ | ตัวจับคู่กับ stock หลัก และ Shopee |
| `barcode` | string | — | ตัวจับคู่สำรอง |
| `name` | string | ✅ | ชื่อสินค้าที่จะแสดงในตาราง |
| `category` | string | — | หมวดหมู่ (ไว้ดูอ้างอิงเฉย ๆ) |
| `price` | number | ✅ | ราคาขาย — ใช้ตีมูลค่าส่วนต่างด้วยถ้า Shopee ไม่มีราคา |

รับได้ทั้งไฟล์ `.xlsx` ของจริง (แบบ "Stock Online.xlsx" ที่มีหลายหมวดวางเรียง
ข้างกันในชีตเดียว — เว็บหาตำแหน่งแต่ละหมวดจากคำว่า "หมวด" ในแถวที่ 3 เอง ผ่าน
`js/adapters/price-xlsx.convert.js` และดึงราคาจากคอลัมน์ "ระดับ 3" = ราคาขาย
สินเชื่อ Credit (30 วัน) — หาตำแหน่งคอลัมน์จากชื่อหัวคอลัมน์แถวที่ 7 ของแต่ละหมวด
เพราะบางหมวด (EL-ไฟฟ้า) คอลัมน์ไม่ตรงกับหมวดอื่น) และไฟล์ `.csv`/`.json` ตามตารางด้านบน

**SKU ซ้ำหลายแถว** ใช้แถวที่ "วันที่อัปเดตราคาทุน" ล่าสุด (เท่ากัน → "วันที่ตรวจสอบ"
ล่าสุด → ยังเท่ากัน ใช้แถวที่อยู่ท้ายสุดในไฟล์)

**ถ้าชื่อคอลัมน์ CSV ไม่ตรง** ไม่ต้องแก้ไฟล์ — เพิ่มชื่อลงใน `PRICE_ALIASES`
ที่ `js/adapters/stock-price.adapter.js`

---

## 4. ลำดับการจับคู่

ระบบจะพยายามจับคู่ตามลำดับนี้ หยุดที่อันแรกที่สำเร็จ

1. **SKU ตรงตัว** (ตัดช่องว่าง ไม่สนตัวพิมพ์เล็กใหญ่) และต้องไม่ซ้ำทั้งสองฝั่ง
2. **บาร์โค้ด**

ถ้า SKU ซ้ำ ระบบจะ**ไม่จับคู่** และติดป้าย `DUP_SKU` แทน — เพราะจับผิด
อันตรายกว่าไม่จับ

ไม่มี "ตาราง SKU กลาง" อีกต่อไป — จับคู่ด้วย SKU ตรงตัว/บาร์โค้ดโดยตรงเสมอ

---

## 5. ผลลัพธ์ที่ระบบคืนออกมา

หนึ่งแถวต่อหนึ่งรายการที่เทียบ เทียบ SKU, จำนวน (สต๊อกหลัก ÷ 3 ปัดลง), ราคา
(ต่างกันน้อยกว่า 1 บาท = ตรง) ระหว่างสองฝั่ง — ค่าไหนไม่ตรงก็ติดป้ายไว้ใน `errors[]`
ชื่อสินค้าเก็บไว้แสดงเทียบเท่านั้น ไม่นำมาคำนวณ

`group` บอกหมวดของแถว: `audit` (ตรวจร้าน — นับในสัดส่วน) / `noSku` (Shopee ไม่มี SKU
= ยกเลิกขาย/ยังไม่วางขาย) / `notListed` (มีในสต๊อกหลักแต่ไม่มีใน Shopee = ยังไม่ลงขาย)

```jsonc
{
  "key": "220101:3310011",
  "group": "audit",              // audit | noSku | notListed
  "matchedBy": "sku",            // sku | barcode | duplicate | none
  "unit": "ตัว",
  "name":  { "shopee": "เสื้อยืดคอกลม — ดำ, M", "pos": "เสื้อยืดคอกลม ดำ M" },
  "sku":   { "shopee": "TS-CTN-BLK-M", "pos": "TS-CTN-BLK-M" },
  "variation": "ดำ, M",           // ชื่อตัวเลือกสินค้าฝั่ง Shopee
  "qty":   { "shopee": 12, "pos": 15, "posCompare": 5 },   // posCompare = floor(pos / 3)
  "price": { "shopee": 259, "pos": 259 },
  "shopee": { "itemId": 220101, "modelId": 3310011, "sellerStock": 15,
              "warehouseStock": 0, "reserved": 3, "availableForCompare": 12, ... },
  "pos":    { "posProductId": "TS-CTN-BLK-M", "onHand": 15, "barcode": "...", ... },
  "errors": ["QTY_MISMATCH"]     // ว่างเปล่า = ตรงกันสมบูรณ์
}
```

โครงนี้ออกแบบให้บันทึกลงตาราง `reconciliation` ในฐานข้อมูลได้ตรง ๆ
ตอนย้ายไปทำฝั่งเซิร์ฟเวอร์
