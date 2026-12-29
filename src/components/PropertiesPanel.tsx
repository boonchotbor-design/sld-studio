import React from 'react';
import { Trash2, CheckCircle2, AlertTriangle, Plus } from 'lucide-react';
import { STANDARD_CABLE_SIZES, STANDARD_CB_RATINGS } from '../engine/eit2564';
import type {
  BreakerType,
  CableType,
  CircuitCalcResult,
  LineStyle,
  LoadKind,
  PanelBreakerItem,
  ProjectMeta,
  RacewayType,
  SldEdge,
  SldNode,
  WorkStatus,
} from '../types/electrical';

const BORDER_COLOR_SWATCHES = [
  { label: 'ดำ (มาตรฐาน)', color: '#0f172a' },
  { label: 'เทา (Existing)', color: '#64748b' },
  { label: 'แดง (New)', color: '#dc2626' },
  { label: 'น้ำเงิน', color: '#0284c7' },
  { label: 'เขียว', color: '#16a34a' },
  { label: 'ส้ม', color: '#d97706' },
  { label: 'ม่วง', color: '#9333ea' },
];

const FILL_COLOR_SWATCHES = [
  { label: 'ขาว (ปกติ)', color: '#ffffff' },
  { label: 'เทาอ่อน (Existing)', color: '#f1f5f9' },
  { label: 'แดงอ่อน (New)', color: '#fef2f2' },
  { label: 'ฟ้าอ่อน', color: '#f0f9ff' },
  { label: 'เขียวอ่อน', color: '#f0fdf4' },
  { label: 'เหลืองอ่อน', color: '#fffbeb' },
];

interface PropertiesPanelProps {
  meta: ProjectMeta;
  selectedNode: SldNode | null;
  selectedEdge: SldEdge | null;
  edgeCalc: CircuitCalcResult | null;
  onUpdateMeta: (patch: Partial<ProjectMeta>) => void;
  onUpdateNode: (id: string, patch: Partial<SldNode>) => void;
  onDeleteNode: (id: string) => void;
  onUpdateEdge: (id: string, patch: Partial<SldEdge>) => void;
  onDeleteEdge: (id: string) => void;
}

