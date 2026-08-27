#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
แยก SKU + ราคาหลัก (คอลัมน์ S = ราคาขายออนไลน์ Shopee/Tiktok) จาก "Stock Online.xlsx"
ไฟล์นี้มีตารางย่อย 21 หมวดวางเรียงข้างกันในชีตเดียว แต่ละหมวดกว้าง 39 คอลัมน์ (A..AM)
header จริงอยู่แถว 7 ของแต่ละบล็อก ข้อมูลเริ่มแถว 8

คอลัมน์ในแต่ละบล็อก (offset จากคอลัมน์แรกของบล็อก, 0-indexed):
  0  สถานะสินค้า
  1  Product ID   <- ใช้เป็น SKU หลัก
  2  Barcode
  3  Category
  4  ชื่อกลุ่มย่อย 1
  5  Product Name
  6  Uom
  ...
  18 ระดับ 2 (=ราคาขายออนไลน์ Shopee/Tiktok)   <- คอลัมน์ S ที่ต้องการ
"""
import sys
import json
import zipfile
import xml.etree.ElementTree as ET

NS = {'a': 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'}
BLOCK_WIDTH = 39
HEADER_ROW = 7
DATA_START_ROW = 8

OFFSET_PRODUCT_ID = 1
OFFSET_BARCODE = 2
OFFSET_CATEGORY = 3
OFFSET_SUBGROUP = 4
OFFSET_NAME = 5
OFFSET_UOM = 6
OFFSET_PRICE_S = 18  # ระดับ 2 = ราคาขายออนไลน์ Shopee/Tiktok


def col_num(letters):
    n = 0
    for ch in letters:
        n = n * 26 + (ord(ch) - ord('A') + 1)
    return n


def load_rows(xlsx_path):
    import re
    z = zipfile.ZipFile(xlsx_path)
    shared = []
    if 'xl/sharedStrings.xml' in z.namelist():
        root = ET.fromstring(z.read('xl/sharedStrings.xml'))
        for si in root:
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

    rows = {}
    for r in sheet_data.findall('a:row', NS):
        row_num = int(r.get('r'))
        row_cells = {}
        for c in r.findall('a:c', NS):
            ref = c.get('r')
            m = re.match(r'([A-Z]+)(\d+)', ref)
            colnum = col_num(m.group(1))
            row_cells[colnum] = cellval(c)
        rows[row_num] = row_cells
    return rows


def to_num(s):
    if s is None or s == '':
        return None
    try:
        return float(str(s).replace(',', ''))
    except ValueError:
        return None


def find_block_starts(rows):
    """หาตำแหน่งคอลัมน์เริ่มต้นของแต่ละบล็อกจากคำว่า "หมวด" ในแถว 3 จริงๆ
    (บล็อกแต่ละอันไม่ได้กว้างเท่ากันเป๊ะ - บล็อกที่ Ş มีคอลัมน์แทรกเพิ่ม Ś คอลัมน์)"""
    row3 = rows.get(3, {})
    starts = sorted(c for c in row3 if row3[c].strip() == 'หมวด')
    return starts


def extract(xlsx_path):
    rows = load_rows(xlsx_path)
    max_row = max(rows.keys())
    block_starts = find_block_starts(rows)
    n_blocks = len(block_starts)

    products = {}
    dup_ids = []

    for start_col in block_starts:
        base = start_col - 1  # 0-indexed offset ของคอลัมน์แรกในบล็อกนี้
        for row_num in range(DATA_START_ROW, max_row + 1):
            row = rows.get(row_num)
            if not row:
                continue
            product_id = row.get(base + 1 + OFFSET_PRODUCT_ID, '').strip()
            barcode = row.get(base + 1 + OFFSET_BARCODE, '').strip()
            name = row.get(base + 1 + OFFSET_NAME, '').strip()
            if not product_id and not barcode:
                continue
            if not name:
                # แถวว่าง/ช่องว่างระหว่างหมวด
                continue
            sku = product_id or barcode
            price = to_num(row.get(base + 1 + OFFSET_PRICE_S, ''))
            category = row.get(base + 1 + OFFSET_CATEGORY, '').strip()
            subgroup = row.get(base + 1 + OFFSET_SUBGROUP, '').strip()
            uom = row.get(base + 1 + OFFSET_UOM, '').strip()

            if sku in products:
                dup_ids.append(sku)
            products[sku] = {
                'sku': sku,
                'barcode': barcode,
                'name': name,
                'category': category,
                'subgroup': subgroup,
                'uom': uom,
                'price_online': price,
            }

    return products, dup_ids, n_blocks


def main():
    xlsx_path = sys.argv[1]
    out_path = sys.argv[2] if len(sys.argv) > 2 else 'price_master.json'

    products, dup_ids, n_blocks = extract(xlsx_path)

    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump(list(products.values()), f, ensure_ascii=False, indent=1)

    print(json.dumps({
        'n_blocks_found': n_blocks,
        'n_products': len(products),
        'n_with_price': sum(1 for p in products.values() if p['price_online'] is not None),
        'n_duplicate_sku': len(dup_ids),
        'duplicate_sample': dup_ids[:10],
    }, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
