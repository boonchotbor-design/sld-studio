import type {
  BoqItem,
  BusCalcResult,
  CableType,
  CircuitCalcResult,
  DesignAnalysisResult,
  ProjectMeta,
  SldEdge,
  SldNode,
} from '../types/electrical';

export const STANDARD_CB_RATINGS = [
  10, 16, 20, 25, 32, 40, 50, 63, 80, 100, 125, 160, 200, 225, 250, 320, 400,
  500, 630, 800, 1000, 1250, 1600, 2000, 2500, 3200, 4000,
] as const;

export const STANDARD_CABLE_SIZES = [
  1.5, 2.5, 4, 6, 10, 16, 25, 35, 50, 70, 95, 120, 150, 185, 240, 300,
] as const;

/**
 * วสท. 2564 Table 5-20 (IEC01 / THW 70°C PVC in conduit Group 2, 30°C base -> 40°C kt=0.87 or BuddyElectric 40°C direct)
 * Using base ampacity consistent with วสท. 2564 Table 5-20 (3-phase / 1-phase in conduit at 40°C ambient)
 */
const AMPACITY_PVC_70C: Record<number, number> = {
  1.5: 13,
  2.5: 21,
  4: 28,
  6: 36,
  10: 44,
  16: 59,
  25: 77,
  35: 96,
  50: 117,
  70: 149,
  95: 180,
  120: 208,
  150: 236,
  185: 268,
  240: 315,
  300: 360,
};

/**
 * วสท. 2564 Table 5-21 / 5-27 (CV / CV-FD / XLPE 90°C)
 */
const AMPACITY_XLPE_90C: Record<number, number> = {
  1.5: 19,
  2.5: 26,
  4: 35,
  6: 45,
  10: 61,
  16: 81,
  25: 96,
  35: 119,
  50: 145,
  70: 185,
  95: 253,
  120: 292,
  150: 334,
  185: 382,
  240: 449,
  300: 514,
};

/**
 * Voltage drop factor (mV/A/m) worst-case (วสท. 2564 Appendix ฐ)
 */
const VD_MV_PER_A_M_3P: Record<number, number> = {
  1.5: 25.0,
  2.5: 15.0,
  4: 9.5,
  6: 6.4,
  10: 3.8,
  16: 2.4,
  25: 1.55,
  35: 1.15,
  50: 0.85,
  70: 0.6,
  95: 0.45,
  120: 0.37,
  150: 0.32,
  185: 0.27,
  240: 0.22,
  300: 0.19,
};

/**
 * Conductor impedance per km at 70-90°C (R, X in ohm/km) for IEC 60909 Isc calculation
 */
const CABLE_Z_OHM_PER_KM: Record<number, { r: number; x: number }> = {
  1.5: { r: 14.5, x: 0.11 },
  2.5: { r: 8.87, x: 0.105 },
  4: { r: 5.52, x: 0.1 },
  6: { r: 3.69, x: 0.095 },
  10: { r: 2.19, x: 0.09 },
  16: { r: 1.38, x: 0.085 },
  25: { r: 0.87, x: 0.082 },
  35: { r: 0.63, x: 0.08 },
  50: { r: 0.46, x: 0.078 },
  70: { r: 0.32, x: 0.075 },
  95: { r: 0.23, x: 0.073 },
  120: { r: 0.185, x: 0.072 },
  150: { r: 0.15, x: 0.071 },
  185: { r: 0.12, x: 0.07 },
  240: { r: 0.092, x: 0.069 },
  300: { r: 0.075, x: 0.068 },
};

/**
 * วสท. 2564 Table 5-8 Grouping factor kg
 */
export function getGroupingFactor(circuitsInGroup: number): number {
  if (circuitsInGroup <= 1) return 1.0;
  if (circuitsInGroup === 2) return 0.8;
  if (circuitsInGroup === 3) return 0.7;
  if (circuitsInGroup === 4) return 0.65;
  if (circuitsInGroup <= 6) return 0.57;
  if (circuitsInGroup <= 9) return 0.5;
  return 0.45;
}

/**
 * วสท. 2564 Table 5-43 Temperature factor kt (relative to 40°C base in this engine)
 */
export function getTempFactor(ambientC: number, cableType: CableType): number {
  const isXlpe = cableType === 'CV' || cableType === 'CV-FD' || cableType === 'XLPE';
  if (ambientC <= 40) return 1.0;
  if (ambientC <= 45) return isXlpe ? 0.96 : 0.91;
  if (ambientC <= 50) return isXlpe ? 0.91 : 0.82;
  return isXlpe ? 0.86 : 0.71;
}