export const PropertiesPanel: React.FC<PropertiesPanelProps> = ({
  meta,
  selectedNode,
  selectedEdge,
  edgeCalc,
  onUpdateMeta,
  onUpdateNode,
  onDeleteNode,
  onUpdateEdge,
  onDeleteEdge,
}) => {
  if (selectedEdge) {
    return (
      <div className="p-4 space-y-4 text-xs text-slate-200 overflow-y-auto h-full">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <div className="text-[11px] text-sky-400 font-semibold uppercase tracking-wider">
              วงจร / สายป้อน ({selectedEdge.fdrNo})
            </div>
            <div className="text-sm font-bold text-white mt-0.5">
              {edgeCalc ? `${edgeCalc.fromLabel} → ${edgeCalc.toLabel}` : selectedEdge.fdrNo}
            </div>
          </div>
          <button
            onClick={() => onDeleteEdge(selectedEdge.id)}
            className="p-1.5 text-rose-400 hover:bg-rose-950/60 rounded"
            title="ลบสายวงจรนี้"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>

        {/* Calculation Status Card */}
        {edgeCalc && (
          <div
            className={`rounded-lg p-3 border ${
              edgeCalc.checks.overallOk
                ? 'bg-emerald-950/30 border-emerald-700/50'
                : 'bg-rose-950/40 border-rose-700/60'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold mb-1.5">
              {edgeCalc.checks.overallOk ? (
                <>
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span className="text-emerald-300">ผ่านเกณฑ์ วสท. 2564</span>
                </>
              ) : (
                <>
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span className="text-rose-300">ไม่ผ่านเกณฑ์</span>
                </>
              )}
            </div>
            <div className="grid grid-cols-2 gap-y-1 text-[11px] text-slate-300">
              <span>Ib / Id:</span>
              <span className="font-mono text-right">
                {edgeCalc.ibA.toFixed(1)} / {edgeCalc.idA.toFixed(1)} A
              </span>
              <span>พิกัด CB (In):</span>
              <span className="font-mono text-right">{edgeCalc.inA} A</span>
              <span>พิกัดสาย (Iz):</span>
              <span className="font-mono text-right">
                {edgeCalc.izA.toFixed(1)} A (kt={edgeCalc.kt}, kg={edgeCalc.kg})
              </span>
              <span>แรงดันตก (VD / ΣVD):</span>
              <span className="font-mono text-right">
                {edgeCalc.vdPercent.toFixed(2)}% / {edgeCalc.cumVdPercent.toFixed(2)}%
              </span>
              <span>Isc / Icu:</span>
              <span className="font-mono text-right">
                {edgeCalc.iscKa.toFixed(2)} / {edgeCalc.icuKa} kA
              </span>
            </div>
            {edgeCalc.warnings.length > 0 && (
              <ul className="mt-2 pt-2 border-t border-rose-800/50 text-rose-300 space-y-0.5 list-disc list-inside">
                {edgeCalc.warnings.map((w, i) => (
                  <li key={i}>{w}</li>
                ))}
              </ul>
            )}
          </div>
        )}

        {/* Breaker Settings */}
        <div className="space-y-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-300">เครื่องป้องกันกระแสเกิน (CB)</span>
            <div className="flex items-center gap-2.5">
              <label className="flex items-center gap-1 text-[11px] text-amber-300 cursor-pointer" title="เปิด/ปิดสัญลักษณ์ CB บนเส้นสาย">
                <input
                  type="checkbox"
                  checked={selectedEdge.showInlineCb !== false}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      showInlineCb: e.target.checked,
                    })
                  }
                  className="accent-amber-500"
                />
                แสดง CB บนสาย
              </label>
              <label className="flex items-center gap-1 text-[11px] text-sky-300 cursor-pointer">
                <input
                  type="checkbox"
                  checked={selectedEdge.cb.autoSize}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      cb: { ...selectedEdge.cb, autoSize: e.target.checked },
                    })
                  }
                  className="accent-sky-500"
                />
                อัตโนมัติ
              </label>
            </div>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400">ชนิด CB</label>
              <select
                value={selectedEdge.cb.type}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cb: { ...selectedEdge.cb, type: e.target.value as BreakerType },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              >
                <option value="MCB">MCB</option>
                <option value="MCCB">MCCB</option>
                <option value="ACB">ACB</option>
                <option value="RCBO">RCBO (30mA)</option>
                <option value="LBS">LBS</option>
                <option value="FUSE">Fuse</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">พิกัด (AT / A)</label>
              <select
                disabled={selectedEdge.cb.autoSize}
                value={selectedEdge.cb.ratingA}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cb: { ...selectedEdge.cb, ratingA: Number(e.target.value) },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1 disabled:opacity-50"
              >
                {STANDARD_CB_RATINGS.map((r) => (
                  <option key={r} value={r}>
                    {r} A
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">Icu (kA)</label>
              <input
                type="number"
                value={selectedEdge.cb.icuKa}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cb: { ...selectedEdge.cb, icuKa: Number(e.target.value) },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">สถานะปกติ</label>
              <select
                value={selectedEdge.cb.normalState}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cb: { ...selectedEdge.cb, normalState: e.target.value as 'NC' | 'NO' },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              >
                <option value="NC">NC (ปิดปกติ)</option>
                <option value="NO">NO (เปิดปกติ / Tie)</option>
              </select>
            </div>
          </div>
        </div>

        {/* Cable & Raceway Settings */}
        <div className="space-y-2.5 pt-2 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-300">สายไฟฟ้า & ราง/ท่อ (Raceway)</span>
            <label className="flex items-center gap-1.5 text-[11px] text-sky-300 cursor-pointer">
              <input
                type="checkbox"
                checked={selectedEdge.cable.autoSize}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, autoSize: e.target.checked },
                  })
                }
                className="accent-sky-500"
              />
              เลือกขนาดอัตโนมัติ
            </label>
          </div>

          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400">ชนิดสายไฟ</label>
              <select
                value={selectedEdge.cable.type}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, type: e.target.value as CableType },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              >
                <option value="IEC01">IEC01 (THW 70°C)</option>
                <option value="THW">THW</option>
                <option value="CV">CV (XLPE 90°C)</option>
                <option value="CV-FD">CV-FD (ทนไฟ)</option>
                <option value="XLPE">XLPE (MV/HV)</option>
                <option value="NYY">NYY</option>
                <option value="SAC">SAC</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ความยาว (m)</label>
              <input
                type="number"
                min={1}
                value={selectedEdge.cable.lengthM}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, lengthM: Number(e.target.value) },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ขนาดสาย (mm²)</label>
              <select
                disabled={selectedEdge.cable.autoSize}
                value={selectedEdge.cable.sizeMm2}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, sizeMm2: Number(e.target.value) },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1 disabled:opacity-50"
              >
                {STANDARD_CABLE_SIZES.map((s) => (
                  <option key={s} value={s}>
                    {s} mm²
                  </option>
                ))}
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">จำนวนเส้นขนาน (Sets)</label>
              <input
                type="number"
                min={1}
                max={12}
                disabled={selectedEdge.cable.autoSize}
                value={selectedEdge.cable.parallelRuns}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, parallelRuns: Number(e.target.value) },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1 disabled:opacity-50"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">สายเฟส/ชุด (Cores)</label>
              <input
                type="number"
                min={1}
                max={4}
                value={selectedEdge.cable.coresPerRun}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, coresPerRun: Number(e.target.value) || 1 },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
            <div className="grid grid-cols-2 gap-1">
              <div>
                <label className="text-[11px] text-slate-400">N (mm²)</label>
                <input
                  type="number"
                  min={0}
                  value={selectedEdge.cable.neutralSizeMm2}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      cable: { ...selectedEdge.cable, neutralSizeMm2: Number(e.target.value) || 0 },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-1.5 py-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">G (mm²)</label>
                <input
                  type="number"
                  min={0}
                  value={selectedEdge.cable.groundSizeMm2}
                  onChange={(e) =>
                    onUpdateEdge(selectedEdge.id, {
                      cable: { ...selectedEdge.cable, groundSizeMm2: Number(e.target.value) || 0 },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-1.5 py-1"
                />
              </div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ราง/ท่อ (Raceway)</label>
              <select
                value={selectedEdge.cable.racewayType}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, racewayType: e.target.value as RacewayType },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              >
                <option value="WW">WW (Wireway)</option>
                <option value="CY">CY (Cable Tray)</option>
                <option value="IMC">IMC (ท่อเหล็กหนา)</option>
                <option value="EMT">EMT (ท่อเหล็กบาง)</option>
                <option value="HDPE">HDPE (ร้อยท่อใต้ดิน)</option>
                <option value="FREE_AIR">Free Air</option>
                <option value="NONE">ไม่ระบุ</option>
              </select>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ขนาดราง/ท่อ</label>
              <input
                type="text"
                value={selectedEdge.cable.racewaySize}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, racewaySize: e.target.value },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">วงจรในกลุ่ม (kg)</label>
              <input
                type="number"
                min={1}
                max={12}
                value={selectedEdge.cable.circuitsInGroup}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    cable: { ...selectedEdge.cable, circuitsInGroup: Number(e.target.value) },
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
          </div>

          {/* Direct Custom Cable / Conduit / Wireway Text */}
          <div className="pt-1">
            <div className="flex items-center justify-between mb-1">
              <label className="text-[11px] text-sky-300 font-medium">
                ข้อความสายไฟ / ท่อ / Wireway (แก้ไขตรง)
              </label>
              {selectedEdge.customCableText !== undefined && (
                <button
                  onClick={() => onUpdateEdge(selectedEdge.id, { customCableText: undefined })}
                  className="text-[10px] text-amber-300 hover:underline"
                >
                  รีเซ็ตอัตโนมัติ
                </button>
              )}
            </div>
            <textarea
              rows={4}
              value={selectedEdge.customCableText ?? ''}
              onChange={(e) =>
                onUpdateEdge(selectedEdge.id, {
                  customCableText: e.target.value,
                })
              }
              placeholder={
                'ดับเบิลคลิกที่ข้อความบนแบบ หรือพิมพ์ที่นี่ เช่น:\n2 SETS OF\n(3x150-THW\n1x150-THW/N)\nIN 150x100mm. CABLE TRAY'
              }
              className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-[11px] font-mono leading-snug text-slate-100 placeholder:text-slate-600"
            />
          </div>
        </div>

        {/* Label Position */}
        <div className="space-y-1.5 pt-2.5 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-300">ตำแหน่งป้ายข้อความ &amp; CB</span>
            <button
              onClick={() =>
                onUpdateEdge(selectedEdge.id, {
                  labelOffsetX: 0,
                  labelOffsetY: 0,
                  cbPosRatio: 0.42,
                  waypoints: undefined,
                })
              }
              className="text-[10px] text-slate-400 hover:text-amber-300"
            >
              รีเซ็ตตำแหน่ง/เส้น
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[10px] text-slate-400">ขยับซ้าย-ขวา (X)</label>
              <input
                type="number"
                step={5}
                value={selectedEdge.labelOffsetX ?? 0}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    labelOffsetX: Number(e.target.value) || 0,
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
              />
            </div>
            <div>
              <label className="text-[10px] text-slate-400">ขยับขึ้น-ลง (Y)</label>
              <input
                type="number"
                step={5}
                value={selectedEdge.labelOffsetY ?? 0}
                onChange={(e) =>
                  onUpdateEdge(selectedEdge.id, {
                    labelOffsetY: Number(e.target.value) || 0,
                  })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1 font-mono"
              />
            </div>
          </div>
          <div className="flex items-center justify-between pt-1">
            <span className="text-[11px] text-slate-400">ขนาดตัวอักษรสายไฟ</span>
            <div className="flex items-center gap-1">
              <button
                onClick={() =>
                  onUpdateEdge(selectedEdge.id, {
                    fontScale: Math.max(0.5, Number(((selectedEdge.fontScale ?? 1) - 0.1).toFixed(2))),
                  })
                }
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs font-bold"
                title="ลดขนาดตัวอักษร"
              >
                A-
              </button>
              <span className="w-11 text-center font-mono text-[11px] text-sky-300">
                {Math.round((selectedEdge.fontScale ?? 1) * 100)}%
              </span>
              <button
                onClick={() =>
                  onUpdateEdge(selectedEdge.id, {
                    fontScale: Math.min(2.2, Number(((selectedEdge.fontScale ?? 1) + 0.1).toFixed(2))),
                  })
                }
                className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-xs font-bold"
                title="เพิ่มขนาดตัวอักษร"
              >
                A+
              </button>
              {selectedEdge.fontScale !== undefined && selectedEdge.fontScale !== 1 && (
                <button
                  onClick={() => onUpdateEdge(selectedEdge.id, { fontScale: undefined })}
                  className="text-[10px] text-slate-400 hover:text-amber-300 ml-1"
                >
                  รีเซ็ต
                </button>
              )}
            </div>
          </div>
        </div>

        {/* Edge Status & Wire Color */}
        <div className="space-y-2 pt-2.5 border-t border-slate-800">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-300">สถานะ &amp; สีเส้นวงจร</span>
            <button
              onClick={() =>
                onUpdateEdge(selectedEdge.id, {
                  status: undefined,
                  wireColor: undefined,
                  wireStyle: undefined,
                })
              }
              className="text-[10px] text-slate-400 hover:text-amber-300"
            >
              รีเซ็ตสี
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'existing', label: 'ของเดิม (Existing)', color: '#64748b', style: 'dashed' as LineStyle },
                { id: 'new', label: 'ของใหม่ (New)', color: '#dc2626', style: 'solid' as LineStyle },
                { id: 'modify', label: 'ปรับปรุง', color: '#d97706', style: 'solid' as LineStyle },
              ] as { id: WorkStatus; label: string; color: string; style: LineStyle }[]
            ).map((preset) => (
              <button
                key={preset.id}
                onClick={() =>
                  onUpdateEdge(selectedEdge.id, {
                    status: preset.id,
                    wireColor: preset.color,
                    wireStyle: preset.style,
                  })
                }
                className={`px-1.5 py-1 rounded text-[10px] border ${
                  selectedEdge.status === preset.id
                    ? 'border-sky-400 bg-sky-950/60 text-white font-semibold'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            {BORDER_COLOR_SWATCHES.map((sw) => (
              <button
                key={sw.color}
                onClick={() => onUpdateEdge(selectedEdge.id, { wireColor: sw.color })}
                title={sw.label}
                className={`w-5 h-5 rounded border ${
                  selectedEdge.wireColor === sw.color
                    ? 'ring-2 ring-sky-400 border-white'
                    : 'border-slate-600'
                }`}
                style={{ backgroundColor: sw.color }}
              />
            ))}
            <input
              type="color"
              value={selectedEdge.wireColor ?? '#0f172a'}
              onChange={(e) => onUpdateEdge(selectedEdge.id, { wireColor: e.target.value })}
              className="w-6 h-5 p-0 bg-transparent border border-slate-600 rounded cursor-pointer"
              title="เลือกสีเส้นเอง"
            />
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'solid', label: 'เส้นทึบ' },
                { id: 'dashed', label: 'เส้นประ' },
                { id: 'dotted', label: 'เส้นจุด' },
              ] as { id: LineStyle; label: string }[]
            ).map((st) => (
              <button
                key={st.id}
                onClick={() => onUpdateEdge(selectedEdge.id, { wireStyle: st.id })}
                className={`px-2 py-1 rounded text-[10px] border ${
                  selectedEdge.wireStyle === st.id
                    ? 'border-sky-400 bg-sky-950/60 text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>
      </div>
    );
  }

  if (selectedNode) {
    return (
      <div className="p-4 space-y-4 text-xs text-slate-200 overflow-y-auto h-full">
        <div className="flex items-center justify-between border-b border-slate-800 pb-2.5">
          <div>
            <div className="text-[11px] text-amber-400 font-semibold uppercase tracking-wider">
              อุปกรณ์ ({selectedNode.type})
            </div>
            <div className="text-sm font-bold text-white mt-0.5">{selectedNode.label}</div>
          </div>
          <div className="flex items-center gap-1">
            <button
              onClick={() =>
                onUpdateNode(selectedNode.id, {
                  fontScale: Math.max(0.5, Number(((selectedNode.fontScale ?? 1) - 0.1).toFixed(2))),
                })
              }
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-[11px] font-bold text-sky-300"
              title="ลดขนาดตัวอักษรในกล่องนี้"
            >
              A-
            </button>
            <span className="text-[10px] font-mono text-slate-300 w-9 text-center">
              {Math.round((selectedNode.fontScale ?? 1) * 100)}%
            </span>
            <button
              onClick={() =>
                onUpdateNode(selectedNode.id, {
                  fontScale: Math.min(2.2, Number(((selectedNode.fontScale ?? 1) + 0.1).toFixed(2))),
                })
              }
              className="px-1.5 py-1 bg-slate-800 hover:bg-slate-700 border border-slate-700 rounded text-[11px] font-bold text-sky-300"
              title="เพิ่มขนาดตัวอักษรในกล่องนี้"
            >
              A+
            </button>
            <button
              onClick={() => onDeleteNode(selectedNode.id)}
              className="p-1.5 text-rose-400 hover:bg-rose-950/60 rounded ml-1"
              title="ลบอุปกรณ์นี้"
            >
              <Trash2 className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Node Status & Custom Colors (Existing vs New) */}
        <div className="space-y-2 rounded-lg border border-slate-800 bg-slate-950/60 p-2.5">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-sky-300 text-[11px]">
              สถานะงาน &amp; แต่งสีกรอบ
            </span>
            <button
              onClick={() =>
                onUpdateNode(selectedNode.id, {
                  status: undefined,
                  borderColor: undefined,
                  fillColor: undefined,
                  borderStyle: undefined,
                })
              }
              className="text-[10px] text-slate-400 hover:text-amber-300"
            >
              รีเซ็ตสี
            </button>
          </div>
          <div className="grid grid-cols-3 gap-1">
            {(
              [
                {
                  id: 'existing',
                  label: 'ของเดิม (Existing)',
                  border: '#64748b',
                  fill: '#f8fafc',
                  style: 'dashed' as LineStyle,
                },
                {
                  id: 'new',
                  label: 'ของใหม่ (New)',
                  border: '#dc2626',
                  fill: '#fef2f2',
                  style: 'solid' as LineStyle,
                },
                {
                  id: 'modify',
                  label: 'ปรับปรุง (Mod)',
                  border: '#d97706',
                  fill: '#fffbeb',
                  style: 'solid' as LineStyle,
                },
              ] as {
                id: WorkStatus;
                label: string;
                border: string;
                fill: string;
                style: LineStyle;
              }[]
            ).map((preset) => (
              <button
                key={preset.id}
                onClick={() =>
                  onUpdateNode(selectedNode.id, {
                    status: preset.id,
                    borderColor: preset.border,
                    fillColor: preset.fill,
                    borderStyle: preset.style,
                  })
                }
                className={`px-1.5 py-1 rounded text-[10px] border ${
                  selectedNode.status === preset.id
                    ? 'border-sky-400 bg-sky-950/70 text-white font-semibold'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {preset.label}
              </button>
            ))}
          </div>

          <div>
            <div className="text-[10px] text-slate-400 mb-1">สีกรอบ (Border)</div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {BORDER_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.color}
                  onClick={() => onUpdateNode(selectedNode.id, { borderColor: sw.color })}
                  title={sw.label}
                  className={`w-5 h-5 rounded border ${
                    selectedNode.borderColor === sw.color
                      ? 'ring-2 ring-sky-400 border-white'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: sw.color }}
                />
              ))}
              <input
                type="color"
                value={selectedNode.borderColor ?? '#0f172a'}
                onChange={(e) => onUpdateNode(selectedNode.id, { borderColor: e.target.value })}
                className="w-6 h-5 p-0 bg-transparent border border-slate-600 rounded cursor-pointer"
                title="เลือกสีกรอบเอง"
              />
            </div>
          </div>

          <div>
            <div className="text-[10px] text-slate-400 mb-1">สีพื้นหลัง (Fill)</div>
            <div className="flex items-center gap-1.5 flex-wrap">
              {FILL_COLOR_SWATCHES.map((sw) => (
                <button
                  key={sw.color}
                  onClick={() => onUpdateNode(selectedNode.id, { fillColor: sw.color })}
                  title={sw.label}
                  className={`w-5 h-5 rounded border ${
                    selectedNode.fillColor === sw.color
                      ? 'ring-2 ring-sky-400 border-sky-400'
                      : 'border-slate-600'
                  }`}
                  style={{ backgroundColor: sw.color }}
                />
              ))}
              <input
                type="color"
                value={selectedNode.fillColor ?? '#ffffff'}
                onChange={(e) => onUpdateNode(selectedNode.id, { fillColor: e.target.value })}
                className="w-6 h-5 p-0 bg-transparent border border-slate-600 rounded cursor-pointer"
                title="เลือกสีพื้นหลังเอง"
              />
            </div>
          </div>

          <div className="grid grid-cols-3 gap-1">
            {(
              [
                { id: 'solid', label: 'กรอบทึบ' },
                { id: 'dashed', label: 'กรอบประ' },
                { id: 'dotted', label: 'กรอบจุด' },
              ] as { id: LineStyle; label: string }[]
            ).map((st) => (
              <button
                key={st.id}
                onClick={() => onUpdateNode(selectedNode.id, { borderStyle: st.id })}
                className={`px-2 py-1 rounded text-[10px] border ${
                  selectedNode.borderStyle === st.id
                    ? 'border-sky-400 bg-sky-950/70 text-white'
                    : 'border-slate-700 bg-slate-900 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {st.label}
              </button>
            ))}
          </div>
        </div>

        <div className="space-y-2.5">
          <div>
            <label className="text-[11px] text-slate-400">ชื่ออุปกรณ์ / ตู้ไฟฟ้า</label>
            <input
              type="text"
              value={selectedNode.label}
              onChange={(e) => onUpdateNode(selectedNode.id, { label: e.target.value })}
              className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">รายละเอียดเพิ่มเติม</label>
            <input
              type="text"
              value={selectedNode.sublabel ?? ''}
              onChange={(e) => onUpdateNode(selectedNode.id, { sublabel: e.target.value })}
              className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400">ความกว้างกรอบ (W)</label>
              <input
                type="number"
                min={110}
                step={10}
                value={selectedNode.width}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, { width: Math.max(110, Number(e.target.value)) })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ความสูงกรอบ (H)</label>
              <input
                type="number"
                min={48}
                step={10}
                value={selectedNode.height}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, { height: Math.max(48, Number(e.target.value)) })
                }
                className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
              />
            </div>
          </div>

          {selectedNode.type === 'transformer' && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              <div>
                <label className="text-[11px] text-slate-400">ขนาดหม้อแปลง (kVA)</label>
                <input
                  type="number"
                  value={selectedNode.props.kva ?? 250}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      props: { ...selectedNode.props, kva: Number(e.target.value) },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">%Impedance (uk)</label>
                <input
                  type="number"
                  step={0.5}
                  value={selectedNode.props.ukPercent ?? 4}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      props: { ...selectedNode.props, ukPercent: Number(e.target.value) },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                />
              </div>
            </div>
          )}

          {selectedNode.type === 'text_box' && (
            <div className="space-y-2 pt-2 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-semibold text-amber-300">
                  ข้อความในกล่อง (Note / คำอธิบาย)
                </label>
                <div className="flex gap-1">
                  <button
                    onClick={() =>
                      onUpdateNode(selectedNode.id, {
                        props: { ...selectedNode.props, textAlign: 'left' },
                      })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] border ${
                      (selectedNode.props.textAlign ?? 'left') === 'left'
                        ? 'border-sky-400 bg-sky-950/60 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    ชิดซ้าย
                  </button>
                  <button
                    onClick={() =>
                      onUpdateNode(selectedNode.id, {
                        props: { ...selectedNode.props, textAlign: 'center' },
                      })
                    }
                    className={`px-1.5 py-0.5 rounded text-[10px] border ${
                      selectedNode.props.textAlign === 'center'
                        ? 'border-sky-400 bg-sky-950/60 text-white'
                        : 'border-slate-700 bg-slate-900 text-slate-400'
                    }`}
                  >
                    กึ่งกลาง
                  </button>
                </div>
              </div>
              <textarea
                rows={6}
                value={selectedNode.props.noteText ?? ''}
                onChange={(e) =>
                  onUpdateNode(selectedNode.id, {
                    props: { ...selectedNode.props, noteText: e.target.value },
                  })
                }
                placeholder="พิมพ์รายละเอียด / หมายเหตุที่ต้องการอธิบาย..."
                className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1.5 text-[11px] leading-relaxed text-slate-100"
              />
            </div>
          )}

          {selectedNode.type === 'load' && (
            <div className="grid grid-cols-2 gap-2 pt-2 border-t border-slate-800">
              <div>
                <label className="text-[11px] text-slate-400">กำลังไฟฟ้า (kW)</label>
                <input
                  type="number"
                  step={0.1}
                  value={selectedNode.props.kw ?? 1}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      props: { ...selectedNode.props, kw: Number(e.target.value) },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">Power Factor</label>
                <input
                  type="number"
                  step={0.01}
                  min={0.5}
                  max={1}
                  value={selectedNode.props.pf ?? 0.9}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      props: { ...selectedNode.props, pf: Number(e.target.value) },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                />
              </div>
              <div>
                <label className="text-[11px] text-slate-400">เฟส (Phase)</label>
                <select
                  value={selectedNode.props.phase ?? '3P'}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      props: {
                        ...selectedNode.props,
                        phase: e.target.value as '3P' | 'L1' | 'L2' | 'L3',
                      },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                >
                  <option value="3P">3 เฟส (3P)</option>
                  <option value="L1">1 เฟส - L1</option>
                  <option value="L2">1 เฟส - L2</option>
                  <option value="L3">1 เฟส - L3</option>
                </select>
              </div>
              <div>
                <label className="text-[11px] text-slate-400">ประเภทโหลด</label>
                <select
                  value={selectedNode.props.loadKind ?? 'general'}
                  onChange={(e) =>
                    onUpdateNode(selectedNode.id, {
                      props: { ...selectedNode.props, loadKind: e.target.value as LoadKind },
                    })
                  }
                  className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                >
                  <option value="ups_load">IT / UPS Load</option>
                  <option value="pac_hvac">Precision AC (PAC)</option>
                  <option value="ac">AIR (เครื่องปรับอากาศ)</option>
                  <option value="rectifier">RECTIFIER (AC/DC)</option>
                  <option value="motor_pump">มอเตอร์ / ปั๊ม</option>
                  <option value="ev_charger">EV Charger</option>
                  <option value="lighting">แสงสว่าง</option>
                  <option value="receptacle">เต้ารับ</option>
                  <option value="water_heater">เครื่องทำน้ำอุ่น</option>
                  <option value="general">โหลดทั่วไป</option>
                </select>
              </div>
            </div>
          )}

          {['mdb', 'edp', 'db', 'i_ups', 'o_ups', 'ats', 'mts', 'gcp'].includes(selectedNode.type) && (() => {
            const branches = selectedNode.props.branches ?? [];
            const mainCbs = selectedNode.props.mainCbs ?? (selectedNode.props.mainCb ? [selectedNode.props.mainCb] : []);

            const addMainCb = () => {
              const nextIdx = mainCbs.length + 1;
              const newMain: PanelBreakerItem = {
                id: `mcb-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
                circuitNo: `M${nextIdx}`,
                type: 'MCCB',
                ratingA: selectedNode.props.busBarA ?? 400,
                frameA: selectedNode.props.busBarA ?? 400,
                poles: 3,
                icuKa: 35,
                status: 'ACTIVE',
                targetLabel: nextIdx === 1 ? 'MAIN' : nextIdx === 2 ? 'BYPASS' : `MAIN ${nextIdx}`,
              };
              const nextMains = [...mainCbs, newMain];
              const nextWidth = Math.max(selectedNode.width, Math.min(640, Math.max(175, nextMains.length * 105 + 24, branches.length * 64 + 24)));
              const nextHeight = Math.max(selectedNode.height, 130);
              onUpdateNode(selectedNode.id, {
                width: nextWidth,
                height: nextHeight,
                props: { ...selectedNode.props, mainCb: undefined, mainCbs: nextMains },
              });
            };

            const updateMainCb = (mId: string, patch: Partial<PanelBreakerItem>) => {
              const nextMains = mainCbs.map((m) => (m.id === mId ? { ...m, ...patch } : m));
              onUpdateNode(selectedNode.id, {
                props: { ...selectedNode.props, mainCb: undefined, mainCbs: nextMains },
              });
            };

            const removeMainCb = (mId: string) => {
              const nextMains = mainCbs.filter((m) => m.id !== mId);
              onUpdateNode(selectedNode.id, {
                props: { ...selectedNode.props, mainCb: undefined, mainCbs: nextMains },
              });
            };

            const addBranch = (status: 'ACTIVE' | 'SPARE' | 'SPACE') => {
              const nextNo = String(branches.length + 1);
              const newItem: PanelBreakerItem = {
                id: `br-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`,
                circuitNo: nextNo,
                type: 'MCCB',
                ratingA: status === 'SPACE' ? 0 : 40,
                frameA: 100,
                poles: 3,
                icuKa: 25,
                status,
                targetLabel:
                  status === 'SPACE'
                    ? 'SPACE'
                    : status === 'SPARE'
                    ? `SPARE`
                    : `FEEDER ${nextNo}`,
              };
              const nextBranches = [...branches, newItem];
              const isLc = selectedNode.props.busLayout === 'loadcenter';
              const rows = Math.ceil(nextBranches.length / 2);
              const nextWidth = isLc
                ? Math.max(selectedNode.width, 260)
                : Math.max(selectedNode.width, Math.min(640, Math.max(175, nextBranches.length * 64 + 24, mainCbs.length * 105 + 24)));
              const nextHeight = isLc
                ? Math.max(selectedNode.height, 95 + rows * 30)
                : Math.max(selectedNode.height, mainCbs.length > 0 ? 140 : 115);
              onUpdateNode(selectedNode.id, {
                width: nextWidth,
                height: nextHeight,
                props: { ...selectedNode.props, branches: nextBranches },
              });
            };

            const updateBranch = (brId: string, patch: Partial<PanelBreakerItem>) => {
              const nextBranches = branches.map((b) => (b.id === brId ? { ...b, ...patch } : b));
              onUpdateNode(selectedNode.id, {
                props: { ...selectedNode.props, branches: nextBranches },
              });
            };

            const removeBranch = (brId: string) => {
              const nextBranches = branches.filter((b) => b.id !== brId);
              onUpdateNode(selectedNode.id, {
                props: { ...selectedNode.props, branches: nextBranches },
              });
            };

            return (
              <div className="space-y-3 pt-2 border-t border-slate-800">
                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="text-[11px] text-slate-400">พิกัดบัสบาร์ (A)</label>
                    <input
                      type="number"
                      value={selectedNode.props.busBarA ?? 400}
                      onChange={(e) =>
                        onUpdateNode(selectedNode.id, {
                          props: { ...selectedNode.props, busBarA: Number(e.target.value) },
                        })
                      }
                      className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] text-slate-400">รูปแบบการจัดวางเบรกเกอร์</label>
                    <select
                      value={selectedNode.props.busLayout ?? 'horizontal'}
                      onChange={(e) => {
                        const mode = e.target.value as 'horizontal' | 'loadcenter';
                        const rows = Math.ceil(branches.length / 2);
                        onUpdateNode(selectedNode.id, {
                          width: mode === 'loadcenter' ? Math.max(selectedNode.width, 260) : selectedNode.width,
                          height: mode === 'loadcenter' ? Math.max(selectedNode.height, 95 + rows * 30) : selectedNode.height,
                          props: { ...selectedNode.props, busLayout: mode },
                        });
                      }}
                      className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
                    >
                      <option value="horizontal">Switchboard (แนวนอน)</option>
                      <option value="loadcenter">Load Center (ซ้าย-ขวา)</option>
                    </select>
                  </div>
                  <div className="col-span-2 flex items-center pt-0.5">
                    <label className="flex items-center gap-1.5 cursor-pointer text-slate-300">
                      <input
                        type="checkbox"
                        checked={Boolean(selectedNode.props.isolatedGround)}
                        onChange={(e) =>
                          onUpdateNode(selectedNode.id, {
                            props: { ...selectedNode.props, isolatedGround: e.target.checked },
                          })
                        }
                        className="accent-sky-500"
                      />
                      IG ≤ 1Ω (AIS-G14)
                    </label>
                  </div>
                </div>

                {/* Main Circuit Breakers inside Panel (Multiple supported) */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-amber-300">
                      Main Circuit Breakers ({mainCbs.length})
                    </span>
                    <button
                      onClick={addMainCb}
                      className="flex items-center gap-1 px-2 py-0.5 rounded bg-amber-600/80 hover:bg-amber-500 text-white text-[11px]"
                    >
                      <Plus className="w-3 h-3" />
                      เพิ่ม Main CB
                    </button>
                  </div>

                  {mainCbs.length === 0 ? (
                    <div className="text-[11px] text-slate-500 text-center py-1.5">
                      ยังไม่มี Main CB ในตู้ กด + เพิ่ม Main CB (เพิ่มได้หลายลูก)
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-52 overflow-y-auto pr-1">
                      {mainCbs.map((m) => (
                        <div
                          key={m.id}
                          className="bg-slate-900 border border-slate-800 rounded p-1.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <input
                              type="text"
                              value={m.targetLabel}
                              onChange={(e) => updateMainCb(m.id, { targetLabel: e.target.value })}
                              className="flex-1 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px] font-semibold text-amber-200"
                              placeholder="MAIN / BYPASS / TEST LOAD"
                            />
                            <button
                              onClick={() => removeMainCb(m.id)}
                              className="p-0.5 text-rose-400 hover:bg-rose-950/60 rounded"
                              title="ลบ Main CB"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          <div className="grid grid-cols-3 gap-1">
                            <select
                              value={m.type}
                              onChange={(e) =>
                                updateMainCb(m.id, { type: e.target.value as BreakerType })
                              }
                              className="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                            >
                              <option value="MCCB">MCCB</option>
                              <option value="ACB">ACB</option>
                              <option value="MCB">MCB</option>
                            </select>
                            <select
                              value={m.ratingA}
                              onChange={(e) =>
                                updateMainCb(m.id, { ratingA: Number(e.target.value) })
                              }
                              className="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                            >
                              {STANDARD_CB_RATINGS.map((r) => (
                                <option key={r} value={r}>
                                  {r}AT
                                </option>
                              ))}
                            </select>
                            <div className="flex gap-1">
                              <select
                                value={m.poles}
                                onChange={(e) =>
                                  updateMainCb(m.id, { poles: Number(e.target.value) as 1 | 3 | 4 })
                                }
                                className="w-1/2 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                              >
                                <option value={3}>3P</option>
                                <option value={4}>4P</option>
                              </select>
                              <input
                                type="number"
                                value={m.icuKa}
                                onChange={(e) =>
                                  updateMainCb(m.id, { icuKa: Number(e.target.value) })
                                }
                                className="w-1/2 bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                                title="Icu (kA)"
                              />
                            </div>
                          </div>
                          <div className="flex items-center gap-1 pt-0.5">
                            {(
                              [
                                { id: 'existing', label: 'Existing', color: '#64748b' },
                                { id: 'new', label: 'New', color: '#dc2626' },
                                { id: 'modify', label: 'Mod', color: '#d97706' },
                              ] as { id: WorkStatus; label: string; color: string }[]
                            ).map((st) => (
                              <button
                                key={st.id}
                                onClick={() =>
                                  updateMainCb(m.id, { workStatus: st.id, color: st.color })
                                }
                                className={`px-1.5 py-0.5 rounded text-[9px] border ${
                                  m.workStatus === st.id
                                    ? 'border-sky-400 bg-sky-950/70 text-white font-semibold'
                                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                            <input
                              type="color"
                              value={m.color ?? '#0f172a'}
                              onChange={(e) => updateMainCb(m.id, { color: e.target.value })}
                              className="w-5 h-4 p-0 bg-transparent border border-slate-700 rounded cursor-pointer ml-auto"
                              title="เลือกสีเบรกเกอร์"
                            />
                            {(m.workStatus || m.color) && (
                              <button
                                onClick={() =>
                                  updateMainCb(m.id, { workStatus: undefined, color: undefined })
                                }
                                className="text-[9px] text-slate-400 hover:text-amber-300 px-1"
                                title="รีเซ็ตสีเบรกเกอร์"
                              >
                                รีเซ็ต
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Branch Circuits inside Panel */}
                <div className="bg-slate-950/70 border border-slate-800 rounded-lg p-2.5 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-sky-300">
                      Branch Circuits ({branches.length})
                    </span>
                    <div className="flex gap-1">
                      <button
                        onClick={() => addBranch('ACTIVE')}
                        className="px-1.5 py-0.5 rounded bg-sky-600 hover:bg-sky-500 text-white text-[10px]"
                      >
                        + Branch
                      </button>
                      <button
                        onClick={() => addBranch('SPARE')}
                        className="px-1.5 py-0.5 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-[10px]"
                      >
                        + Spare
                      </button>
                      <button
                        onClick={() => addBranch('SPACE')}
                        className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px]"
                      >
                        + Space
                      </button>
                    </div>
                  </div>

                  {branches.length === 0 ? (
                    <div className="text-[11px] text-slate-500 text-center py-2">
                      ยังไม่มี Branch CB ในตู้ กด + Branch เพื่อเพิ่ม
                    </div>
                  ) : (
                    <div className="space-y-1.5 max-h-60 overflow-y-auto pr-1">
                      {branches.map((br) => (
                        <div
                          key={br.id}
                          className="bg-slate-900 border border-slate-800 rounded p-1.5 space-y-1"
                        >
                          <div className="flex items-center justify-between gap-1">
                            <span className="font-mono text-[10px] font-bold text-sky-300">
                              #{br.circuitNo}
                            </span>
                            <input
                              type="text"
                              value={br.targetLabel}
                              onChange={(e) => updateBranch(br.id, { targetLabel: e.target.value })}
                              className="flex-1 bg-slate-950 border border-slate-800 rounded px-1.5 py-0.5 text-[11px]"
                              placeholder="ชื่อโหลด / SPARE"
                            />
                            <button
                              onClick={() => removeBranch(br.id)}
                              className="p-0.5 text-rose-400 hover:bg-rose-950/60 rounded"
                              title="ลบ"
                            >
                              <Trash2 className="w-3 h-3" />
                            </button>
                          </div>
                          {br.status !== 'SPACE' && (
                            <div className="grid grid-cols-3 gap-1">
                              <select
                                value={br.type}
                                onChange={(e) =>
                                  updateBranch(br.id, { type: e.target.value as BreakerType })
                                }
                                className="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                              >
                                <option value="MCCB">MCCB</option>
                                <option value="MCB">MCB</option>
                                <option value="RCBO">RCBO</option>
                              </select>
                              <select
                                value={br.ratingA}
                                onChange={(e) =>
                                  updateBranch(br.id, { ratingA: Number(e.target.value) })
                                }
                                className="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                              >
                                {STANDARD_CB_RATINGS.map((r) => (
                                  <option key={r} value={r}>
                                    {r}AT
                                  </option>
                                ))}
                              </select>
                              <select
                                value={br.poles}
                                onChange={(e) =>
                                  updateBranch(br.id, {
                                    poles: Number(e.target.value) as 1 | 3 | 4,
                                  })
                                }
                                className="bg-slate-950 border border-slate-800 rounded px-1 py-0.5 text-[10px]"
                              >
                                <option value={1}>1P</option>
                                <option value={3}>3P</option>
                                <option value={4}>4P</option>
                              </select>
                            </div>
                          )}
                          <div className="flex items-center gap-1 pt-0.5">
                            {(
                              [
                                { id: 'existing', label: 'Existing', color: '#64748b' },
                                { id: 'new', label: 'New', color: '#dc2626' },
                                { id: 'modify', label: 'Mod', color: '#d97706' },
                              ] as { id: WorkStatus; label: string; color: string }[]
                            ).map((st) => (
                              <button
                                key={st.id}
                                onClick={() =>
                                  updateBranch(br.id, { workStatus: st.id, color: st.color })
                                }
                                className={`px-1.5 py-0.5 rounded text-[9px] border ${
                                  br.workStatus === st.id
                                    ? 'border-sky-400 bg-sky-950/70 text-white font-semibold'
                                    : 'border-slate-800 bg-slate-950 text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                {st.label}
                              </button>
                            ))}
                            <input
                              type="color"
                              value={br.color ?? '#0f172a'}
                              onChange={(e) => updateBranch(br.id, { color: e.target.value })}
                              className="w-5 h-4 p-0 bg-transparent border border-slate-700 rounded cursor-pointer ml-auto"
                              title="เลือกสีเบรกเกอร์"
                            />
                            {(br.workStatus || br.color) && (
                              <button
                                onClick={() =>
                                  updateBranch(br.id, { workStatus: undefined, color: undefined })
                                }
                                className="text-[9px] text-slate-400 hover:text-amber-300 px-1"
                                title="รีเซ็ตสีเบรกเกอร์"
                              >
                                รีเซ็ต
                              </button>
                            )}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}
        </div>
      </div>
    );
  }

  // Default: Project Metadata Inspector
  return (
    <div className="p-4 space-y-3 text-xs text-slate-200 overflow-y-auto h-full">
      <div className="border-b border-slate-800 pb-2">
        <div className="text-[11px] text-sky-400 font-semibold uppercase tracking-wider">
          ข้อมูลโครงการ (Project Info)
        </div>
        <div className="text-slate-400 text-[11px] mt-0.5">
          คลิกเลือกอุปกรณ์หรือสายวงจรบนแบบเพื่อแก้ไขค่าเฉพาะจุด
        </div>
      </div>

      <div className="space-y-2.5">
        <div>
          <label className="text-[11px] text-slate-400">ชื่อโครงการ</label>
          <input
            type="text"
            value={meta.projectName}
            onChange={(e) => onUpdateMeta({ projectName: e.target.value })}
            className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
          />
        </div>
        <div>
          <label className="text-[11px] text-slate-400">เจ้าของโครงการ / ลูกค้า</label>
          <input
            type="text"
            value={meta.customer}
            onChange={(e) => onUpdateMeta({ customer: e.target.value })}
            className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2.5 py-1.5"
          />
        </div>
        <div className="grid grid-cols-2 gap-2">
          <div>
            <label className="text-[11px] text-slate-400">เลขที่เอกสาร</label>
            <input
              type="text"
              value={meta.docNo}
              onChange={(e) => onUpdateMeta({ docNo: e.target.value })}
              className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">การไฟฟ้า</label>
            <select
              value={meta.utility}
              onChange={(e) => onUpdateMeta({ utility: e.target.value as 'MEA' | 'PEA' })}
              className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
            >
              <option value="PEA">กฟภ. (PEA)</option>
              <option value="MEA">กฟน. (MEA)</option>
            </select>
          </div>
          <div>
            <label className="text-[11px] text-slate-400">อุณหภูมิอากาศ (°C)</label>
            <input
              type="number"
              value={meta.ambientAirC}
              onChange={(e) => onUpdateMeta({ ambientAirC: Number(e.target.value) })}
              className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
            />
          </div>
          <div>
            <label className="text-[11px] text-slate-400">HV Fault (MVA)</label>
            <input
              type="number"
              value={meta.hvFaultMva}
              onChange={(e) => onUpdateMeta({ hvFaultMva: Number(e.target.value) })}
              className="w-full mt-0.5 bg-slate-900 border border-slate-700 rounded px-2 py-1"
            />
          </div>
        </div>

        {/* Title Box & Drawing Frame Size */}
        <div className="pt-2.5 border-t border-slate-800 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-sky-400 font-semibold">
              ขนาด Title Box &amp; กรอบแบบ
            </span>
            <button
              onClick={() =>
                onUpdateMeta({
                  frameWidth: 1420,
                  frameHeight: 1060,
                  titleWidth: 192,
                  titleFontScale: 1,
                })
              }
              className="text-[10px] text-amber-300 hover:underline"
            >
              รีเซ็ต A3
            </button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <div>
              <label className="text-[11px] text-slate-400">ความกว้าง Title Box</label>
              <div className="flex items-center gap-1 mt-0.5">
                <button
                  onClick={() =>
                    onUpdateMeta({ titleWidth: Math.max(130, (meta.titleWidth ?? 192) - 20) })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  -
                </button>
                <input
                  type="number"
                  min={130}
                  max={440}
                  step={10}
                  value={meta.titleWidth ?? 192}
                  onChange={(e) =>
                    onUpdateMeta({
                      titleWidth: Math.max(130, Math.min(440, Number(e.target.value) || 192)),
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-mono"
                />
                <button
                  onClick={() =>
                    onUpdateMeta({ titleWidth: Math.min(440, (meta.titleWidth ?? 192) + 20) })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ขนาดตัวอักษร Title</label>
              <div className="flex items-center gap-1 mt-0.5">
                <button
                  onClick={() =>
                    onUpdateMeta({
                      titleFontScale: Math.max(
                        0.7,
                        Number(((meta.titleFontScale ?? 1) - 0.1).toFixed(1))
                      ),
                    })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  -
                </button>
                <div className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-mono">
                  {(meta.titleFontScale ?? 1).toFixed(1)}x
                </div>
                <button
                  onClick={() =>
                    onUpdateMeta({
                      titleFontScale: Math.min(
                        1.6,
                        Number(((meta.titleFontScale ?? 1) + 0.1).toFixed(1))
                      ),
                    })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ความกว้างกรอบแบบ</label>
              <div className="flex items-center gap-1 mt-0.5">
                <button
                  onClick={() =>
                    onUpdateMeta({ frameWidth: Math.max(820, (meta.frameWidth ?? 1420) - 100) })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  -
                </button>
                <input
                  type="number"
                  min={820}
                  step={50}
                  value={meta.frameWidth ?? 1420}
                  onChange={(e) =>
                    onUpdateMeta({
                      frameWidth: Math.max(820, Number(e.target.value) || 1420),
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-mono"
                />
                <button
                  onClick={() =>
                    onUpdateMeta({ frameWidth: (meta.frameWidth ?? 1420) + 100 })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  +
                </button>
              </div>
            </div>
            <div>
              <label className="text-[11px] text-slate-400">ความสูงกรอบแบบ</label>
              <div className="flex items-center gap-1 mt-0.5">
                <button
                  onClick={() =>
                    onUpdateMeta({ frameHeight: Math.max(620, (meta.frameHeight ?? 1060) - 80) })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  -
                </button>
                <input
                  type="number"
                  min={620}
                  step={50}
                  value={meta.frameHeight ?? 1060}
                  onChange={(e) =>
                    onUpdateMeta({
                      frameHeight: Math.max(620, Number(e.target.value) || 1060),
                    })
                  }
                  className="w-full bg-slate-900 border border-slate-700 rounded px-2 py-1 text-center font-mono"
                />
                <button
                  onClick={() =>
                    onUpdateMeta({ frameHeight: (meta.frameHeight ?? 1060) + 80 })
                  }
                  className="px-2 py-1 bg-slate-800 hover:bg-slate-700 rounded font-bold"
                >
                  +
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
