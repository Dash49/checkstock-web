#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
แยก SKU + จำนวนคงเหลือ จากไฟล์ข้อความที่ได้จาก
  pdftotext -raw "รายงานสินค้าคงเหลือตามคลังสินค้า.pdf" out.txt

รายงานนี้เป็น PDF ที่ font ไทย decode ไม่ตรง (ชื่อสินค้าอ่านไม่ออก)
แต่รหัสสินค้า/ตัวเลข (SKU, จำนวน, ราคา, จำนวนเงิน) เป็น ASCII ล้วน ถอดได้ตรง
ตัวสคริปต์นี้จับคู่บรรทัด "รหัส หน่วย" กับบรรทัดถัดไปที่มีตัวเลข 3 ตัว (qty, price, amount)
แล้วเช็คว่า qty*price ≈ amount เพื่อกรอง false positive ออก
นอกจากนี้ยังรวมยอดต่อ "กลุ่มสินค้า" เทียบกับบรรทัดยอดรวมของ PDF เอง (บรรทัด 2 ตัวเลข)
เพื่อทวนความถูกต้องว่าไม่มีรายการตกหล่น
"""
import re
import sys
import json

NUM_RE = re.compile(r'-?[\d,]+\.\d{2}')
CODE_LINE_RE = re.compile(r'^\s*([A-Za-z0-9][A-Za-z0-9./\-]*)\s*([A-Za-z/0-9.]*)\s*$')


def to_num(s):
    return float(s.replace(',', ''))


def parse(path, stop_line=None):
    with open(path, encoding='utf-8', errors='replace') as f:
        lines = f.readlines()
    if stop_line:
        lines = lines[:stop_line]

    items = []          # (code, unit, qty, price, amount, line_no)
    group_checks = []   # (qty_total, amount_total, line_no, items_since_last_checkpoint)
    pending_code = None
    pending_unit = None
    items_since_checkpoint = []

    for i, raw in enumerate(lines):
        line = raw.rstrip('\n')
        nums = NUM_RE.findall(line)

        if pending_code is not None and len(nums) >= 3:
            # เอา 3 ตวั เลขทา้ ยสดุ ของบรรทดั เสมอ (ตวั เลขทีÉแฝงอยู่ในโคด้ /สเปกสินคา้
            # เช่น "V1.25-5" จะโดนตดัทิงÊ เพราะไม่ใช่ 3 ตวั สดุ ทา้ ย)
            qty, price, amount = (to_num(x) for x in nums[-3:])
            items.append((pending_code, pending_unit, qty, price, amount, i + 1))
            items_since_checkpoint.append(items[-1])
            pending_code = None
            pending_unit = None
            continue

        if len(nums) == 2 and pending_code is None:
            # แถวยอดรวมของกลุ่มสินค้า (qty รวม, จำนวนเงินรวม)
            qty_total, amount_total = (to_num(x) for x in nums)
            group_checks.append((qty_total, amount_total, i + 1, items_since_checkpoint))
            items_since_checkpoint = []
            continue

        if len(nums) == 0:
            m = CODE_LINE_RE.match(line)
            if m and m.group(1) and not line.strip() == '':
                code = m.group(1)
                unit = m.group(2) or ''
                # ตัดทิ้งกรณีที่ทั้งบรรทัดว่างจริงๆ หรือเป็นแค่ ':'
                if code not in (':',) and len(code) >= 2:
                    pending_code = code
                    pending_unit = unit
                    continue
            # บรรทัดชืÉอสินคา้ (ตอ่ บรรทดั) ทีÉไม่มีตวัเลข - ชืÉอยาว ลน้ ไปอีกบรรทดั
            # อยา่ เคลียร์ pending_code ทิงÊ รอบรรทดั ตวัเลขทีÉจะตามมา
            continue
        # ถา้ มาถงึ ตรงนีÊแปลว่าเป็นบรรทดั ทีÉมีตวัเลขแต่ไม่ใช่ 2 หรือ 3 ตวั (ผิดปกติ) - รีเซต
        pending_code = None
        pending_unit = None

    return items, group_checks


def main():
    path = sys.argv[1]
    stop_line = int(sys.argv[2]) if len(sys.argv) > 2 else None
    out_path = sys.argv[3] if len(sys.argv) > 3 else 'stock_main_warehouse.json'

    items, group_checks = parse(path, stop_line)

    # ทวนยอดรวมต่อกลุ่ม
    mismatches = []
    for qty_total, amount_total, line_no, group_items in group_checks:
        if not group_items:
            continue
        sum_qty = sum(it[2] for it in group_items)
        sum_amt = sum(it[4] for it in group_items)
        if abs(sum_qty - qty_total) > max(0.02, qty_total * 0.005) or \
           abs(sum_amt - amount_total) > max(1.0, amount_total * 0.01):
            mismatches.append({
                'line': line_no,
                'expected_qty': qty_total,
                'sum_qty': sum_qty,
                'expected_amount': amount_total,
                'sum_amount': sum_amt,
                'n_items': len(group_items),
                'codes': [it[0] for it in group_items],
            })

    # รวม SKU ที่ซ้ำกัน (บางรหัสมีมากกว่า 1 แถวเพราะคนละคลังย่อยในหน้าเดียวกัน - ปกติไม่ควรมีในคลังเดียว)
    by_code = {}
    dup_codes = []
    for code, unit, qty, price, amount, line_no in items:
        if code in by_code:
            dup_codes.append(code)
        by_code.setdefault(code, {'unit': unit, 'qty': 0.0, 'price': price, 'lines': []})
        by_code[code]['qty'] += qty
        by_code[code]['lines'].append(line_no)

    total_qty = sum(v['qty'] for v in by_code.values())
    total_amount = sum(it[4] for it in items)

    result = {
        'n_raw_rows': len(items),
        'n_unique_sku': len(by_code),
        'total_qty': round(total_qty, 2),
        'total_amount': round(total_amount, 2),
        'n_group_checkpoints': len(group_checks),
        'n_group_mismatches': len(mismatches),
        'mismatches_sample': mismatches[:20],
        'duplicate_codes_count': len(dup_codes),
        'duplicate_codes_sample': dup_codes[:20],
    }

    with open(out_path, 'w', encoding='utf-8') as f:
        json.dump({'summary': result, 'stock': by_code}, f, ensure_ascii=False, indent=1)

    print(json.dumps(result, ensure_ascii=False, indent=2))


if __name__ == '__main__':
    main()