/**
 * วสท. 2564 Table 4-2 & Appendix AIS-G14 Table 2: Equipment Grounding Conductor (Cu, mm²)
 */
export function getEquipmentGroundMm2(breakerRatingA: number): number {
  if (breakerRatingA <= 15) return 1.5;
  if (breakerRatingA <= 20) return 2.5;
  if (breakerRatingA <= 30) return 4;
  if (breakerRatingA <= 60) return 6;
  if (breakerRatingA <= 100) return 10;
  if (breakerRatingA <= 200) return 16;
  if (breakerRatingA <= 400) return 25;
  if (breakerRatingA <= 600) return 35;
  if (breakerRatingA <= 800) return 50;
  if (breakerRatingA <= 1000) return 70;
  if (breakerRatingA <= 1250) return 95;
  if (breakerRatingA <= 1600) return 120;
  if (breakerRatingA <= 2000) return 150;
  if (breakerRatingA <= 2500) return 185;
  if (breakerRatingA <= 3000) return 240;
  if (breakerRatingA <= 4000) return 300;
  return 400;
}

export function getBaseAmpacity(cableType: CableType, sizeMm2: number): number {
  const isXlpe = cableType === 'CV' || cableType === 'CV-FD' || cableType === 'XLPE';
  const table = isXlpe ? AMPACITY_XLPE_90C : AMPACITY_PVC_70C;
  return table[sizeMm2] ?? 100;
}

export function nextStandardBreaker(requiredA: number): number {
  for (const r of STANDARD_CB_RATINGS) {
    if (r >= requiredA) return r;
  }
  return STANDARD_CB_RATINGS[STANDARD_CB_RATINGS.length - 1];
}

export function autoSelectCable(
  requiredIzA: number,
  cableType: CableType,
  kt: number,
  kg: number,
  minSizeMm2 = 2.5
): { sizeMm2: number; parallelRuns: number; itA: number; izA: number } {
  // Try single run first up to 300 mm²
  for (const size of STANDARD_CABLE_SIZES) {
    if (size < minSizeMm2) continue;
    const it = getBaseAmpacity(cableType, size);
    const iz = it * kt * kg;
    if (iz >= requiredIzA) {
      return { sizeMm2: size, parallelRuns: 1, itA: it, izA: iz };
    }
  }
  // Multi-run parallel conductors (e.g. Data Center 2x300, 3x300, 4x300)
  for (let runs = 2; runs <= 8; runs++) {
    for (const size of [120, 150, 185, 240, 300]) {
      const it = getBaseAmpacity(cableType, size) * runs;
      const iz = it * kt * kg;
      if (iz >= requiredIzA) {
        return { sizeMm2: size, parallelRuns: runs, itA: it, izA: iz };
      }
    }
  }
  const maxIt = getBaseAmpacity(cableType, 300) * 8;
  return { sizeMm2: 300, parallelRuns: 8, itA: maxIt, izA: maxIt * kt * kg };
}

export function autoSuggestRaceway(
  cableType: CableType,
  sizeMm2: number,
  coresPerRun: number,
  parallelRuns: number
): { racewayType: SldEdge['cable']['racewayType']; racewaySize: string } {
  const totalCores = coresPerRun * parallelRuns;
  if (parallelRuns >= 2 || sizeMm2 >= 95) {
    const widthMm = parallelRuns >= 3 ? 300 : 200;
    return { racewayType: 'WW', racewaySize: `${widthMm}×100` };
  }
  if (cableType === 'CV' || cableType === 'CV-FD') {
    return { racewayType: 'CY', racewaySize: '200×100' };
  }
  if (sizeMm2 <= 4 && totalCores <= 4) {
    return { racewayType: 'EMT', racewaySize: '3/4"' };
  }
  if (sizeMm2 <= 16) {
    return { racewayType: 'IMC', racewaySize: '1-1/2"' };
  }
  return { racewayType: 'IMC', racewaySize: '3"' };
}

/**
 * Full tree/DAG traversal & วสท. 2564 + IEC 60909 engineering calculation
 */
