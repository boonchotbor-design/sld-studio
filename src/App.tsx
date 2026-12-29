import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Zap,
  Play,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  Table2,
  FileText,
  Network,
  Cable,
  MousePointer2,
  Plus,
  Cpu,
  BatteryCharging,
  Fan,
  Lightbulb,
  Plug,
  Flame,
  Gauge,
  Box,
  FilePlus2,
  FolderOpen,
  Save,
  SaveAll,
  Spline,
} from 'lucide-react';
import { PROJECT_TEMPLATES } from './data/templates';
import { analyzeProject } from './engine/eit2564';
import type {
  NodeCategory,
  ProjectMeta,
  SldEdge,
  SldNode,
} from './types/electrical';
import { SldCanvas } from './components/SldCanvas';
import { PropertiesPanel } from './components/PropertiesPanel';
import { FeederScheduleView } from './components/FeederScheduleView';
import { CalculationReportView } from './components/CalculationReportView';
import { BoqView } from './components/BoqView';
import { exportBoqToExcel } from './utils/exportBoq';

type ActiveTab = 'sld' | 'feeder' | 'report' | 'boq';

interface FileSystemWritableLike {
  write: (data: string) => Promise<void>;
  close: () => Promise<void>;
}

interface FileSystemFileHandleLike {
  name: string;
  getFile: () => Promise<File>;
  createWritable: () => Promise<FileSystemWritableLike>;
}

