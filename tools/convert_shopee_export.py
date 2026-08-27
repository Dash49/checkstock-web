#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
แปลงไฟล์ export จาก Shopee Seller Centre (แบบฟอร์มปรับปรุงสต็อกกลุ่ม
คอลัมน์: ชื่อสินค้า / ชื่อตัวเลือกสินค้า / Parent SKU / เลข SKU / ราคา / คลัง)
ให้เป็น JSON ตามสเปกที่ checkstock-web ต้องการ (docs/data-contract.md)

ใช้งาน:
    python3 convert_shopee_export.py "path/to/export.xlsx" [output.json]

ไม่ต้องติดตั้ง dependency เพิ่ม — .xlsx คือไฟล์ zip ที่มี XML ข้างใน
เลยแกะด้วย zipfile + xml.etree ที่มากับ Python ได้ตรงๆ
"""
import sys
import json
import zipfile
import xml.etree.ElementTree as ET
from datetime import datetime, timezone

NS = {'a': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
LINKED_WAREHOUSE = 'WH-MAIN'  # ต้องตรงกับ CS.config.linkedWarehouse ใน js/config.js


def load_sheet_rows(xlsx_path):
    z = zipfile.ZipFile(xlsx_path)

    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        ss_root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in ss_root:
            text = ''.join(t.text or '' for t in si.iter('{%s}t' % NS['a']))
            shared.append(text)

    sheet_root = ET.fromstring(z.read('xl/worksheets/sheet1.xml'))
    sheet_data = sheet_root.find('a:sheetData', NS)

    def cellval(c):
        t = c.get('t')
        v = c.find('a:v', NS)
        if v is None or v.text is None:
            return ''
        val = v.text
        if t == 's':
            return shared[int(val)]
        return val

    rows = []
    for r in sheet_data.findall('a:row', NS):
        vals = [cellval(c) for c in r.findall('a:c', NS)]
        rows.append(vals)
    return rows


def find_header_row(rows):
    for i, row in enumerate(rows):
        if row and row[0].strip() == 'ชื่อสินค้า':
            return i
    raise ValueError('หา header แถว "ชื่อสินค้า" ไม่เจอ — ไฟล์นี้อาจไม่ใช่ฟอร์แมตที่รองรับ')


def to_number(s):
    if s is None:
        return 0
    s = str(s).strip().replace(',', '')
    if s == '':
        return 0
    try:
        return float(s) if '.' in s else int(s)
    except ValueError:
        return 0


def convert(xlsx_path):
    rows = load_sheet_rows(xlsx_path)
    header_idx = find_header_row(rows)
    data_rows = rows[header_idx + 2:]  # ข้ามแถว header และแถว "จำเป็นต้องกรอก"

    items_by_name = {}
    order = []
    skipped_rows = []

    for row in data_rows:
        row = row + [''] * (7 - len(row))
        product_name, variation_name, parent_sku, variation_sku, price, stock, _reason = row[:7]
        product_name = (product_name or '').strip()
        variation_name = (variation_name or '').strip()
        parent_sku = (parent_sku or '').strip()
        variation_sku = (variation_sku or '').strip()

        if not product_name:
            continue
        if price == '' and stock == '' and not variation_sku and not parent_sku:
            continue  # แถวว่าง/แถว note

        if product_name not in items_by_name:
            items_by_name[product_name] = {
                'item_name': product_name,
                'item_sku': parent_sku,  # เติมทีหลังถ้าไม่มี variant
                'models': [],
            }
            order.append(product_name)

        items_by_name[product_name]['models'].append({
            'model_name': variation_name,
            'model_sku': variation_sku,
            'price': to_number(price),
            'stock': to_number(stock),
        })
        if parent_sku and not items_by_name[product_name]['item_sku']:
            items_by_name[product_name]['item_sku'] = parent_sku

    items_out = []
    next_item_id = 1
    for name in order:
        entry = items_by_name[name]
        has_variant = len(entry['models']) > 1 or any(m['model_name'] for m in entry['models'])
        item_id = next_item_id
        next_item_id += 1

        models_out = []
        next_model_id = 1
        for m in entry['models']:
            stock = m['stock']
            model_id = next_model_id if has_variant else 0
            next_model_id += 1
            model_sku = m['model_sku'] or (entry['item_sku'] if not has_variant else '')
            models_out.append({
                'model_id': model_id,
                'model_sku': model_sku,
                'model_name': m['model_name'],
                'price_info': {'current_price': m['price'], 'original_price': m['price']},
                'stock_info_v2': {
                    'summary_info': {
                        'total_available_stock': stock,
                        'total_reserved_stock': 0,  # ไม่มีในไฟล์ export นี้ — ต้องเติมเองถ้ามีข้อมูลจริง
                    },
                    'seller_stock': [{'location_id': LINKED_WAREHOUSE, 'stock': stock}],
                    'shopee_stock': [],
                },
            })

        items_out.append({
            'item_id': item_id,
            'item_sku': entry['item_sku'] if not has_variant else '',
            'item_name': entry['item_name'],
            'item_status': 'NORMAL',  # ไฟล์นี้ไม่มีคอลัมน์สถานะ ถือว่าเปิดขายทั้งหมด
            'has_model': has_variant,
            'update_time': int(datetime.now(timezone.utc).timestamp()),
            'models': models_out,
        })

    result = {
        'shop_id': 0,
        'shop_name': 'ร้านค้า (นำเข้าจาก Seller Centre)',
        'fetched_at': datetime.now(timezone.utc).isoformat(),
        'region': 'TH',
        'items': items_out,
        'orders': [],  # ไฟล์ export นี้ไม่มีข้อมูลออเดอร์ค้างท่อ — ระบบจะถือว่าไม่มีของค้างท่อ
    }
    return result, skipped_rows


def main():
    if len(sys.argv) < 2:
        print('usage: python3 convert_shopee_export.py <input.xlsx> [output.json]')
        sys.exit(1)
    xlsx_path = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else 'shopee_export.json'

    result, skipped = convert(xlsx_path)
    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)

    n_items = len(result['items'])
    n_models = sum(len(it['models']) for it in result['items'])
    print(f'แปลงเสร็จ: {n_items} สินค้า / {n_models} SKU -> {out_path}')
    if skipped:
        print(f'ข้ามไป {len(skipped)} แถว (ข้อมูลไม่ครบ)')


if __name__ == '__main__':
    main()