export function analyzeProject(
  meta: ProjectMeta,
  nodes: SldNode[],
  edges: SldEdge[]
): DesignAnalysisResult {
  const nodeMap = new Map<string, SldNode>(nodes.map((n) => [n.id, n]));
  const outgoing = new Map<string, SldEdge[]>();
  const incoming = new Map<string, SldEdge[]>();

  for (const e of edges) {
    if (!outgoing.has(e.fromId)) outgoing.set(e.fromId, []);
    outgoing.get(e.fromId)!.push(e);
    if (!incoming.has(e.toId)) incoming.set(e.toId, []);
    incoming.get(e.toId)!.push(e);
  }

  // 1. Bottom-up load aggregation (memoized)
  interface AggregatedLoad {
    kw: number;
    kvar: number;
    l1Va: number;
    l2Va: number;
    l3Va: number;
  }
  const loadCache = new Map<string, AggregatedLoad>();
  const visiting = new Set<string>();

  function computeNodeLoad(nodeId: string): AggregatedLoad {
    if (loadCache.has(nodeId)) return loadCache.get(nodeId)!;
    if (visiting.has(nodeId)) {
      return { kw: 0, kvar: 0, l1Va: 0, l2Va: 0, l3Va: 0 };
    }
    visiting.add(nodeId);

    const node = nodeMap.get(nodeId);
    if (!node) {
      visiting.delete(nodeId);
      return { kw: 0, kvar: 0, l1Va: 0, l2Va: 0, l3Va: 0 };
    }

    if (node.type === 'load') {
      const kw = node.props.kw ?? 1;
      const pf = Math.max(0.5, Math.min(1, node.props.pf ?? 0.9));
      const kva = kw / pf;
      const kvar = Math.sqrt(Math.max(0, kva * kva - kw * kw));
      const va = kva * 1000;
      const phase = node.props.phase ?? '3P';
      let l1Va = 0;
      let l2Va = 0;
      let l3Va = 0;
      if (phase === '3P') {
        l1Va = va / 3;
        l2Va = va / 3;
        l3Va = va / 3;
      } else if (phase === 'L1') {
        l1Va = va;
      } else if (phase === 'L2') {
        l2Va = va;
      } else {
        l3Va = va;
      }
      const res = { kw, kvar, l1Va, l2Va, l3Va };
      loadCache.set(nodeId, res);
      visiting.delete(nodeId);
      return res;
    }

    if (node.type === 'cap_bank') {
      const kvar = -(node.props.kvar ?? 0);
      const res = { kw: 0, kvar, l1Va: 0, l2Va: 0, l3Va: 0 };
      loadCache.set(nodeId, res);
      visiting.delete(nodeId);
      return res;
    }

    const outEdges = outgoing.get(nodeId) ?? [];
    let kw = 0;
    let kvar = 0;
    let l1Va = 0;
    let l2Va = 0;
    let l3Va = 0;

    for (const edge of outEdges) {
      if (edge.cb.normalState === 'NO') continue; // Open Tie-CB or standby path doesn't double-count
      const child = computeNodeLoad(edge.toId);
      kw += child.kw;
      kvar += child.kvar;
      l1Va += child.l1Va;
      l2Va += child.l2Va;
      l3Va += child.l3Va;
    }

    const res = { kw, kvar, l1Va, l2Va, l3Va };
    loadCache.set(nodeId, res);
    visiting.delete(nodeId);
    return res;
  }

  for (const n of nodes) {
    computeNodeLoad(n.id);
  }

  // 2. Top-down short-circuit (IEC 60909) and cumulative voltage drop propagation
  interface BusElectricalState {
    rTotalOhm: number;
    xTotalOhm: number;
    iscKa: number;
    cumVdPercent: number;
  }
  const busState = new Map<string, BusElectricalState>();

  function initSourceState(node: SldNode): BusElectricalState {
    const vLv = meta.lvVoltageV;
    if (node.type === 'transformer') {
      const kva = node.props.kva ?? 250;
      const uk = (node.props.ukPercent ?? 4) / 100;
      const hvMva = meta.hvFaultMva || 500;
      // HV grid impedance referred to LV
      const zGrid = (vLv * vLv) / (hvMva * 1e6);
      const xGrid = zGrid * 0.995;
      const rGrid = xGrid / 10;
      // Transformer impedance on LV side
      const zTr = uk * ((vLv * vLv) / (kva * 1000));
      const xTr = zTr * 0.98;
      const rTr = xTr / 5;
      const rTotalOhm = rGrid + rTr;
      const xTotalOhm = xGrid + xTr;
      const zTotal = Math.hypot(rTotalOhm, xTotalOhm);
      const iscKa = (1.05 * vLv) / (Math.sqrt(3) * zTotal * 1000);
      return { rTotalOhm, xTotalOhm, iscKa, cumVdPercent: 0 };
    }
    if (node.type === 'generator') {
      const kva = node.props.genKva ?? 750;
      const xd = 0.15;
      const xGen = xd * ((vLv * vLv) / (kva * 1000));
      const rGen = xGen / 8;
      const zTotal = Math.hypot(rGen, xGen);
      const iscKa = (1.05 * vLv) / (Math.sqrt(3) * zTotal * 1000);
      return { rTotalOhm: rGen, xTotalOhm: xGen, iscKa, cumVdPercent: 0 };
    }
    // Utility HV / RMU / fallback
    return { rTotalOhm: 0.002, xTotalOhm: 0.02, iscKa: 12.0, cumVdPercent: 0 };
  }

  // BFS from roots (transformers, utility_hv, generators)
  const queue: string[] = [];
  for (const n of nodes) {
    if (n.type === 'transformer' || n.type === 'utility_hv' || n.type === 'rmu' || n.type === 'generator') {
      busState.set(n.id, initSourceState(n));
      queue.push(n.id);
    }
  }
  // Also include any standalone root panels (e.g. EDP/MDB/ATS drawn before adding a transformer)
  for (const n of nodes) {
    if (!busState.has(n.id) && (incoming.get(n.id)?.length ?? 0) === 0 && (outgoing.get(n.id)?.length ?? 0) > 0) {
      busState.set(n.id, { rTotalOhm: 0.004, xTotalOhm: 0.024, iscKa: 10.0, cumVdPercent: 0 });
      queue.push(n.id);
    }
  }

  const circuitResults: CircuitCalcResult[] = [];
  const processedEdges = new Set<string>();

  while (queue.length > 0) {
    const currId = queue.shift()!;
    const currState = busState.get(currId)!;
    const outEdges = outgoing.get(currId) ?? [];

    for (const edge of outEdges) {
      if (processedEdges.has(edge.id)) continue;
      processedEdges.add(edge.id);

      const fromNode = nodeMap.get(edge.fromId);
      const toNode = nodeMap.get(edge.toId);
      if (!fromNode || !toNode) continue;

      // Skip HV-to-Transformer edges from LV circuit table (handled as HV primary)
      if (
        fromNode.type === 'utility_hv' ||
        fromNode.type === 'rmu' ||
        toNode.type === 'transformer'
      ) {
        if (toNode.type === 'transformer') {
          busState.set(toNode.id, initSourceState(toNode));
        } else if (!busState.has(toNode.id)) {
          busState.set(toNode.id, currState);
        }
        queue.push(toNode.id);
        continue;
      }

      const agg = loadCache.get(toNode.id) ?? {
        kw: 0,
        kvar: 0,
        l1Va: 0,
        l2Va: 0,
        l3Va: 0,
      };
      const kva = Math.hypot(agg.kw, Math.max(0, agg.kvar));
      const pf = kva > 0 ? Math.min(1, agg.kw / kva) : 0.9;

      const phase: '3P' | 'L1' | 'L2' | 'L3' =
        toNode.type === 'load' ? toNode.props.phase ?? '3P' : '3P';

      let ibA = 0;
      if (phase === '3P') {
        // For panels with unbalanced 1P loads, วสท. uses max phase current
        const maxPhaseVa = Math.max(agg.l1Va, agg.l2Va, agg.l3Va);
        ibA = maxPhaseVa > 0 ? maxPhaseVa / 230 : (kva * 1000) / (Math.sqrt(3) * 400);
      } else {
        ibA = (kva * 1000) / 230;
      }

      const isContinuous =
        toNode.type === 'load' ? toNode.props.isContinuous ?? true : true;
      const idA = isContinuous ? ibA * 1.25 : ibA;

      const inA = edge.cb.autoSize
        ? nextStandardBreaker(Math.max(10, idA))
        : edge.cb.ratingA;

      const kt = getTempFactor(meta.ambientAirC, edge.cable.type);
      const kg = getGroupingFactor(edge.cable.circuitsInGroup);

      let sizeMm2 = edge.cable.sizeMm2;
      let parallelRuns = edge.cable.parallelRuns;
      let itA = getBaseAmpacity(edge.cable.type, sizeMm2) * parallelRuns;
      let izA = itA * kt * kg;

      if (edge.cable.autoSize) {
        const minSize = toNode.type === 'load' ? 1.5 : 4;
        const auto = autoSelectCable(inA, edge.cable.type, kt, kg, minSize);
        sizeMm2 = auto.sizeMm2;
        parallelRuns = auto.parallelRuns;
        itA = auto.itA;
        izA = auto.izA;
      }

      const groundMm2 = edge.cable.autoSize
        ? getEquipmentGroundMm2(inA)
        : edge.cable.groundSizeMm2;

      // Voltage drop calculation
      const mvPerAm = VD_MV_PER_A_M_3P[sizeMm2] ?? 1.0;
      const vdFactor = phase === '3P' ? 1 : 2 / Math.sqrt(3); // 1-phase loop vs 3-phase
      const vBase = phase === '3P' ? 400 : 230;
      const vdVolts =
        (mvPerAm * vdFactor * ibA * edge.cable.lengthM) /
        (1000 * Math.max(1, parallelRuns));
      const vdPercent = (vdVolts / vBase) * 100;
      const cumVdPercent = currState.cumVdPercent + vdPercent;

      // Downstream Isc (IEC 60909)
      const zKm = CABLE_Z_OHM_PER_KM[sizeMm2] ?? { r: 0.5, x: 0.08 };
      const rCable = (zKm.r * (edge.cable.lengthM / 1000)) / Math.max(1, parallelRuns);
      const xCable = (zKm.x * (edge.cable.lengthM / 1000)) / Math.max(1, parallelRuns);
      const rNext = currState.rTotalOhm + rCable;
      const xNext = currState.xTotalOhm + xCable;
      const zNext = Math.hypot(rNext, xNext);
      const iscDownKa = (1.05 * 400) / (Math.sqrt(3) * zNext * 1000);

      // Update downstream bus state (keep worst-case / highest Isc if multiple feeds)
      if (!busState.has(toNode.id) || iscDownKa > busState.get(toNode.id)!.iscKa) {
        busState.set(toNode.id, {
          rTotalOhm: rNext,
          xTotalOhm: xNext,
          iscKa: iscDownKa,
          cumVdPercent,
        });
      }
      queue.push(toNode.id);

      const iscAtBreakerKa = currState.iscKa;
      const icuKa = edge.cb.icuKa;

      // Checks
      const ampacityOk = izA >= inA;
      const vdOk = cumVdPercent <= 5.0;
      const icuOk = icuKa >= iscAtBreakerKa;
      const groundOk = groundMm2 >= getEquipmentGroundMm2(inA);
      const needsRcd =
        toNode.type === 'load' &&
        (toNode.props.loadKind === 'water_heater' ||
          toNode.props.loadKind === 'ev_charger' ||
          toNode.props.requiresRcd === true);
      const rcdOk = !needsRcd || (edge.cb.rcdMa !== undefined && edge.cb.rcdMa <= 30);

      const warnings: string[] = [];
      if (!ampacityOk) warnings.push(`Iz (${izA.toFixed(1)} A) < In (${inA} A)`);
      if (!vdOk) warnings.push(`ΣVD (${cumVdPercent.toFixed(2)}%) > 5%`);
      if (!icuOk) warnings.push(`Icu (${icuKa} kA) < Isc (${iscAtBreakerKa.toFixed(2)} kA)`);
      if (!groundOk) warnings.push(`สายดิน G${groundMm2} เล็กกว่าตาราง 4-2`);
      if (!rcdOk) warnings.push(`ต้องใช้ RCBO ≤ 30 mA (วสท. 2564 ข้อ 3.1.8/3.1.9)`);

      const polesStr = `${edge.cb.poles}P`;
      const rcdStr = edge.cb.rcdMa ? ` ${edge.cb.rcdMa}mA` : '';
      const cbDesc = `${edge.cb.type} ${inA}A ${polesStr} ${icuKa}kA${rcdStr}`;

      const totalPhaseCores = edge.cable.coresPerRun * parallelRuns;
      const cableDesc = `${edge.cable.type} ${totalPhaseCores}×${sizeMm2} + G${groundMm2}`;
      const racewayDesc =
        edge.cable.racewayType === 'NONE'
          ? '-'
          : `${edge.cable.racewaySize} ${edge.cable.racewayType}`;

      circuitResults.push({
        edgeId: edge.id,
        fdrNo: edge.fdrNo,
        fromId: edge.fromId,
        toId: edge.toId,
        fromLabel: fromNode.label,
        toLabel: toNode.label,
        loadKind:
          toNode.type === 'load'
            ? toNode.props.loadKind ?? 'general'
            : toNode.type.toUpperCase(),
        kw: agg.kw,
        kva,
        pf,
        phase,
        l1Va: agg.l1Va,
        l2Va: agg.l2Va,
        l3Va: agg.l3Va,
        ibA,
        idA,
        inA,
        cbDesc,
        icuKa,
        iscKa: iscAtBreakerKa,
        cableDesc,
        itA,
        kt,
        kg,
        izA,
        lengthM: edge.cable.lengthM,
        vdPercent,
        cumVdPercent,
        groundMm2,
        racewayDesc,
        checks: {
          ampacityOk,
          vdOk,
          icuOk,
          groundOk,
          rcdOk,
          overallOk: ampacityOk && vdOk && icuOk && groundOk && rcdOk,
        },
        warnings,
      });
    }
  }

  // 3. Bus summaries & phase imbalance
  const buses: Record<string, BusCalcResult> = {};
  for (const n of nodes) {
    if (
      n.type === 'mdb' ||
      n.type === 'db' ||
      n.type === 'edp' ||
      n.type === 'bus' ||
      n.type === 'transformer'
    ) {
      const agg = loadCache.get(n.id) ?? { kw: 0, kvar: 0, l1Va: 0, l2Va: 0, l3Va: 0 };
      const kva = Math.hypot(agg.kw, Math.max(0, agg.kvar));
      const pf = kva > 0 ? Math.min(1, agg.kw / kva) : 0.9;
      const l1A = agg.l1Va / 230;
      const l2A = agg.l2Va / 230;
      const l3A = agg.l3Va / 230;
      const avgA = (l1A + l2A + l3A) / 3;
      const maxDev = Math.max(
        Math.abs(l1A - avgA),
        Math.abs(l2A - avgA),
        Math.abs(l3A - avgA)
      );
      const imbalancePercent = avgA > 0 ? (maxDev / avgA) * 100 : 0;
      const st = busState.get(n.id);

      // Capacitor suggestion to reach PF >= 0.95
      let recommendedCapKvar = 0;
      if (agg.kw > 0 && pf < 0.95) {
        const currentQ = Math.max(0, agg.kvar);
        const targetQ = agg.kw * Math.tan(Math.acos(0.95));
        recommendedCapKvar = Math.ceil((currentQ - targetQ) / 5) * 5;
      }

      buses[n.id] = {
        nodeId: n.id,
        label: n.label,
        totalKw: agg.kw,
        totalKva: kva,
        demandKw: agg.kw,
        demandKva: kva,
        pf,
        l1A,
        l2A,
        l3A,
        imbalancePercent,
        iscKa: st?.iscKa ?? 0,
        transformerLoadingPercent:
          n.type === 'transformer' && n.props.kva
            ? (kva / n.props.kva) * 100
            : undefined,
        recommendedCapKvar: recommendedCapKvar > 0 ? recommendedCapKvar : undefined,
      };
    }
  }

  // 4. Generate BOQ Items
  const boq = buildBoq(nodes, circuitResults, edges);

  // 5. Overall summary
  const transformers = nodes.filter((n) => n.type === 'transformer');
  const totalTrKva = transformers.reduce((s, t) => s + (t.props.kva ?? 0), 0);
  const totalLoadKw = transformers.reduce(
    (s, t) => s + (buses[t.id]?.totalKw ?? 0),
    0
  ) || nodes.filter((n) => n.type === 'mdb').reduce((s, m) => s + (buses[m.id]?.totalKw ?? 0), 0);
  const totalLoadKva = transformers.reduce(
    (s, t) => s + (buses[t.id]?.totalKva ?? 0),
    0
  ) || nodes.filter((n) => n.type === 'mdb').reduce((s, m) => s + (buses[m.id]?.totalKva ?? 0), 0);

  const mainMdb = nodes.find((n) => n.type === 'mdb') ?? nodes.find((n) => n.type === 'edp');
  const mainBus = mainMdb ? buses[mainMdb.id] : undefined;
  const maxVdCircuit = circuitResults.reduce<CircuitCalcResult | null>(
    (best, c) => (!best || c.cumVdPercent > best.cumVdPercent ? c : best),
    null
  );
  const passed = circuitResults.filter((c) => c.checks.overallOk).length;
  const failed = circuitResults.length - passed;
  const firstMainEdge = circuitResults[0];

  return {
    circuits: circuitResults,
    buses,
    boq,
    summary: {
      totalCircuits: circuitResults.length,
      passedCircuits: passed,
      failedCircuits: failed,
      maxCumVdPercent: maxVdCircuit?.cumVdPercent ?? 0,
      maxCumVdCircuit: maxVdCircuit?.toLabel ?? '-',
      totalLoadKw,
      totalLoadKva,
      overallPf: totalLoadKva > 0 ? Math.min(1, totalLoadKw / totalLoadKva) : 0.9,
      recommendedCapKvar: mainBus?.recommendedCapKvar ?? 0,
      transformerKva: totalTrKva,
      transformerLoadingPercent: totalTrKva > 0 ? (totalLoadKva / totalTrKva) * 100 : 0,
      mainBreakerDesc: firstMainEdge?.cbDesc ?? '-',
      mainIscKa: firstMainEdge?.iscKa ?? 0,
      mainIcuKa: firstMainEdge?.icuKa ?? 0,
      imbalancePercent: mainBus?.imbalancePercent ?? 0,
      overallPass: failed === 0,
    },
  };
}

