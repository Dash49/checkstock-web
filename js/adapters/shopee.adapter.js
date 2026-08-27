/* ==========================================================================
 * adapters/shopee.adapter.js
 * แปลงผลลัพธ์ดิบจาก Shopee Open API ให้เป็น "รูปแบบกลาง" ที่ตัวเทียบใช้
 *
 * ทั้งระบบรู้จักแค่รูปแบบกลาง เวลาเปลี่ยนไปใช้ marketplace อื่น
 * ให้เขียน adapter ตัวใหม่ที่คืนค่ารูปแบบเดียวกัน — ตัวเทียบไม่ต้องแก้
 * ========================================================================== */
window.CS = window.CS || {};
CS.adapters = CS.adapters || {};

CS.adapters.shopee = (function () {
  'use strict';

  /**
   * @param {Object} raw ผลลัพธ์ดิบ (โครงเหมือน CS.mock.shopee)
   * @returns {{source:string, fetchedAt:string, shopId:number, shopName:string,
   *            rows:Array, pipeline:Object, skipped:Array}}
   */
  function normalize(raw) {
    if (!raw || !Array.isArray(raw.items)) {
      throw new Error('ข้อมูล Shopee ไม่ถูกต้อง: ต้องมีคีย์ "items" เป็น array');
    }

    const cfg = CS.config;
    const pipeline = buildPipeline(raw.orders || [], cfg.pipelineOrderStatus);
    const rows = [];
    const skipped = [];

    raw.items.forEach((item) => {
      const active = cfg.activeItemStatus.indexOf(item.item_status) !== -1;
      const models = Array.isArray(item.models) && item.models.length
        ? item.models
        : [syntheticModel(item)];

      models.forEach((m) => {
        const stock = m.stock_info_v2 || {};
        const summary = stock.summary_info || {};
        const sellerStock = sumStock(stock.seller_stock);
        const warehouseStock = sumStock(stock.shopee_stock);
        const reserved = num(summary.total_reserved_stock);
        const reported = num(summary.total_available_stock);

        /* ยอดที่เอาไปเทียบกับ POS ต้องเป็นของที่อยู่ "ที่ร้าน" เท่านั้น
           ของฝากคลัง Shopee ไม่ได้อยู่ในคลังของร้าน จึงไม่นับ (ปรับได้ใน config) */
        const base = cfg.includeShopeeWarehouseStock
          ? sellerStock + warehouseStock
          : sellerStock;
        const availableForCompare = Math.max(0, base - reserved);

        const key = item.item_id + ':' + (m.model_id || 0);
        const row = {
          key,
          itemId: item.item_id,
          modelId: m.model_id || 0,
          itemSku: (item.item_sku || '').trim(),
          modelSku: (m.model_sku || '').trim(),
          sku: (m.model_sku || item.item_sku || '').trim(),
          itemName: item.item_name || '',
          modelName: m.model_name || '',
          displayName: m.model_name ? item.item_name + ' — ' + m.model_name : item.item_name,
          itemStatus: item.item_status || 'UNKNOWN',
          active,
          sellerStock,
          warehouseStock,
          reserved,
          availableReported: reported,
          availableForCompare,
          price: num(m.price_info && m.price_info.current_price),
          updateTime: item.update_time ? new Date(item.update_time * 1000).toISOString() : null,
          inPipeline: pipeline[key] ? pipeline[key].qty : 0,
          pipelineOrders: pipeline[key] ? pipeline[key].orders : [],
        };

        if (active) rows.push(row);
        else skipped.push(row);
      });
    });

    return {
      source: 'shopee',
      fetchedAt: raw.fetched_at || new Date().toISOString(),
      shopId: raw.shop_id,
      shopName: raw.shop_name || ('ร้าน #' + raw.shop_id),
      rows,
      pipeline,
      skipped,
    };
  }

  /** รวมจำนวนสินค้าในออเดอร์ที่ยังไม่ปิด แยกตาม item:model */
  function buildPipeline(orders, statuses) {
    const map = {};
    orders.forEach((o) => {
      if (statuses.indexOf(o.order_status) === -1) return;
      (o.item_list || []).forEach((li) => {
        const key = li.item_id + ':' + (li.model_id || 0);
        if (!map[key]) map[key] = { qty: 0, orders: [] };
        map[key].qty += num(li.model_quantity_purchased);
        map[key].orders.push({
          orderSn: o.order_sn,
          status: o.order_status,
          qty: num(li.model_quantity_purchased),
          createTime: o.create_time ? new Date(o.create_time * 1000).toISOString() : null,
        });
      });
    });
    return map;
  }

  /** สินค้าที่ไม่มีตัวเลือก — สร้าง model เทียมให้โครงสร้างเหมือนกันหมด */
  function syntheticModel(item) {
    return {
      model_id: 0,
      model_sku: item.item_sku || '',
      model_name: '',
      price_info: item.price_info || {},
      stock_info_v2: item.stock_info_v2 || {
        summary_info: { total_available_stock: 0, total_reserved_stock: 0 },
        seller_stock: [], shopee_stock: [],
      },
    };
  }

  function sumStock(list) {
    if (!Array.isArray(list)) return 0;
    return list.reduce((a, s) => a + num(s.stock), 0);
  }

  function num(v) {
    const n = Number(v);
    return Number.isFinite(n) ? n : 0;
  }

  return { normalize };
})();
