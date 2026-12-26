import React, { useState } from 'react';
import { FileSpreadsheet } from 'lucide-react';
import type { BoqItem, ProjectMeta } from '../types/electrical';
import { exportBoqToExcel } from '../utils/exportBoq';

interface BoqViewProps {
  meta: ProjectMeta;
  boq: BoqItem[];
}

export const BoqView: React.FC<BoqViewProps> = ({ meta, boq }) => {
  const [prices, setPrices] = useState<Record<number, number>>({});
  const [allowances, setAllowances] = useState<Record<number, number>>({});

  const enriched = boq.map((item) => {
    const allowance = allowances[item.no] ?? item.allowancePercent;
    const unitPrice = prices[item.no] ?? item.unitPrice;
    const orderQty = Math.ceil(item.qty * (1 + allowance / 100));
    const total = orderQty * unitPrice;
    return { ...item, allowancePercent: allowance, unitPrice, orderQty, total };
  });

  const subTotal = enriched.reduce((s, x) => s + x.total, 0);
  const vat = subTotal * 0.07;
  const grandTotal = subTotal + vat;

  return (
    <div className="p-6 bg-slate-950 text-slate-100 h-full overflow-auto">
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              BOQ · รายการประมาณราคาและวัสดุอุปกรณ์ไฟฟ้า
            </h2>
            <p className="text-xs text-slate-400">
              ถอดแบบอัตโนมัติจาก SLD · ปรับ % เผื่อ และราคา/หน่วยในตาราง แล้วกด Export Excel (.xlsx) พร้อมสูตร
            </p>
          </div>
          <button
            onClick={() => exportBoqToExcel(meta, enriched)}
            className="flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow"
          >
            <FileSpreadsheet className="w-4 h-4" />
            Export BOQ (.xlsx)
          </button>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/50">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-slate-300 border-b border-slate-800">
                <th className="p-2.5 w-12">ลำดับ</th>
                <th className="p-2.5">หมวด</th>
                <th className="p-2.5">รายการ</th>
                <th className="p-2.5">สเปค / มาตรฐาน</th>
                <th className="p-2.5 text-right">ตามแบบ</th>
                <th className="p-2.5">หน่วย</th>
                <th className="p-2.5 text-right">เผื่อ %</th>
                <th className="p-2.5 text-right">สั่งซื้อ</th>
                <th className="p-2.5 text-right">ราคา/หน่วย</th>
                <th className="p-2.5 text-right">รวม (บาท)</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {enriched.map((item) => (
                <tr key={item.no} className="hover:bg-slate-800/40">
                  <td className="p-2.5 font-mono text-slate-400">{item.no}</td>
                  <td className="p-2.5 text-sky-300 font-medium">{item.category}</td>
                  <td className="p-2.5 font-semibold text-white">{item.name}</td>
                  <td className="p-2.5 text-slate-400 max-w-xs">
                    <div>{item.spec}</div>
                    <div className="text-[10px] text-slate-500">{item.standard}</div>
                  </td>
                  <td className="p-2.5 font-mono text-right">{item.qty.toFixed(1)}</td>
                  <td className="p-2.5 text-slate-300">{item.unit}</td>
                  <td className="p-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      max={100}
                      value={item.allowancePercent}
                      onChange={(e) =>
                        setAllowances((prev) => ({
                          ...prev,
                          [item.no]: Number(e.target.value),
                        }))
                      }
                      className="w-14 bg-amber-950/40 border border-amber-700/50 rounded px-1.5 py-0.5 text-right font-mono text-amber-200"
                    />
                  </td>
                  <td className="p-2.5 font-mono text-right font-semibold text-emerald-300">
                    {item.orderQty}
                  </td>
                  <td className="p-2.5 text-right">
                    <input
                      type="number"
                      min={0}
                      value={item.unitPrice}
                      onChange={(e) =>
                        setPrices((prev) => ({
                          ...prev,
                          [item.no]: Number(e.target.value),
                        }))
                      }
                      className="w-24 bg-amber-950/40 border border-amber-700/50 rounded px-1.5 py-0.5 text-right font-mono text-amber-200"
                    />
                  </td>
                  <td className="p-2.5 font-mono text-right text-white">
                    {item.total.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot className="bg-slate-900 border-t border-slate-700 font-semibold">
              <tr>
                <td colSpan={9} className="p-2.5 text-right text-slate-300">
                  รวมทั้งสิ้น (ไม่รวม VAT)
                </td>
                <td className="p-2.5 text-right font-mono text-white">
                  {subTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </td>
              </tr>
              <tr>
                <td colSpan={9} className="p-2.5 text-right text-slate-400">
                  VAT 7%
                </td>
                <td className="p-2.5 text-right font-mono text-slate-300">
                  {vat.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </td>
              </tr>
              <tr>
                <td colSpan={9} className="p-2.5 text-right text-emerald-300">
                  รวมทั้งสิ้นสุทธิ
                </td>
                <td className="p-2.5 text-right font-mono text-emerald-300 text-sm">
                  {grandTotal.toLocaleString('th-TH', { minimumFractionDigits: 2 })}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </div>
    </div>
  );
};