function buildBoq(
  nodes: SldNode[],
  circuits: CircuitCalcResult[],
  edges: SldEdge[]
): BoqItem[] {
  const items: BoqItem[] = [];
  let no = 1;

  // Transformers
  for (const n of nodes.filter((x) => x.type === 'transformer')) {
    items.push({
      no: no++,
      category: 'หม้อแปลงไฟฟ้า',
      name: `${n.label} · ${n.props.kva ?? 250} kVA`,
      spec: `3 เฟส ${n.props.hvKv ?? 24} kV / 0.4 kV · ${n.props.vectorGroup ?? 'Dyn11'} · uk ${n.props.ukPercent ?? 4}% · Oil Immersed`,
      standard: 'IEC 60076 / มาตรฐานการไฟฟ้า',
      qty: 1,
      unit: 'ชุด',
      allowancePercent: 0,
      orderQty: 1,
      unitPrice: 0,
      remark: n.sublabel ?? '',
    });
  }

  // Generators
  for (const n of nodes.filter((x) => x.type === 'generator')) {
    items.push({
      no: no++,
      category: 'เครื่องกำเนิดไฟฟ้า',
      name: `${n.label} · ${n.props.genKva ?? 750} kVA`,
      spec: `Diesel Generator ${n.props.genType ?? 'PRIME'} 400/230V 50Hz พร้อมตู้ GCP`,
      standard: 'ISO 8528 / วสท. 2564',
      qty: 1,
      unit: 'ชุด',
      allowancePercent: 0,
      orderQty: 1,
      unitPrice: 0,
      remark: n.sublabel ?? '',
    });
  }

  // UPS & MTS/ATS
  for (const n of nodes.filter((x) => x.type === 'ups')) {
    items.push({
      no: no++,
      category: 'ระบบสำรองไฟ UPS',
      name: `${n.label} · ${n.props.upsKva ?? 100} kVA`,
      spec: `Online Double Conversion ${n.props.redundantMode ?? '2N'} · Battery ${n.props.batteryMin ?? 15} min`,
      standard: 'IEC 62040',
      qty: 1,
      unit: 'ชุด',
      allowancePercent: 0,
      orderQty: 1,
      unitPrice: 0,
      remark: n.sublabel ?? '',
    });
  }

  // Panels (MDB, EDP, DB, ATS, MTS, I-UPS, O-UPS)
  for (const n of nodes.filter((x) =>
    ['mdb', 'edp', 'db', 'ats', 'mts', 'i_ups', 'o_ups'].includes(x.type)
  )) {
    const outCount = edges.filter((e) => e.fromId === n.id).length;
    items.push({
      no: no++,
      category: 'ตู้ไฟฟ้า',
      name: `ตู้ ${n.label}`,
      spec: `3 เฟส 4 สาย 230/400 V · บัสบาร์ ${n.props.busBarA ?? 400} A · วงจรย่อย ${outCount} วงจร${n.props.isolatedGround ? ' + Isolated Ground Bus' : ''}`,
      standard: 'IEC 61439-1/2',
      qty: 1,
      unit: 'ตู้',
      allowancePercent: 0,
      orderQty: 1,
      unitPrice: 0,
      remark: n.sublabel ?? '',
    });
  }

  // Breakers grouped by description (edges + internal panel mainCb & branches)
  const cbMap = new Map<string, { qty: number; remark: Set<string>; icu: number }>();
  for (const c of circuits) {
    const key = c.cbDesc;
    if (!cbMap.has(key)) {
      cbMap.set(key, { qty: 0, remark: new Set(), icu: c.icuKa });
    }
    const entry = cbMap.get(key)!;
    entry.qty += 1;
    entry.remark.add(c.fromLabel);
  }
  for (const n of nodes) {
    const mainList = [
      ...(n.props.mainCbs ?? []),
      ...(n.props.mainCb ? [n.props.mainCb] : []),
    ];
    for (const m of mainList) {
      if (m.status === 'SPACE') continue;
      const key = `${m.type} ${m.ratingA}A ${m.poles}P ${m.icuKa}kA (Main)`;
      if (!cbMap.has(key)) cbMap.set(key, { qty: 0, remark: new Set(), icu: m.icuKa });
      const entry = cbMap.get(key)!;
      entry.qty += 1;
      entry.remark.add(n.label);
    }
    for (const br of n.props.branches ?? []) {
      if (br.status === 'SPACE') continue;
      const key = `${br.type} ${br.ratingA}A ${br.poles}P ${br.icuKa}kA`;
      if (!cbMap.has(key)) cbMap.set(key, { qty: 0, remark: new Set(), icu: br.icuKa });
      const entry = cbMap.get(key)!;
      entry.qty += 1;
      entry.remark.add(n.label);
    }
  }
  for (const [desc, info] of cbMap.entries()) {
    items.push({
      no: no++,
      category: 'เบรกเกอร์',
      name: desc,
      spec: `Icu ≥ ${info.icu} kA @ 400 V`,
      standard: desc.startsWith('MCB') ? 'IEC 60898-1' : 'IEC 60947-2',
      qty: info.qty,
      unit: 'ตัว',
      allowancePercent: 0,
      orderQty: info.qty,
      unitPrice: 0,
      remark: Array.from(info.remark).slice(0, 3).join(', '),
    });
  }

  // Cables grouped by type + size
  const cableMap = new Map<string, { qtyM: number; remark: Set<string>; type: string }>();
  const groundMap = new Map<number, { qtyM: number; remark: Set<string> }>();

  for (const e of edges) {
    const c = circuits.find((x) => x.edgeId === e.id);
    if (!c) continue;
    const sizeMatch = c.cableDesc.match(/(\d+)×([\d.]+)/);
    const totalPhaseCores = sizeMatch ? Number(sizeMatch[1]) : e.cable.coresPerRun * e.cable.parallelRuns;
    const sizeMm2 = sizeMatch ? Number(sizeMatch[2]) : e.cable.sizeMm2;
    const key = `${e.cable.type} ${sizeMm2} mm²`;
    if (!cableMap.has(key)) {
      cableMap.set(key, { qtyM: 0, remark: new Set(), type: e.cable.type });
    }
    const entry = cableMap.get(key)!;
    entry.qtyM += totalPhaseCores * e.cable.lengthM;
    entry.remark.add(c.toLabel);

    if (!groundMap.has(c.groundMm2)) {
      groundMap.set(c.groundMm2, { qtyM: 0, remark: new Set() });
    }
    const gEntry = groundMap.get(c.groundMm2)!;
    gEntry.qtyM += e.cable.parallelRuns * e.cable.lengthM;
    gEntry.remark.add(c.toLabel);
  }

  for (const [key, info] of cableMap.entries()) {
    const orderQty = Math.ceil(info.qtyM * 1.1);
    items.push({
      no: no++,
      category: 'สายไฟฟ้า',
      name: `สายไฟฟ้า ${key}`,
      spec: `ตัวนำทองแดง · ${info.type === 'IEC01' || info.type === 'THW' ? 'ฉนวน PVC 70°C' : 'ฉนวน XLPE 90°C'}`,
      standard: 'มอก. 11-2553 / IEC 60227 / IEC 60502-1',
      qty: info.qtyM,
      unit: 'm',
      allowancePercent: 10,
      orderQty,
      unitPrice: 0,
      remark: Array.from(info.remark).slice(0, 3).join(', '),
    });
  }

  for (const [gSize, info] of groundMap.entries()) {
    const orderQty = Math.ceil(info.qtyM * 1.1);
    items.push({
      no: no++,
      category: 'สายดิน',
      name: `IEC01 1C × ${gSize} mm² สีเขียวแถบเหลือง`,
      spec: 'ตัวนำทองแดง · ฉนวน PVC · ตาราง 4-2 วสท. 2564',
      standard: 'มอก. 11-2553',
      qty: info.qtyM,
      unit: 'm',
      allowancePercent: 10,
      orderQty,
      unitPrice: 0,
      remark: Array.from(info.remark).slice(0, 3).join(', '),
    });
  }

  // Raceways
  const rwMap = new Map<string, number>();
  for (const c of circuits) {
    if (c.racewayDesc === '-') continue;
    rwMap.set(c.racewayDesc, (rwMap.get(c.racewayDesc) ?? 0) + c.lengthM);
  }
  for (const [rw, len] of rwMap.entries()) {
    const orderQty = Math.ceil(len * 1.1);
    items.push({
      no: no++,
      category: 'รางเคเบิล / ท่อร้อยสาย',
      name: `ราง/ท่อ ${rw}`,
      spec: 'พร้อมอุปกรณ์จับยึดและข้อต่อมาตรฐาน',
      standard: 'วสท. 2564 / มอก. 770-2533',
      qty: len,
      unit: 'm',
      allowancePercent: 10,
      orderQty,
      unitPrice: 0,
      remark: 'รวมระยะเดินสายตามแบบ',
    });
  }

  // Cap Banks
  for (const n of nodes.filter((x) => x.type === 'cap_bank')) {
    items.push({
      no: no++,
      category: 'ตัวเก็บประจุ (Capacitor Bank)',
      name: `${n.label} · ${n.props.kvar ?? 60} kvar`,
      spec: `400 V 3 เฟส · Detuned Reactor ${n.props.detunePercent ?? 6}% · ปรับ PF ≥ 0.95`,
      standard: 'IEC 60831',
      qty: 1,
      unit: 'ชุด',
      allowancePercent: 0,
      orderQty: 1,
      unitPrice: 0,
      remark: 'ตู้ MDB',
    });
  }

  return items;
}
