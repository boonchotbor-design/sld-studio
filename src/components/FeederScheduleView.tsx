import React from 'react';
import { CheckCircle2, AlertTriangle } from 'lucide-react';
import type { CircuitCalcResult, ProjectMeta } from '../types/electrical';

interface FeederScheduleViewProps {
  meta: ProjectMeta;
  circuits: CircuitCalcResult[];
  onJumpToCircuit: (edgeId: string) => void;
}

export const FeederScheduleView: React.FC<FeederScheduleViewProps> = ({
  meta,
  circuits,
  onJumpToCircuit,
}) => {
  return (
    <div className="p-6 bg-slate-950 text-slate-100 h-full overflow-auto">
      <div className="max-w-7xl mx-auto space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-800 pb-3">
          <div>
            <h2 className="text-lg font-bold text-white">
              ตารางสายป้อนและโหลด (Feeder &amp; Load Schedule — AIS Tender Format)
            </h2>
            <p className="text-xs text-slate-400">
              โครงการ: {meta.projectName} · เลขที่: {meta.docNo} · คลิกที่แถวเพื่อไปยังวงจรบนแบบ SLD
            </p>
          </div>
          <span className="text-xs px-2.5 py-1 rounded bg-slate-900 border border-slate-700 text-slate-300">
            ทั้งหมด {circuits.length} วงจร
          </span>
        </div>

        <div className="overflow-x-auto rounded-lg border border-slate-800 bg-slate-900/50">
          <table className="w-full text-xs text-left border-collapse">
            <thead>
              <tr className="bg-slate-900 text-slate-300 border-b border-slate-800">
                <th className="p-2.5 border-r border-slate-800">FDR No.</th>
                <th className="p-2.5 text-right">VA (L1)</th>
                <th className="p-2.5 text-right">VA (L2)</th>
                <th className="p-2.5 text-right border-r border-slate-800">VA (L3)</th>
                <th className="p-2.5">From</th>
                <th className="p-2.5 border-r border-slate-800">To</th>
                <th className="p-2.5 border-r border-slate-800">Breaker / Icu</th>
                <th className="p-2.5 border-r border-slate-800">Conductors (IEC01/CV)</th>
                <th className="p-2.5 border-r border-slate-800">Raceway</th>
                <th className="p-2.5 text-right">ยาว (m)</th>
                <th className="p-2.5 text-right">ΣVD %</th>
                <th className="p-2.5 text-right">Isc (kA)</th>
                <th className="p-2.5 text-center">ผล</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/70">
              {circuits.map((c) => (
                <tr
                  key={c.edgeId}
                  onClick={() => onJumpToCircuit(c.edgeId)}
                  className="hover:bg-slate-800/50 cursor-pointer transition-colors"
                >
                  <td className="p-2.5 font-mono font-semibold text-sky-300 border-r border-slate-800">
                    {c.fdrNo}
                  </td>
                  <td className="p-2.5 font-mono text-right text-slate-300">
                    {c.l1Va > 0 ? Math.round(c.l1Va).toLocaleString() : '-'}
                  </td>
                  <td className="p-2.5 font-mono text-right text-slate-300">
                    {c.l2Va > 0 ? Math.round(c.l2Va).toLocaleString() : '-'}
                  </td>
                  <td className="p-2.5 font-mono text-right text-slate-300 border-r border-slate-800">
                    {c.l3Va > 0 ? Math.round(c.l3Va).toLocaleString() : '-'}
                  </td>
                  <td className="p-2.5 font-medium text-slate-200">{c.fromLabel}</td>
                  <td className="p-2.5 font-medium text-white border-r border-slate-800">
                    {c.toLabel}
                  </td>
                  <td className="p-2.5 font-mono text-amber-200 border-r border-slate-800">
                    {c.cbDesc}
                  </td>
                  <td className="p-2.5 font-mono text-emerald-300 border-r border-slate-800">
                    {c.cableDesc}
                  </td>
                  <td className="p-2.5 font-mono text-slate-300 border-r border-slate-800">
                    {c.racewayDesc}
                  </td>
                  <td className="p-2.5 font-mono text-right">{c.lengthM}</td>
                  <td
                    className={`p-2.5 font-mono text-right ${
                      c.checks.vdOk ? 'text-slate-200' : 'text-rose-400 font-bold'
                    }`}
                  >
                    {c.cumVdPercent.toFixed(2)}%
                  </td>
                  <td className="p-2.5 font-mono text-right text-slate-300">
                    {c.iscKa.toFixed(2)}
                  </td>
                  <td className="p-2.5 text-center">
                    {c.checks.overallOk ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 inline" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 inline" />
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
};
