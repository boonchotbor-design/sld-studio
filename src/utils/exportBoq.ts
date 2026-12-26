import * as XLSX from 'xlsx';
import type { BoqItem, ProjectMeta } from '../types/electrical';

export function exportBoqToExcel(meta: ProjectMeta, boq: BoqItem[]): void {
  const rows: (string | number | { f: string })[][] = [
    [`BOQ · รายการวัสดุอุปกรณ์ไฟฟ้าสำหรับจัดซื้อ — ${meta.projectName}`],
    [
      `ลูกค้า ${meta.customer} · สถานที่ ${meta.location} · เลขที่เอกสาร ${meta.docNo} Rev. ${meta.rev} · ${meta.date} · ระบบ 3 เฟส 4 สาย 230/400 V, 50 Hz`,
    ],
    [
      'กรอกราคาต่อหน่วย / ปรับ % เผื่อ · ช่องรวมคำนวณอัตโนมัติ · สเปคตามผลคำนวณมาตรฐาน วสท. 2564',
    ],
    [],
    [
      'ลำดับ',
      'หมวด',
      'รายการ',
      'สเปค / รายละเอียด',
      'มาตรฐาน',
      'จำนวนตามแบบ',
      'หน่วย',
      'เผื่อ %',
      'จำนวนสั่งซื้อ',
      'ราคา/หน่วย (บาท)',
      'รวม (บาท)',
      'ตำแหน่ง / หมายเหตุ',
    ],
  ];

  let currentCat = '';
  const dataRowIndices: number[] = [];

  for (const item of boq) {
    if (item.category !== currentCat) {
      currentCat = item.category;
      rows.push([currentCat]);
    }
    const excelRowNum = rows.length + 1;
    dataRowIndices.push(excelRowNum);
    rows.push([
      item.no,
      item.category,
      item.name,
      item.spec,
      item.standard,
      Number(item.qty.toFixed(1)),
      item.unit,
      item.allowancePercent,
      { f: `ROUNDUP(F${excelRowNum}*(1+H${excelRowNum}/100),0)` },
      item.unitPrice || 0,
      { f: `I${excelRowNum}*J${excelRowNum}` },
      item.remark,
    ]);
  }

  const firstData = dataRowIndices[0] ?? 6;
  const lastData = dataRowIndices[dataRowIndices.length - 1] ?? 6;
  rows.push([]);
  const subTotalRow = rows.length + 1;
  rows.push(['', '', '', '', '', '', '', '', '', 'รวมทั้งสิ้น (ไม่รวม VAT)', { f: `SUM(K${firstData}:K${lastData})` }]);
  const vatRow = rows.length + 1;
  rows.push(['', '', '', '', '', '', '', '', '', 'VAT 7%', { f: `K${subTotalRow}*0.07` }]);
  rows.push(['', '', '', '', '', '', '', '', '', 'รวมทั้งสิ้น', { f: `K${subTotalRow}+K${vatRow}` }]);

  const ws = XLSX.utils.aoa_to_sheet(rows);
  ws['!cols'] = [
    { wch: 7 },
    { wch: 20 },
    { wch: 32 },
    { wch: 48 },
    { wch: 24 },
    { wch: 13 },
    { wch: 8 },
    { wch: 9 },
    { wch: 13 },
    { wch: 16 },
    { wch: 16 },
    { wch: 26 },
  ];

  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'BOQ');
  const safeName = meta.docNo.replace(/[^a-zA-Z0-9_-]/g, '_');
  XLSX.writeFile(wb, `BOQ-${safeName}.xlsx`);
}
