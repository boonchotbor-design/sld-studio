import React from 'react';
import { CheckCircle2, AlertTriangle, Printer } from 'lucide-react';
import type { DesignAnalysisResult, ProjectMeta } from '../types/electrical';

interface CalculationReportViewProps {
  meta: ProjectMeta;
  analysis: DesignAnalysisResult;
  onJumpToCircuit: (edgeId: string) => void;
}

export const CalculationReportView: React.FC<CalculationReportViewProps> = ({
  meta,
  analysis,
  onJumpToCircuit,
}) => {
  const { summary, buses, circuits } = analysis;
  const busList = Object.values(buses);

  // Build simple TCC curves (log-log) for top 5 largest circuits
  const topCircuits = [...circuits]
    .sort((a, b) => b.inA - a.inA)
    .slice(0, 5);
  const tccColors = ['#f59e0b', '#38bdf8', '#10b981', '#a855f7', '#ec4899'];

  const xToPx = (amps: number) => {
    const minLog = Math.log10(10);
    const maxLog = Math.log10(50000);
    const clamped = Math.max(10, Math.min(50000, amps));
    return 60 + ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * 520;
  };
  const yToPx = (sec: number) => {
    const minLog = Math.log10(0.01);
    const maxLog = Math.log10(1000);
    const clamped = Math.max(0.01, Math.min(1000, sec));
    return 260 - ((Math.log10(clamped) - minLog) / (maxLog - minLog)) * 230;
  };

  return (
    <div className="p-6 bg-slate-950 text-slate-100 h-full overflow-auto">
      <div className="max-w-7xl mx-auto space-y-6">
        {/* Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-4">
          <div>
            <h2 className="text-xl font-bold text-white">
              รายการคำนวณออกแบบระบบไฟฟ้า (มาตรฐาน วสท. 2564 · IEC 60909)
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              โครงการ: {meta.projectName} · ลูกค้า: {meta.customer} · เอกสาร: {meta.docNo} Rev.{meta.rev}
            </p>
          </div>
          <button
            onClick={() => window.print()}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-medium"
          >
            <Printer className="w-4 h-4" />
            พิมพ์รายงาน PDF
          </button>
        </div>

        {/* 1. Design Summary Cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">โหลดรวม / หม้อแปลง</div>
            <div className="text-lg font-bold text-white mt-1">
              {summary.totalLoadKva.toFixed(1)} kVA
            </div>
            <div className="text-xs text-sky-400 mt-0.5">
              ใช้งาน {summary.transformerLoadingPercent.toFixed(1)}% ของ {summary.transformerKva} kVA
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">แรงดันตกสะสมสูงสุด (ΣVD ≤ 5%)</div>
            <div
              className={`text-lg font-bold mt-1 ${
                summary.maxCumVdPercent <= 5 ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {summary.maxCumVdPercent.toFixed(2)}%
            </div>
            <div className="text-xs text-slate-400 truncate mt-0.5">
              จุดปลายทาง: {summary.maxCumVdCircuit}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">ตัวประกอบกำลัง (PF) &amp; สมดุลเฟส</div>
            <div className="text-lg font-bold text-white mt-1">
              PF {summary.overallPf.toFixed(2)}
            </div>
            <div className="text-xs text-amber-300 mt-0.5">
              {summary.recommendedCapKvar > 0
                ? `แนะนำ Cap ${summary.recommendedCapKvar} kvar`
                : 'PF ≥ 0.95 (ผ่านเกณฑ์)'}
            </div>
          </div>

          <div className="bg-slate-900 border border-slate-800 rounded-xl p-3.5">
            <div className="text-[11px] text-slate-400">ผลการตรวจสอบทุกวงจร</div>
            <div
              className={`text-lg font-bold mt-1 ${
                summary.overallPass ? 'text-emerald-400' : 'text-rose-400'
              }`}
            >
              {summary.passedCircuits} / {summary.totalCircuits} ผ่าน
            </div>
            <div className="text-xs text-slate-400 mt-0.5">
              ไม่สมดุลเฟสหลัก {summary.imbalancePercent.toFixed(1)}% (≤ 20%)
            </div>
          </div>
        </div>

        {/* 2. Bus Phase Balance */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">สรุปโหลดรายตู้และการจัดสมดุลเฟส (L1 / L2 / L3)</h3>
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
            {busList.map((b) => (
              <div key={b.nodeId} className="bg-slate-950/70 border border-slate-800 rounded-lg p-3 text-xs space-y-1.5">
                <div className="flex justify-between font-semibold">
                  <span className="text-sky-300">{b.label}</span>
                  <span className="font-mono text-slate-300">Isc {b.iscKa.toFixed(2)} kA</span>
                </div>
                <div className="text-slate-400">
                  {b.totalKw.toFixed(1)} kW · {b.totalKva.toFixed(1)} kVA · PF {b.pf.toFixed(2)}
                </div>
                <div className="grid grid-cols-3 gap-1 font-mono text-[11px] pt-1">
                  <div className="bg-slate-900 px-2 py-1 rounded">L1: {b.l1A.toFixed(1)}A</div>
                  <div className="bg-slate-900 px-2 py-1 rounded">L2: {b.l2A.toFixed(1)}A</div>
                  <div className="bg-slate-900 px-2 py-1 rounded">L3: {b.l3A.toFixed(1)}A</div>
                </div>
                <div className={`text-[11px] ${b.imbalancePercent <= 20 ? 'text-emerald-400' : 'text-amber-400'}`}>
                  ความไม่สมดุล: {b.imbalancePercent.toFixed(1)}% {b.imbalancePercent <= 20 ? '(สมดุล)' : '(ควรปรับเฟส)'}
                </div>
              </div>
            ))}
          </div>
        </div>

        {/* 3. Full Calculation Table */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">ตารางสรุปรายการคำนวณรายวงจร (วสท. 2564)</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-[11px] text-left border-collapse">
              <thead>
                <tr className="bg-slate-900 text-slate-300 border-b border-slate-800">
                  <th className="p-2">#</th>
                  <th className="p-2">วงจร</th>
                  <th className="p-2 text-right">Ib (A)</th>
                  <th className="p-2 text-right">Id (A)</th>
                  <th className="p-2 text-right">In (A)</th>
                  <th className="p-2">สายไฟ</th>
                  <th className="p-2 text-right">It (A)</th>
                  <th className="p-2 text-right">kt·kg</th>
                  <th className="p-2 text-right">Iz (A)</th>
                  <th className="p-2 text-right">VD%</th>
                  <th className="p-2 text-right">ΣVD%</th>
                  <th className="p-2 text-right">Isc (kA)</th>
                  <th className="p-2 text-right">Icu (kA)</th>
                  <th className="p-2 text-right">G (mm²)</th>
                  <th className="p-2 text-center">ผล</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/60">
                {circuits.map((c, idx) => (
                  <tr
                    key={c.edgeId}
                    onClick={() => onJumpToCircuit(c.edgeId)}
                    className="hover:bg-slate-800/40 cursor-pointer"
                  >
                    <td className="p-2 font-mono text-slate-400">{idx + 1}</td>
                    <td className="p-2 font-medium text-white">
                      {c.fromLabel} → {c.toLabel}
                    </td>
                    <td className="p-2 font-mono text-right">{c.ibA.toFixed(1)}</td>
                    <td className="p-2 font-mono text-right">{c.idA.toFixed(1)}</td>
                    <td className="p-2 font-mono text-right text-amber-300">{c.inA}</td>
                    <td className="p-2 font-mono text-emerald-300">{c.cableDesc}</td>
                    <td className="p-2 font-mono text-right">{c.itA.toFixed(0)}</td>
                    <td className="p-2 font-mono text-right">
                      {(c.kt * c.kg).toFixed(2)}
                    </td>
                    <td
                      className={`p-2 font-mono text-right ${
                        c.checks.ampacityOk ? 'text-slate-200' : 'text-rose-400 font-bold'
                      }`}
                    >
                      {c.izA.toFixed(1)}
                    </td>
                    <td className="p-2 font-mono text-right">{c.vdPercent.toFixed(2)}</td>
                    <td
                      className={`p-2 font-mono text-right ${
                        c.checks.vdOk ? 'text-slate-200' : 'text-rose-400 font-bold'
                      }`}
                    >
                      {c.cumVdPercent.toFixed(2)}
                    </td>
                    <td className="p-2 font-mono text-right">{c.iscKa.toFixed(2)}</td>
                    <td
                      className={`p-2 font-mono text-right ${
                        c.checks.icuOk ? 'text-slate-200' : 'text-rose-400 font-bold'
                      }`}
                    >
                      {c.icuKa}
                    </td>
                    <td className="p-2 font-mono text-right">{c.groundMm2}</td>
                    <td className="p-2 text-center">
                      {c.checks.overallOk ? (
                        <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 inline" />
                      ) : (
                        <AlertTriangle className="w-3.5 h-3.5 text-rose-400 inline" />
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* 4. TCC Coordination Chart */}
        <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-4 space-y-3">
          <h3 className="text-sm font-bold text-white">
            กราฟ Time-Current Characteristic (TCC) &amp; การเลือกสรร (Selectivity)
          </h3>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 items-center">
            <svg viewBox="0 0 620 300" className="lg:col-span-2 w-full bg-slate-950 rounded-lg border border-slate-800">
              {/* Log Grid */}
              {[10, 100, 1000, 10000].map((a) => (
                <g key={a}>
                  <line x1={xToPx(a)} y1={20} x2={xToPx(a)} y2={260} stroke="#1e293b" />
                  <text x={xToPx(a)} y={278} textAnchor="middle" fill="#64748b" fontSize={10}>
                    {a >= 1000 ? `${a / 1000}k` : a} A
                  </text>
                </g>
              ))}
              {[0.01, 0.1, 1, 10, 100, 1000].map((t) => (
                <g key={t}>
                  <line x1={60} y1={yToPx(t)} x2={580} y2={yToPx(t)} stroke="#1e293b" />
                  <text x={52} y={yToPx(t) + 3} textAnchor="end" fill="#64748b" fontSize={10}>
                    {t}s
                  </text>
                </g>
              ))}

              {/* Main Isc vertical line */}
              {summary.mainIscKa > 0 && (
                <g>
                  <line
                    x1={xToPx(summary.mainIscKa * 1000)}
                    y1={20}
                    x2={xToPx(summary.mainIscKa * 1000)}
                    y2={260}
                    stroke="#ef4444"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={xToPx(summary.mainIscKa * 1000) - 4}
                    y={32}
                    textAnchor="end"
                    fill="#f87171"
                    fontSize={10}
                  >
                    Isc {summary.mainIscKa.toFixed(1)} kA
                  </text>
                </g>
              )}

              {/* TCC Curves */}
              {topCircuits.map((c, idx) => {
                const inA = c.inA;
                const iInst = inA * 8;
                const pts = [
                  `${xToPx(inA * 1.15)},${yToPx(800)}`,
                  `${xToPx(inA * 1.5)},${yToPx(120)}`,
                  `${xToPx(inA * 3)},${yToPx(12)}`,
                  `${xToPx(iInst)},${yToPx(1.2)}`,
                  `${xToPx(iInst)},${yToPx(0.02)}`,
                  `${xToPx(Math.max(iInst * 2, c.icuKa * 1000))},${yToPx(0.02)}`,
                ].join(' ');
                return (
                  <polyline
                    key={c.edgeId}
                    fill="none"
                    stroke={tccColors[idx % tccColors.length]}
                    strokeWidth={2}
                    points={pts}
                  />
                );
              })}
            </svg>

            <div className="space-y-2 text-xs">
              <div className="text-slate-400 font-semibold">วงจรที่แสดงบนกราฟ TCC:</div>
              {topCircuits.map((c, idx) => (
                <div key={c.edgeId} className="flex items-center gap-2 bg-slate-950/70 p-2 rounded border border-slate-800">
                  <span
                    className="w-3 h-3 rounded-full shrink-0"
                    style={{ backgroundColor: tccColors[idx % tccColors.length] }}
                  />
                  <div className="min-w-0">
                    <div className="font-semibold text-white truncate">{c.toLabel}</div>
                    <div className="text-[11px] text-slate-400 font-mono">
                      {c.cbDesc} · Im ≈ {c.inA * 8} A
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
