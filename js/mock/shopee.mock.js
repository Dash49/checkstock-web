/* ==========================================================================
 * mock/shopee.mock.js — ข้อมูลจำลองฝั่ง Shopee
 *
 * โครงสร้างจงใจทำให้เหมือนผลลัพธ์จริงของ Shopee Open API v2
 *   get_item_list → get_item_base_info → get_model_list
 *   get_order_list → get_order_detail
 * เวลาต่อ API จริง ให้แทนที่ไฟล์นี้ด้วยผลลัพธ์จริง โดยไม่ต้องแก้ไฟล์อื่น
 * ========================================================================== */
window.CS = window.CS || {};
CS.mock = CS.mock || {};

CS.mock.shopee = {
  shop_id: 118842057,
  shop_name: 'บ้านผ้าฝ้าย Official',
  fetched_at: new Date(Date.now() - 4 * 60 * 1000).toISOString(),
  region: 'TH',

  /* ------------------------------------------------------------------ */
  /* สินค้า + ตัวเลือก                                                    */
  /* ------------------------------------------------------------------ */
  items: [
    {
      item_id: 220101,
      item_sku: 'TS-CTN',
      item_name: 'เสื้อยืดคอกลม Cotton 100%',
      item_status: 'NORMAL',
      has_model: true,
      update_time: 1787000100,
      models: [
        {
          model_id: 3310011, model_sku: 'TS-CTN-BLK-M', model_name: 'ดำ, M',
          price_info: { current_price: 259, original_price: 320 },
          stock_info_v2: {
            summary_info: { total_available_stock: 12, total_reserved_stock: 3 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 15 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310012, model_sku: 'TS-CTN-BLK-L', model_name: 'ดำ, L',
          price_info: { current_price: 259, original_price: 320 },
          stock_info_v2: {
            summary_info: { total_available_stock: 20, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 20 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310013, model_sku: 'TS-CTN-WHT-M', model_name: 'ขาว, M',
          price_info: { current_price: 259, original_price: 320 },
          stock_info_v2: {
            summary_info: { total_available_stock: 4, total_reserved_stock: 1 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 5 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310014, model_sku: 'TS-CTN-WHT-L', model_name: 'ขาว, L',
          price_info: { current_price: 259, original_price: 320 },
          stock_info_v2: {
            summary_info: { total_available_stock: 8, total_reserved_stock: 2 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 10 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      item_id: 220102,
      item_sku: 'PN-LIN',
      item_name: 'กางเกงขาสั้น ผ้าลินิน',
      item_status: 'NORMAL',
      has_model: true,
      update_time: 1787000420,
      models: [
        {
          model_id: 3310021, model_sku: 'PN-LIN-BEI-M', model_name: 'เบจ, M',
          price_info: { current_price: 420, original_price: 490 },
          stock_info_v2: {
            summary_info: { total_available_stock: 6, total_reserved_stock: 2 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 8 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310022, model_sku: 'PN-LIN-BEI-L', model_name: 'เบจ, L',
          price_info: { current_price: 420, original_price: 490 },
          stock_info_v2: {
            summary_info: { total_available_stock: 0, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 0 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      item_id: 220103,
      item_sku: 'HAT-BKT-01',
      item_name: 'หมวกบักเก็ต ผ้าแคนวาส',
      item_status: 'NORMAL',
      has_model: false,
      update_time: 1787000980,
      models: [
        {
          model_id: 0, model_sku: 'HAT-BKT-01', model_name: '',
          price_info: { current_price: 350, original_price: 390 },
          stock_info_v2: {
            summary_info: { total_available_stock: 22, total_reserved_stock: 1 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 23 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* สินค้าเซ็ต: Shopee ขายเป็น "แพ็ค" แต่ POS นับเป็น "คู่" */
      item_id: 220104,
      item_sku: 'SCK-3P',
      item_name: 'ถุงเท้าข้อสั้น แพ็ค 3 คู่',
      item_status: 'NORMAL',
      has_model: false,
      update_time: 1787001200,
      models: [
        {
          model_id: 0, model_sku: 'SCK-3P', model_name: '',
          price_info: { current_price: 189, original_price: 220 },
          stock_info_v2: {
            summary_info: { total_available_stock: 14, total_reserved_stock: 2 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 16 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      item_id: 220105,
      item_sku: 'BAG-CNV',
      item_name: 'กระเป๋าผ้า Canvas ทรงสูง',
      item_status: 'NORMAL',
      has_model: true,
      update_time: 1787001510,
      models: [
        {
          model_id: 3310051, model_sku: 'BAG-CNV-NAT', model_name: 'สีธรรมชาติ',
          price_info: { current_price: 290, original_price: 350 },
          stock_info_v2: {
            summary_info: { total_available_stock: 30, total_reserved_stock: 4 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 34 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310052, model_sku: 'BAG-CNV-BLK', model_name: 'สีดำ',
          price_info: { current_price: 290, original_price: 350 },
          stock_info_v2: {
            summary_info: { total_available_stock: 9, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 9 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* กรณี SKU ว่าง — เทียบไม่ได้ ต้องไปเติมที่ Seller Centre */
      item_id: 220106,
      item_sku: '',
      item_name: 'เข็มขัดหนัง PU หัวเข็มขัดทอง',
      item_status: 'NORMAL',
      has_model: false,
      update_time: 1787001800,
      models: [
        {
          model_id: 0, model_sku: '', model_name: '',
          price_info: { current_price: 240, original_price: 280 },
          stock_info_v2: {
            summary_info: { total_available_stock: 11, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 11 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* SKU ซ้ำกับ item 220108 — จับคู่ผิดแน่นอน */
      item_id: 220107,
      item_sku: 'SCF-01',
      item_name: 'ผ้าพันคอผ้าฝ้าย ลายเดิม',
      item_status: 'NORMAL',
      has_model: false,
      update_time: 1787002100,
      models: [
        {
          model_id: 0, model_sku: 'SCF-01', model_name: '',
          price_info: { current_price: 190, original_price: 220 },
          stock_info_v2: {
            summary_info: { total_available_stock: 7, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 7 }],
            shopee_stock: [],
          },
        },
      ],
    },
    {
      item_id: 220108,
      item_sku: 'SCF-01',
      item_name: 'ผ้าพันคอผ้าฝ้าย ลายใหม่ 2026',
      item_status: 'NORMAL',
      has_model: false,
      update_time: 1787002250,
      models: [
        {
          model_id: 0, model_sku: 'SCF-01', model_name: '',
          price_info: { current_price: 210, original_price: 240 },
          stock_info_v2: {
            summary_info: { total_available_stock: 13, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 13 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* ขายบน Shopee แต่ POS ไม่มีสินค้าตัวนี้เลย */
      item_id: 220109,
      item_sku: 'HOD-GRY',
      item_name: 'เสื้อฮู้ดสีเทา รุ่น Pre-order',
      item_status: 'NORMAL',
      has_model: true,
      update_time: 1787002600,
      models: [
        {
          model_id: 3310091, model_sku: 'HOD-GRY-S', model_name: 'เทา, S',
          price_info: { current_price: 590, original_price: 690 },
          stock_info_v2: {
            summary_info: { total_available_stock: 5, total_reserved_stock: 1 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 6 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310092, model_sku: 'HOD-GRY-M', model_name: 'เทา, M',
          price_info: { current_price: 590, original_price: 690 },
          stock_info_v2: {
            summary_info: { total_available_stock: 3, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 3 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* ปิดการขายอยู่ — ระบบต้องกรองออก ไม่ต้องเตือน */
      item_id: 220110,
      item_sku: 'SGL-01',
      item_name: 'แว่นกันแดดทรงเหลี่ยม (ปิดการขาย)',
      item_status: 'UNLIST',
      has_model: false,
      update_time: 1786900000,
      models: [
        {
          model_id: 0, model_sku: 'SGL-01', model_name: '',
          price_info: { current_price: 450, original_price: 520 },
          stock_info_v2: {
            summary_info: { total_available_stock: 40, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 40 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* มีของฝากคลัง Shopee ปนอยู่ — ต้องไม่เอาไปเทียบกับ POS */
      item_id: 220111,
      item_sku: 'SHO-WHT',
      item_name: 'รองเท้าผ้าใบสีขาว รุ่นคลาสสิก',
      item_status: 'NORMAL',
      has_model: true,
      update_time: 1787003000,
      models: [
        {
          model_id: 3310111, model_sku: 'SHO-WHT-40', model_name: 'ขาว, 40',
          price_info: { current_price: 890, original_price: 1090 },
          stock_info_v2: {
            summary_info: { total_available_stock: 9, total_reserved_stock: 2 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 5 }],
            shopee_stock: [{ location_id: 'TH-FBS-BKK', stock: 6 }],
          },
        },
        {
          model_id: 3310112, model_sku: 'SHO-WHT-41', model_name: 'ขาว, 41',
          price_info: { current_price: 890, original_price: 1090 },
          stock_info_v2: {
            summary_info: { total_available_stock: 4, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 4 }],
            shopee_stock: [],
          },
        },
        {
          model_id: 3310113, model_sku: 'SHO-WHT-42', model_name: 'ขาว, 42',
          price_info: { current_price: 890, original_price: 1090 },
          stock_info_v2: {
            summary_info: { total_available_stock: 2, total_reserved_stock: 1 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 3 }],
            shopee_stock: [],
          },
        },
      ],
    },

    {
      /* SKU ไม่ตรงกับฝั่งไหนเลย และยังไม่ได้จับคู่มือ */
      item_id: 220112,
      item_sku: 'UMB-AUTO-01',
      item_name: 'ร่มพับอัตโนมัติ 3 ตอน',
      item_status: 'NORMAL',
      has_model: false,
      update_time: 1787003400,
      models: [
        {
          model_id: 0, model_sku: 'UMB-AUTO-01', model_name: '',
          price_info: { current_price: 320, original_price: 380 },
          stock_info_v2: {
            summary_info: { total_available_stock: 18, total_reserved_stock: 0 },
            seller_stock: [{ location_id: 'TH-MAIN', stock: 18 }],
            shopee_stock: [],
          },
        },
      ],
    },
  ],

  /* ------------------------------------------------------------------ */
  /* ออเดอร์ที่ยังไม่ปิด — ใช้อธิบายส่วนต่าง                                */
  /* ------------------------------------------------------------------ */
  orders: [
    {
      order_sn: '2608251AB4KX9T', order_status: 'READY_TO_SHIP',
      create_time: 1787003900,
      item_list: [{ item_id: 220101, model_id: 3310011, model_quantity_purchased: 2 }],
    },
    {
      order_sn: '2608251AB7QM2P', order_status: 'UNPAID',
      create_time: 1787004100,
      item_list: [{ item_id: 220101, model_id: 3310011, model_quantity_purchased: 1 }],
    },
    {
      order_sn: '2608251AC1ZZ8L', order_status: 'PROCESSED',
      create_time: 1787004300,
      item_list: [
        { item_id: 220101, model_id: 3310014, model_quantity_purchased: 2 },
        { item_id: 220105, model_id: 3310051, model_quantity_purchased: 4 },
      ],
    },
    {
      order_sn: '2608251AC5RT6D', order_status: 'READY_TO_SHIP',
      create_time: 1787004500,
      item_list: [{ item_id: 220102, model_id: 3310021, model_quantity_purchased: 2 }],
    },
    {
      order_sn: '2608251AD9WW3K', order_status: 'READY_TO_SHIP',
      create_time: 1787004700,
      item_list: [{ item_id: 220104, model_id: 0, model_quantity_purchased: 2 }],
    },
    {
      order_sn: '2608251AE2NN7V', order_status: 'PROCESSED',
      create_time: 1787004900,
      item_list: [{ item_id: 220111, model_id: 3310111, model_quantity_purchased: 2 }],
    },
    {
      /* ปิดจบแล้ว — ต้องไม่ถูกนับเป็นของค้างท่อ */
      order_sn: '2608241XY0PP1A', order_status: 'COMPLETED',
      create_time: 1786900000,
      item_list: [{ item_id: 220103, model_id: 0, model_quantity_purchased: 3 }],
    },
    {
      order_sn: '2608241XY3LL5B', order_status: 'CANCELLED',
      create_time: 1786910000,
      item_list: [{ item_id: 220105, model_id: 3310052, model_quantity_purchased: 2 }],
    },
    {
      order_sn: '2608251AF4HH2C', order_status: 'READY_TO_SHIP',
      create_time: 1787005100,
      item_list: [{ item_id: 220103, model_id: 0, model_quantity_purchased: 1 }],
    },
    {
      order_sn: '2608251AF8KK9E', order_status: 'UNPAID',
      create_time: 1787005300,
      item_list: [{ item_id: 220109, model_id: 3310091, model_quantity_purchased: 1 }],
    },
    {
      order_sn: '2608251AG1DD4F', order_status: 'PROCESSED',
      create_time: 1787005500,
      item_list: [{ item_id: 220111, model_id: 3310113, model_quantity_purchased: 1 }],
    },
    {
      order_sn: '2608251AG6SS8G', order_status: 'READY_TO_SHIP',
      create_time: 1787005700,
      item_list: [{ item_id: 220101, model_id: 3310013, model_quantity_purchased: 1 }],
    },
  ],
};