interface FilePickerWindow {
  showOpenFilePicker?: (options?: {
    multiple?: boolean;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandleLike[]>;
  showSaveFilePicker?: (options?: {
    suggestedName?: string;
    types?: { description: string; accept: Record<string, string[]> }[];
  }) => Promise<FileSystemFileHandleLike>;
}

const PALETTE_ITEMS: {
  type: NodeCategory;
  label: string;
  sub: string;
  icon: React.ReactNode;
  defaultProps: SldNode['props'];
  width: number;
  height: number;
}[] = [
  {
    type: 'utility_hv',
    label: 'PEA 22kV + Arrester',
    sub: 'Meter + Drop-out + LA',
    icon: <Zap className="w-4 h-4 text-rose-400" />,
    defaultProps: { hvKv: 22 },
    width: 165,
    height: 56,
  },
  {
    type: 'rmu',
    label: 'RMU SF6 (LBS)',
    sub: '1 IN + 2 OUT 600A',
    icon: <Network className="w-4 h-4 text-amber-300" />,
    defaultProps: { rmuConfig: '1 IN + 2 OUT' },
    width: 165,
    height: 54,
  },
  {
    type: 'transformer',
    label: 'หม้อแปลง (TR 49A/49T)',
    sub: '1500 kVA 22/0.4 kV',
    icon: <Zap className="w-4 h-4 text-amber-400" />,
    defaultProps: { kva: 1500, ukPercent: 6, vectorGroup: 'Dyn11', hvKv: 22, lvV: 400, hasTempMonitor: true },
    width: 160,
    height: 68,
  },
  {
    type: 'generator',
    label: 'Generator + GCP',
    sub: '1500 kVA PRIME',
    icon: <Gauge className="w-4 h-4 text-emerald-400" />,
    defaultProps: { genKva: 1500, genKw: 1200, genType: 'PRIME' },
    width: 150,
    height: 62,
  },
  {
    type: 'gcp',
    label: 'GCP + Day Tank [US]',
    sub: '2500L + Ultra Sonic',
    icon: <Gauge className="w-4 h-4 text-teal-400" />,
    defaultProps: { busBarA: 2500 },
    width: 165,
    height: 60,
  },
  {
    type: 'mdb',
    label: 'ตู้เมน MDP / MDB',
    sub: 'Draw-out ACB + DM',
    icon: <Box className="w-4 h-4 text-yellow-400" />,
    defaultProps: { busBarA: 2500, systemPhase: '3P4W', hasDigitalMeter: true },
    width: 170,
    height: 64,
  },
  {
    type: 'edp',
    label: 'ตู้ฉุกเฉิน EDP',
    sub: 'Form 3B · IG ≤1Ω',
    icon: <Box className="w-4 h-4 text-orange-400" />,
    defaultProps: { busBarA: 2500, systemPhase: '3P4W', isolatedGround: true },
    width: 170,
    height: 60,
  },
  {
    type: 'db',
    label: 'ตู้ APB (PAC) / DB',
    sub: 'Load Center · 400A',
    icon: <Box className="w-4 h-4 text-sky-400" />,
    defaultProps: { busBarA: 400, systemPhase: '3P4W', hasDigitalMeter: true, busLayout: 'loadcenter' },
    width: 250,
    height: 170,
  },
  {
    type: 'ats',
    label: 'ตู้ ATS (Auto)',
    sub: '4P 2500A Transfer',
    icon: <Network className="w-4 h-4 text-indigo-400" />,
    defaultProps: { busBarA: 2500 },
    width: 155,
    height: 58,
  },
  {
    type: 'mts',
    label: 'MTS.AC / MTS-UPS',
    sub: 'ON1/OFF/ON2 + SCADA',
    icon: <Network className="w-4 h-4 text-violet-400" />,
    defaultProps: { busBarA: 400, hasScada: true },
    width: 165,
    height: 60,
  },
  {
    type: 'i_ups',
    label: 'ตู้ I-UPS (Input)',
    sub: 'INPUT-1/2 + BY PASS',
    icon: <Box className="w-4 h-4 text-purple-300" />,
    defaultProps: { busBarA: 800, systemPhase: '3P4W', isolatedGround: true },
    width: 165,
    height: 60,
  },
  {
    type: 'ups',
    label: 'ชุด UPS + Battery',
    sub: '300 kVA + Static SW',
    icon: <BatteryCharging className="w-4 h-4 text-purple-400" />,
    defaultProps: { upsKva: 300, redundantMode: '2N', batteryMin: 15 },
    width: 175,
    height: 64,
  },
  {
    type: 'o_ups',
    label: 'ตู้ O-UPS (Output)',
    sub: 'Test Load + kWh + QA',
    icon: <Box className="w-4 h-4 text-fuchsia-300" />,
    defaultProps: { busBarA: 800, systemPhase: '3P4W', isolatedGround: true },
    width: 165,
    height: 60,
  },
  {
    type: 'surge_arrester',
    label: 'Surge / Lightning (LA+SA)',
    sub: '50kA / 40kA 4P + PE',
    icon: <Zap className="w-4 h-4 text-amber-300" />,
    defaultProps: { arresterType: 'LA+SA', arresterKa: 50 },
    width: 150,
    height: 56,
  },
  {
    type: 'hrc_fuse',
    label: 'HRC Fuse + Aux',
    sub: '3×125A / 3×E27 6A',
    icon: <Cpu className="w-4 h-4 text-slate-300" />,
    defaultProps: { fuseRatingA: 125 },
    width: 135,
    height: 52,
  },
  {
    type: 'digital_meter',
    label: 'DPM + Pilot Lamp',
    sub: 'PM850 + RS485 + 3CT',
    icon: <Gauge className="w-4 h-4 text-cyan-300" />,
    defaultProps: { meterModel: 'PM850 + RS485', hasPilotLamp: true },
    width: 150,
    height: 54,
  },
  {
    type: 'ground_rod',
    label: 'Ground Rod + [T]',
    sub: '5/8" 10ft + 70mm² Cu',
    icon: <Network className="w-4 h-4 text-emerald-300" />,
    defaultProps: { isolatedGround: true },
    width: 150,
    height: 54,
  },
  {
    type: 'cap_bank',
    label: 'Cap Bank',
    sub: '60 kvar (6% Detune)',
    icon: <Cpu className="w-4 h-4 text-cyan-400" />,
    defaultProps: { kvar: 60, detunePercent: 6 },
    width: 140,
    height: 54,
  },
  {
    type: 'text_box',
    label: 'Text Box',
    sub: 'กล่องข้อความ / คำอธิบาย',
    icon: <Lightbulb className="w-4 h-4 text-amber-300" />,
    defaultProps: {
      noteText: 'หมายเหตุ / คำอธิบาย:\n- พิมพ์รายละเอียดเพิ่มเติมที่นี่',
      textAlign: 'left',
    },
    width: 220,
    height: 90,
  },
  {
    type: 'load',
    label: 'AIR',
    sub: '25 kW · 3φ (Air Cond)',
    icon: <Fan className="w-4 h-4 text-cyan-300" />,
    defaultProps: { loadKind: 'ac', kw: 25, pf: 0.9, phase: '3P', isContinuous: true },
    width: 150,
    height: 68,
  },
  {
    type: 'load',
    label: 'RECTIFIER',
    sub: '30 kW · AC/DC Rectifier',
    icon: <Cpu className="w-4 h-4 text-amber-300" />,
    defaultProps: { loadKind: 'rectifier', kw: 30, pf: 0.95, phase: '3P', isContinuous: true },
    width: 150,
    height: 68,
  },
  {
    type: 'load',
    label: 'โหลด IT / UPS',
    sub: '50 kW · 3φ',
    icon: <Cpu className="w-4 h-4 text-blue-400" />,
    defaultProps: { loadKind: 'ups_load', kw: 50, pf: 0.95, phase: '3P', isContinuous: true },
    width: 155,
    height: 56,
  },
  {
    type: 'load',
    label: 'มอเตอร์ / ปั๊ม',
    sub: '15 kW · 3φ',
    icon: <Fan className="w-4 h-4 text-sky-300" />,
    defaultProps: { loadKind: 'motor_pump', kw: 15, pf: 0.85, phase: '3P', isContinuous: true },
    width: 150,
    height: 56,
  },
  {
    type: 'load',
    label: 'EV Charger 22kW',
    sub: '22 kW · RCBO 30mA',
    icon: <Zap className="w-4 h-4 text-emerald-300" />,
    defaultProps: { loadKind: 'ev_charger', kw: 22, pf: 0.99, phase: '3P', isContinuous: true, requiresRcd: true },
    width: 155,
    height: 56,
  },
  {
    type: 'load',
    label: 'แสงสว่าง 1φ',
    sub: '2.0 kW · L1',
    icon: <Lightbulb className="w-4 h-4 text-yellow-300" />,
    defaultProps: { loadKind: 'lighting', kw: 2.0, pf: 0.9, phase: 'L1', isContinuous: true },
    width: 135,
    height: 54,
  },
  {
    type: 'load',
    label: 'เต้ารับ 1φ',
    sub: '2.88 kW · L2',
    icon: <Plug className="w-4 h-4 text-slate-300" />,
    defaultProps: { loadKind: 'receptacle', kw: 2.88, pf: 1.0, phase: 'L2', isContinuous: false },
    width: 135,
    height: 54,
  },
  {
    type: 'load',
    label: 'เครื่องทำน้ำอุ่น',
    sub: '3.5 kW · RCBO 30mA',
    icon: <Flame className="w-4 h-4 text-rose-300" />,
    defaultProps: { loadKind: 'water_heater', kw: 3.5, pf: 1.0, phase: 'L3', isContinuous: true, requiresRcd: true },
    width: 140,
    height: 54,
  },
];

export function App() {
  const initialTemplate = PROJECT_TEMPLATES[0];
  const [activeTemplateId, setActiveTemplateId] = useState(initialTemplate.id);
  const [meta, setMeta] = useState<ProjectMeta>(initialTemplate.meta);
  const [nodes, setNodes] = useState<SldNode[]>(initialTemplate.nodes);
  const [edges, setEdges] = useState<SldEdge[]>(initialTemplate.edges);

  const [activeTab, setActiveTab] = useState<ActiveTab>('sld');
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const selectedNodeId = selectedNodeIds.length === 1 ? selectedNodeIds[0] : null;
  const setSelectedNodeId = useCallback(
    (id: string | null) => setSelectedNodeIds(id ? [id] : []),
    []
  );
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [selectedTitleBlock, setSelectedTitleBlock] = useState(false);
  const [isConnectMode, setIsConnectMode] = useState(false);
  const [isPolylineMode, setIsPolylineMode] = useState(false);
  const [connectSourceId, setConnectSourceId] = useState<string | null>(null);
  const svgRef = useRef<SVGSVGElement | null>(null);
  const clipboardRef = useRef<{
    nodes: SldNode[];
    edges: SldEdge[];
    pasteCount: number;
  } | null>(null);
  const fileHandleRef = useRef<FileSystemFileHandleLike | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [currentFileName, setCurrentFileName] = useState<string | null>(null);
  const [saveStatus, setSaveStatus] = useState<string | null>(null);
  const [saveAsModalOpen, setSaveAsModalOpen] = useState(false);
  const [saveAsInputName, setSaveAsInputName] = useState('');

  const analysis = useMemo(
    () => analyzeProject(meta, nodes, edges),
    [meta, nodes, edges]
  );

  const handleLoadTemplate = (tplId: string) => {
    const tpl = PROJECT_TEMPLATES.find((t) => t.id === tplId);
    if (!tpl) return;
    fileHandleRef.current = null;
    setCurrentFileName(null);
    setActiveTemplateId(tpl.id);
    setMeta(tpl.meta);
    setNodes(tpl.nodes);
    setEdges(tpl.edges);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedTitleBlock(false);
    setIsConnectMode(false);
    setConnectSourceId(null);
  };

  const handleNewProject = () => {
    fileHandleRef.current = null;
    setCurrentFileName(null);
    setActiveTemplateId('blank');
    setMeta({
      id: `proj-${Date.now()}`,
      projectName: 'โครงการใหม่ (New Project)',
      customer: 'ระบุชื่อลูกค้า / เจ้าของโครงการ',
      location: 'กรุงเทพฯ',
      docNo: 'E-SLD-001',
      rev: '0',
      date: new Date().toISOString().slice(0, 10),
      designer: 'ทีมวิศวกรออกแบบระบบไฟฟ้า',
      utility: 'MEA',
      hvVoltageKv: 24,
      hvFaultMva: 500,
      lvVoltageV: 400,
      frequencyHz: 50,
      ambientAirC: 40,
      ambientGroundC: 30,
      buildingType: 'อาคารสำนักงาน / Data Center',
    });
    setNodes([]);
    setEdges([]);
    setSelectedNodeId(null);
    setSelectedEdgeId(null);
    setSelectedTitleBlock(false);
    setIsConnectMode(false);
    setConnectSourceId(null);
    setActiveTab('sld');
  };

  const flashSaveStatus = useCallback((msg: string) => {
    setSaveStatus(msg);
    window.setTimeout(() => {
      setSaveStatus((prev) => (prev === msg ? null : prev));
    }, 2500);
  }, []);

  const downloadPayload = useCallback((filename: string, payload: string) => {
    const finalName =
      filename.endsWith('.sld.json') || filename.endsWith('.json')
        ? filename
        : `${filename}.sld.json`;
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = finalName;
    a.click();
    URL.revokeObjectURL(url);
    setCurrentFileName(finalName);
  }, []);

  const handleSaveAsProject = useCallback(async () => {
    const payload = JSON.stringify({ meta, nodes, edges }, null, 2);
    const suggestedName = currentFileName || `${meta.docNo || 'project'}.sld.json`;
    const pickerWin = window as unknown as FilePickerWindow;

    if (pickerWin.showSaveFilePicker) {
      try {
        const handle = await pickerWin.showSaveFilePicker({
          suggestedName,
          types: [
            {
              description: 'SLD Project (*.sld.json)',
              accept: { 'application/json': ['.sld.json', '.json'] },
            },
          ],
        });
        const writable = await handle.createWritable();
        await writable.write(payload);
        await writable.close();
        fileHandleRef.current = handle;
        setCurrentFileName(handle.name);
        flashSaveStatus(`บันทึกเป็น ${handle.name} แล้ว`);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }

    setSaveAsInputName(suggestedName);
    setSaveAsModalOpen(true);
  }, [currentFileName, edges, flashSaveStatus, meta, nodes]);

  const handleSaveProject = useCallback(async () => {
    const payload = JSON.stringify({ meta, nodes, edges }, null, 2);
    if (fileHandleRef.current) {
      try {
        const writable = await fileHandleRef.current.createWritable();
        await writable.write(payload);
        await writable.close();
        flashSaveStatus(`บันทึก ${fileHandleRef.current.name} แล้ว`);
        return;
      } catch {
        // Fallback to Save As if handle is no longer writable
      }
    }
    await handleSaveAsProject();
  }, [edges, flashSaveStatus, handleSaveAsProject, meta, nodes]);

  const handleCopySelected = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const selectedSet = new Set(selectedNodeIds);
    const copiedNodes = nodes
      .filter((n) => selectedSet.has(n.id))
      .map((n) => structuredClone(n));
    const copiedEdges = edges
      .filter((e) => selectedSet.has(e.fromId) && selectedSet.has(e.toId))
      .map((e) => structuredClone(e));
    clipboardRef.current = { nodes: copiedNodes, edges: copiedEdges, pasteCount: 0 };
    flashSaveStatus(`คัดลอก ${copiedNodes.length} อุปกรณ์แล้ว`);
  }, [edges, flashSaveStatus, nodes, selectedNodeIds]);

  const pasteItems = useCallback(
    (sourceNodes: SldNode[], sourceEdges: SldEdge[], offset: number) => {
      if (sourceNodes.length === 0) return;
      const stamp = Date.now().toString(36);
      const idMap = new Map<string, string>();
      const newNodes: SldNode[] = sourceNodes.map((n, idx) => {
        const newId = `n-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`;
        idMap.set(n.id, newId);
        return {
          ...structuredClone(n),
          id: newId,
          x: n.x + offset,
          y: n.y + offset,
        };
      });

      const baseEdgeNum = edges.length + 1;
      const newEdges: SldEdge[] = sourceEdges
        .map((e, idx) => {
          const newFrom = idMap.get(e.fromId);
          const newTo = idMap.get(e.toId);
          if (!newFrom || !newTo) return null;
          return {
            ...structuredClone(e),
            id: `e-${stamp}-${idx}-${Math.random().toString(36).slice(2, 5)}`,
            fdrNo: `F${baseEdgeNum + idx}`,
            fromId: newFrom,
            toId: newTo,
          };
        })
        .filter((e): e is SldEdge => e !== null);

      setNodes((prev) => [...prev, ...newNodes]);
      if (newEdges.length > 0) {
        setEdges((prev) => [...prev, ...newEdges]);
      }
      setSelectedNodeIds(newNodes.map((n) => n.id));
      setSelectedEdgeId(null);
      setSelectedTitleBlock(false);
    },
    [edges.length]
  );

  const handlePasteClipboard = useCallback(() => {
    const clip = clipboardRef.current;
    if (!clip || clip.nodes.length === 0) return;
    clip.pasteCount += 1;
    pasteItems(clip.nodes, clip.edges, 40 * clip.pasteCount);
  }, [pasteItems]);

  const handleDuplicateSelected = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const selectedSet = new Set(selectedNodeIds);
    const copiedNodes = nodes.filter((n) => selectedSet.has(n.id));
    const copiedEdges = edges.filter(
      (e) => selectedSet.has(e.fromId) && selectedSet.has(e.toId)
    );
    pasteItems(copiedNodes, copiedEdges, 40);
  }, [edges, nodes, pasteItems, selectedNodeIds]);

  const handleDeleteSelectedNodes = useCallback(() => {
    if (selectedNodeIds.length === 0) return;
    const delSet = new Set(selectedNodeIds);
    setNodes((prev) => prev.filter((n) => !delSet.has(n.id)));
    setEdges((prev) =>
      prev.filter((e) => !delSet.has(e.fromId) && !delSet.has(e.toId))
    );
    setSelectedNodeIds([]);
  }, [selectedNodeIds]);

  const handleMoveNodes = useCallback((moves: { id: string; x: number; y: number }[]) => {
    const moveMap = new Map(moves.map((m) => [m.id, m]));
    setNodes((prev) =>
      prev.map((n) => {
        const m = moveMap.get(n.id);
        return m ? { ...n, x: m.x, y: m.y } : n;
      })
    );
  }, []);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isTyping =
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable);

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        if (e.shiftKey) {
          void handleSaveAsProject();
        } else {
          void handleSaveProject();
        }
        return;
      }

      if (isTyping) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        if (selectedNodeIds.length > 0) {
          e.preventDefault();
          handleCopySelected();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'v') {
        if (clipboardRef.current && clipboardRef.current.nodes.length > 0) {
          e.preventDefault();
          handlePasteClipboard();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        if (selectedNodeIds.length > 0) {
          e.preventDefault();
          handleDuplicateSelected();
        }
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        if (activeTab === 'sld' && nodes.length > 0) {
          e.preventDefault();
          setSelectedNodeIds(nodes.map((n) => n.id));
          setSelectedEdgeId(null);
          setSelectedTitleBlock(false);
        }
      } else if (e.key === 'Delete' || e.key === 'Backspace') {
        if (selectedNodeIds.length > 0) {
          e.preventDefault();
          handleDeleteSelectedNodes();
        } else if (selectedEdgeId) {
          e.preventDefault();
          setEdges((prev) => prev.filter((edge) => edge.id !== selectedEdgeId));
          setSelectedEdgeId(null);
        }
      } else if (
        selectedNodeIds.length > 0 &&
        ['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.key)
      ) {
        e.preventDefault();
        const step = e.shiftKey ? 20 : 10;
        const dx = e.key === 'ArrowLeft' ? -step : e.key === 'ArrowRight' ? step : 0;
        const dy = e.key === 'ArrowUp' ? -step : e.key === 'ArrowDown' ? step : 0;
        const selSet = new Set(selectedNodeIds);
        setNodes((prev) =>
          prev.map((n) => (selSet.has(n.id) ? { ...n, x: n.x + dx, y: n.y + dy } : n))
        );
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeTab,
    handleCopySelected,
    handleDeleteSelectedNodes,
    handleDuplicateSelected,
    handlePasteClipboard,
    handleSaveAsProject,
    handleSaveProject,
    nodes,
    selectedEdgeId,
    selectedNodeIds,
  ]);

  const handleUpdateNodesStyle = useCallback(
    (
      ids: string[],
      patch: Partial<Pick<SldNode, 'status' | 'borderColor' | 'fillColor' | 'borderStyle'>>
    ) => {
      const idSet = new Set(ids);
      setNodes((prev) =>
        prev.map((n) => (idSet.has(n.id) ? { ...n, ...patch } : n))
      );
    },
    []
  );

  const loadParsedProject = (text: string, filename: string, handle: FileSystemFileHandleLike | null) => {
    try {
      const parsed = JSON.parse(text);
      if (parsed.meta && Array.isArray(parsed.nodes) && Array.isArray(parsed.edges)) {
        fileHandleRef.current = handle;
        setCurrentFileName(filename);
        setActiveTemplateId('custom');
        setMeta(parsed.meta);
        setNodes(parsed.nodes);
        setEdges(parsed.edges);
        setSelectedNodeId(null);
        setSelectedEdgeId(null);
        setSelectedTitleBlock(false);
      } else {
        alert('ไฟล์ไม่ถูกต้อง กรุณาเลือกไฟล์ .sld.json ที่บันทึกจากโปรแกรม');
      }
    } catch {
      alert('ไฟล์ไม่ถูกต้อง กรุณาเลือกไฟล์ .sld.json ที่บันทึกจากโปรแกรม');
    }
  };

  const handleOpenClick = async () => {
    const pickerWin = window as unknown as FilePickerWindow;
    if (pickerWin.showOpenFilePicker) {
      try {
        const [handle] = await pickerWin.showOpenFilePicker({
          multiple: false,
          types: [
            {
              description: 'SLD Project (*.sld.json)',
              accept: { 'application/json': ['.json', '.sld.json'] },
            },
          ],
        });
        if (!handle) return;
        const file = await handle.getFile();
        const text = await file.text();
        loadParsedProject(text, file.name, handle);
        return;
      } catch (err) {
        if ((err as DOMException)?.name === 'AbortError') return;
      }
    }
    fileInputRef.current?.click();
  };

  const handleOpenProject = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      loadParsedProject(String(reader.result), file.name, null);
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  const handleAddNode = (item: (typeof PALETTE_ITEMS)[number]) => {
    const id = `n-${Date.now().toString(36)}`;
    const newNode: SldNode = {
      id,
      type: item.type,
      label: item.label,
      sublabel: item.sub,
      x: 420 + (nodes.length % 5) * 30,
      y: 320 + (nodes.length % 4) * 30,
      width: item.width,
      height: item.height,
      props: { ...item.defaultProps },
    };
    setNodes((prev) => [...prev, newNode]);
    setSelectedNodeId(id);
    setSelectedEdgeId(null);
  };

  const handleConnectNodes = (
    fromId: string,
    toId: string,
    waypoints?: { x: number; y: number }[],
    opts?: {
      fromOffsetX?: number;
      fromOffsetY?: number;
      fromSide?: 'top' | 'bottom' | 'left' | 'right';
      fromBranchId?: string;
      toOffsetX?: number;
      toOffsetY?: number;
      toSide?: 'top' | 'bottom' | 'left' | 'right';
      branchCb?: {
        type: 'MCB' | 'MCCB' | 'ACB' | 'RCBO' | 'LBS' | 'FUSE';
        ratingA: number;
        poles: 1 | 3 | 4;
        icuKa: number;
      };
    }
  ) => {
    const id = `e-${Date.now().toString(36)}`;
    const fdrNo = `F${edges.length + 1}`;
    const toNode = nodes.find((n) => n.id === toId);
    const is1P = toNode?.type === 'load' && toNode.props.phase && toNode.props.phase !== '3P';
    const needsRcd = toNode?.props.requiresRcd || toNode?.props.loadKind === 'water_heater' || toNode?.props.loadKind === 'ev_charger';

    const newEdge: SldEdge = {
      id,
      fdrNo,
      fromId,
      toId,
      fromOffsetX: opts?.fromOffsetX,
      fromOffsetY: opts?.fromOffsetY,
      fromSide: opts?.fromSide,
      fromBranchId: opts?.fromBranchId,
      toOffsetX: opts?.toOffsetX,
      toOffsetY: opts?.toOffsetY,
      toSide: opts?.toSide,
      showInlineCb: opts?.branchCb ? false : true,
      waypoints: waypoints && waypoints.length > 0 ? waypoints : undefined,
      cb: opts?.branchCb
        ? {
            type: opts.branchCb.type,
            ratingA: opts.branchCb.ratingA,
            poles: opts.branchCb.poles,
            icuKa: opts.branchCb.icuKa,
            curve: 'C',
            normalState: 'NC',
            autoSize: false,
          }
        : {
            type: needsRcd ? 'RCBO' : 'MCCB',
            ratingA: 32,
            poles: is1P ? 1 : 3,
            icuKa: 10,
            curve: 'C',
            rcdMa: needsRcd ? 30 : undefined,
            normalState: 'NC',
            autoSize: true,
          },
      cable: {
        type: 'IEC01',
        coresPerRun: is1P ? 2 : 4,
        parallelRuns: 1,
        sizeMm2: 10,
        neutralSizeMm2: 10,
        groundSizeMm2: 4,
        lengthM: 25,
        installGroup: 2,
        circuitsInGroup: 1,
        racewayType: 'IMC',
        racewaySize: '1"',
        autoSize: true,
      },
    };
    setEdges((prev) => [...prev, newEdge]);
    setConnectSourceId(null);
    setIsConnectMode(false);
    setSelectedEdgeId(id);
    setSelectedNodeId(null);
  };

  const selectedNode = nodes.find((n) => n.id === selectedNodeId) ?? null;
  const selectedEdge = edges.find((e) => e.id === selectedEdgeId) ?? null;
  const edgeCalc = selectedEdge
    ? analysis.circuits.find((c) => c.edgeId === selectedEdge.id) ?? null
    : null;

  return (
    <div className="flex flex-col h-screen w-screen bg-slate-950 text-slate-100 overflow-hidden">
      {/* Top Bar */}
      <header className="h-13 shrink-0 bg-slate-900 border-b border-slate-800 px-4 flex items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-amber-500/20 border border-amber-400/50 flex items-center justify-center">
              <Zap className="w-4 h-4 text-amber-400" />
            </div>
            <div>
              <div className="text-sm font-bold text-white leading-tight">
                ThaiElec SLD Studio
              </div>
              <div className="text-[10px] text-slate-400">
                วสท. 2564 · IEC 60909 · Data Center &amp; Building
              </div>
            </div>
          </div>

          <div className="h-6 w-px bg-slate-800 mx-1" />

          {/* New / Save / Open & Template Switcher */}
          <button
            onClick={handleNewProject}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-white text-xs font-semibold"
            title="ล้างกระดานเพื่อเริ่มเขียนแบบโครงการใหม่"
          >
            <FilePlus2 className="w-3.5 h-3.5" />
            สร้างใหม่
          </button>

          <button
            onClick={() => void handleSaveProject()}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
            title={
              currentFileName
                ? `บันทึกทับไฟล์เดิม (${currentFileName}) [Ctrl+S]`
                : 'บันทึกโปรเจกต์เป็นไฟล์ (.sld.json) [Ctrl+S]'
            }
          >
            <Save className="w-3.5 h-3.5" />
            บันทึก
          </button>

          <button
            onClick={() => void handleSaveAsProject()}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs"
            title="บันทึกเป็นชื่อใหม่ (Save As) [Ctrl+Shift+S]"
          >
            <SaveAll className="w-3.5 h-3.5" />
            บันทึกเป็น
          </button>

          <button
            onClick={() => void handleOpenClick()}
            className="flex items-center gap-1 px-2 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs cursor-pointer"
            title="เปิดไฟล์โปรเจกต์ (.sld.json)"
          >
            <FolderOpen className="w-3.5 h-3.5" />
            เปิดไฟล์
          </button>
          <input
            ref={fileInputRef}
            type="file"
            accept=".json,.sld.json"
            onChange={handleOpenProject}
            className="hidden"
          />

          {(saveStatus || currentFileName) && (
            <span
              className={`text-[11px] px-2 py-0.5 rounded border truncate max-w-44 ${
                saveStatus
                  ? 'bg-emerald-950/60 border-emerald-700 text-emerald-300'
                  : 'bg-slate-950 border-slate-800 text-slate-400'
              }`}
              title={currentFileName ?? undefined}
            >
              {saveStatus || currentFileName}
            </span>
          )}

          <select
            value={activeTemplateId}
            onChange={(e) => handleLoadTemplate(e.target.value)}
            className="bg-slate-950 border border-slate-700 rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-medium"
          >
            {activeTemplateId === 'blank' && (
              <option value="blank">โครงการใหม่ (หน้าว่าง)</option>
            )}
            {activeTemplateId === 'custom' && (
              <option value="custom">ไฟล์ที่เปิดอยู่</option>
            )}
            {PROJECT_TEMPLATES.map((t) => (
              <option key={t.id} value={t.id}>
                เทมเพลต: {t.name}
              </option>
            ))}
          </select>
        </div>

        {/* Center Navigation Tabs */}
        <nav className="flex items-center bg-slate-950 border border-slate-800 rounded-lg p-0.5 text-xs">
          <button
            onClick={() => setActiveTab('sld')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'sld'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Network className="w-3.5 h-3.5" />
            แบบ SLD
          </button>
          <button
            onClick={() => setActiveTab('feeder')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'feeder'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Table2 className="w-3.5 h-3.5" />
            Feeder Schedule
          </button>
          <button
            onClick={() => setActiveTab('report')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'report'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileText className="w-3.5 h-3.5" />
            รายการคำนวณ &amp; TCC
          </button>
          <button
            onClick={() => setActiveTab('boq')}
            className={`flex items-center gap-1.5 px-3 py-1.5 rounded-md font-medium transition-colors ${
              activeTab === 'boq'
                ? 'bg-sky-600 text-white'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            BOQ ({analysis.boq.length})
          </button>
        </nav>

        {/* Right Status & Export */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveTab('report')}
            className={`flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold border ${
              analysis.summary.overallPass
                ? 'bg-emerald-950/60 border-emerald-700/60 text-emerald-300'
                : 'bg-rose-950/60 border-rose-700/60 text-rose-300'
            }`}
          >
            {analysis.summary.overallPass ? (
              <CheckCircle2 className="w-3.5 h-3.5" />
            ) : (
              <AlertTriangle className="w-3.5 h-3.5" />
            )}
            <span>
              {analysis.summary.overallPass
                ? `ผ่าน ${analysis.summary.passedCircuits}/${analysis.summary.totalCircuits}`
                : `ไม่ผ่าน ${analysis.summary.failedCircuits} วงจร`}
            </span>
          </button>

          <button
            onClick={() => exportBoqToExcel(meta, analysis.boq)}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold"
          >
            <FileSpreadsheet className="w-3.5 h-3.5" />
            Export BOQ
          </button>
        </div>
      </header>

      {/* Main Content */}
      <div className="flex-1 flex min-h-0">
        {activeTab === 'sld' && (
          <>
            {/* Left Vertical Component Palette */}
            <aside className="w-56 shrink-0 bg-slate-900/90 border-r border-slate-800 flex flex-col overflow-hidden">
              <div className="p-2.5 border-b border-slate-800 space-y-1.5">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider">
                  เครื่องมือเขียนแบบ
                </div>
                <div className="grid grid-cols-3 gap-1">
                  <button
                    onClick={() => {
                      setIsConnectMode(false);
                      setIsPolylineMode(false);
                      setConnectSourceId(null);
                    }}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded text-[11px] font-medium border ${
                      !isConnectMode && !isPolylineMode
                        ? 'bg-sky-600 border-sky-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                  >
                    <MousePointer2 className="w-3.5 h-3.5" />
                    เลือก
                  </button>
                  <button
                    onClick={() => {
                      setIsConnectMode((v) => !v);
                      setIsPolylineMode(false);
                      setConnectSourceId(null);
                    }}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded text-[11px] font-medium border ${
                      isConnectMode
                        ? 'bg-amber-600 border-amber-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                    title="คลิกต้นทาง → ปลายทาง (เดินสายอัตโนมัติ)"
                  >
                    <Cable className="w-3.5 h-3.5" />
                    เดินสาย
                  </button>
                  <button
                    onClick={() => {
                      setIsPolylineMode((v) => !v);
                      setIsConnectMode(false);
                      setConnectSourceId(null);
                    }}
                    className={`flex items-center justify-center gap-1 py-1.5 rounded text-[11px] font-medium border ${
                      isPolylineMode
                        ? 'bg-emerald-600 border-emerald-500 text-white'
                        : 'bg-slate-950 border-slate-800 text-slate-300 hover:bg-slate-800'
                    }`}
                    title="วาดเส้น Polyline ต่อเนื่องแบบ AutoCAD"
                  >
                    <Spline className="w-3.5 h-3.5" />
                    Polyline
                  </button>
                </div>
              </div>

              <div className="flex-1 overflow-y-auto p-2.5 space-y-1.5">
                <div className="text-[10px] font-semibold text-slate-400 uppercase tracking-wider mb-1">
                  คลิกเพื่อวางอุปกรณ์
                </div>
                {PALETTE_ITEMS.map((item, idx) => (
                  <button
                    key={idx}
                    onClick={() => handleAddNode(item)}
                    className="w-full flex items-center gap-2.5 p-2 rounded-lg bg-slate-950/70 hover:bg-slate-800 border border-slate-800/80 text-left transition-colors group"
                  >
                    <div className="shrink-0">{item.icon}</div>
                    <div className="min-w-0 flex-1">
                      <div className="text-xs font-semibold text-slate-200 truncate">
                        {item.label}
                      </div>
                      <div className="text-[10px] text-slate-500 truncate">{item.sub}</div>
                    </div>
                    <Plus className="w-3.5 h-3.5 text-slate-600 group-hover:text-sky-400 shrink-0" />
                  </button>
                ))}
              </div>

              <div className="p-2.5 border-t border-slate-800 text-[10px] text-slate-400 flex items-center justify-between">
                <span className="flex items-center gap-1">
                  <Play className="w-3 h-3 text-emerald-400" />
                  คำนวณอัตโนมัติ (Live)
                </span>
                <span className="font-mono">{nodes.length} nodes</span>
              </div>
            </aside>

            {/* Center SLD Canvas */}
            <main className="flex-1 min-w-0 relative">
              <SldCanvas
                meta={meta}
                nodes={nodes}
                edges={edges}
                analysis={analysis}
                selectedNodeId={selectedNodeId}
                selectedNodeIds={selectedNodeIds}
                selectedEdgeId={selectedEdgeId}
                selectedTitleBlock={selectedTitleBlock}
                connectSourceId={connectSourceId}
                isConnectMode={isConnectMode}
                isPolylineMode={isPolylineMode}
                onSelectNode={(id) => {
                  if (isConnectMode && id) {
                    setConnectSourceId(id);
                  } else {
                    setSelectedNodeId(id);
                    if (id) setSelectedTitleBlock(false);
                  }
                }}
                onSelectNodes={(ids) => {
                  setSelectedNodeIds(ids);
                  if (ids.length > 0) setSelectedTitleBlock(false);
                }}
                onSelectEdge={(id) => {
                  setSelectedEdgeId(id);
                  if (id) setSelectedTitleBlock(false);
                }}
                onSelectTitleBlock={(sel) => setSelectedTitleBlock(sel)}
                onUpdateMeta={(patch) => setMeta((m) => ({ ...m, ...patch }))}
                onMoveNode={(id, x, y) =>
                  setNodes((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, x, y } : n))
                  )
                }
                onMoveNodes={handleMoveNodes}
                onCopySelected={handleCopySelected}
                onPasteClipboard={handlePasteClipboard}
                onDuplicateSelected={handleDuplicateSelected}
                onDeleteSelected={handleDeleteSelectedNodes}
                onUpdateNodesStyle={handleUpdateNodesStyle}
                onResizeNode={(id, width, height) =>
                  setNodes((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, width, height } : n))
                  )
                }
                onUpdateNode={(id, patch) =>
                  setNodes((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
                  )
                }
                onUpdateEdgeRoute={(id, patch) =>
                  setEdges((prev) =>
                    prev.map((e) => (e.id === id ? { ...e, ...patch } : e))
                  )
                }
                onConnectNodes={handleConnectNodes}
                svgRef={svgRef}
              />
            </main>

            {/* Right Properties Panel */}
            <aside className="w-80 shrink-0 bg-slate-900/90 border-l border-slate-800 overflow-hidden">
              <PropertiesPanel
                meta={meta}
                selectedNode={selectedNode}
                selectedEdge={selectedEdge}
                edgeCalc={edgeCalc}
                onUpdateMeta={(patch) => setMeta((m) => ({ ...m, ...patch }))}
                onUpdateNode={(id, patch) =>
                  setNodes((prev) =>
                    prev.map((n) => (n.id === id ? { ...n, ...patch } : n))
                  )
                }
                onDeleteNode={(id) => {
                  setNodes((prev) => prev.filter((n) => n.id !== id));
                  setEdges((prev) =>
                    prev.filter((e) => e.fromId !== id && e.toId !== id)
                  );
                  setSelectedNodeId(null);
                }}
                onUpdateEdge={(id, patch) =>
                  setEdges((prev) =>
                    prev.map((e) => (e.id === id ? { ...e, ...patch } : e))
                  )
                }
                onDeleteEdge={(id) => {
                  setEdges((prev) => prev.filter((e) => e.id !== id));
                  setSelectedEdgeId(null);
                }}
              />
            </aside>
          </>
        )}

        {activeTab === 'feeder' && (
          <div className="flex-1 min-w-0">
            <FeederScheduleView
              meta={meta}
              circuits={analysis.circuits}
              onJumpToCircuit={(edgeId) => {
                setSelectedEdgeId(edgeId);
                setSelectedNodeId(null);
                setActiveTab('sld');
              }}
            />
          </div>
        )}

        {activeTab === 'report' && (
          <div className="flex-1 min-w-0">
            <CalculationReportView
              meta={meta}
              analysis={analysis}
              onJumpToCircuit={(edgeId) => {
                setSelectedEdgeId(edgeId);
                setSelectedNodeId(null);
                setActiveTab('sld');
              }}
            />
          </div>
        )}

        {activeTab === 'boq' && (
          <div className="flex-1 min-w-0">
            <BoqView meta={meta} boq={analysis.boq} />
          </div>
        )}
      </div>

      {/* Save As Fallback Modal (when showSaveFilePicker is unavailable) */}
      {saveAsModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/60 flex items-center justify-center p-4">
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-4 w-full max-w-sm shadow-2xl space-y-3">
            <div className="text-sm font-bold text-white">บันทึกไฟล์เป็นชื่อใหม่ (Save As)</div>
            <div>
              <label className="text-xs text-slate-400">ชื่อไฟล์ (.sld.json)</label>
              <input
                type="text"
                autoFocus
                value={saveAsInputName}
                onChange={(e) => setSaveAsInputName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && saveAsInputName.trim()) {
                    const payload = JSON.stringify({ meta, nodes, edges }, null, 2);
                    downloadPayload(saveAsInputName.trim(), payload);
                    setSaveAsModalOpen(false);
                    flashSaveStatus('บันทึกเป็นชื่อใหม่แล้ว');
                  } else if (e.key === 'Escape') {
                    setSaveAsModalOpen(false);
                  }
                }}
                className="w-full mt-1 bg-slate-950 border border-slate-700 rounded-lg px-3 py-2 text-xs text-white"
              />
            </div>
            <div className="flex justify-end gap-2 pt-1">
              <button
                onClick={() => setSaveAsModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-slate-300"
              >
                ยกเลิก
              </button>
              <button
                onClick={() => {
                  if (!saveAsInputName.trim()) return;
                  const payload = JSON.stringify({ meta, nodes, edges }, null, 2);
                  downloadPayload(saveAsInputName.trim(), payload);
                  setSaveAsModalOpen(false);
                  flashSaveStatus('บันทึกเป็นชื่อใหม่แล้ว');
                }}
                className="px-3 py-1.5 rounded-lg bg-sky-600 hover:bg-sky-500 text-xs font-semibold text-white"
              >
                บันทึก
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
