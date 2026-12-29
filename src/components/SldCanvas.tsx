import React, { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  BoxSelect,
  CheckCircle2,
  ChevronDown,
  ClipboardPaste,
  Copy,
  CopyPlus,
  Download,
  Maximize2,
  Moon,
  Printer,
  Sun,
  Trash2,
  ZoomIn,
  ZoomOut,
} from 'lucide-react';
import type {
  BoxSide,
  CircuitCalcResult,
  DesignAnalysisResult,
  FreePolyline,
  ProjectMeta,
  SldEdge,
  SldNode,
} from '../types/electrical';

interface SldCanvasProps {
  meta: ProjectMeta;
  nodes: SldNode[];
  edges: SldEdge[];
  analysis: DesignAnalysisResult;
  selectedNodeId: string | null;
  selectedNodeIds?: string[];
  selectedEdgeId: string | null;
  selectedTitleBlock?: boolean;
  connectSourceId: string | null;
  isConnectMode: boolean;
  isPolylineMode?: boolean;
  onSelectNode: (id: string | null) => void;
  onSelectNodes?: (ids: string[]) => void;
  onSelectEdge: (id: string | null) => void;
  onSelectTitleBlock?: (selected: boolean) => void;
  onUpdateMeta?: (patch: Partial<ProjectMeta>) => void;
  onMoveNode: (id: string, x: number, y: number) => void;
  onMoveNodes?: (moves: { id: string; x: number; y: number }[]) => void;
  onResizeNode: (id: string, width: number, height: number) => void;
  onUpdateNode?: (id: string, patch: Partial<SldNode>) => void;
  onCopySelected?: () => void;
  onPasteClipboard?: () => void;
  onDuplicateSelected?: () => void;
  onDeleteSelected?: () => void;
  onUpdateNodesStyle?: (
    ids: string[],
    patch: Partial<Pick<SldNode, 'status' | 'borderColor' | 'fillColor' | 'borderStyle'>>
  ) => void;
  onUpdateEdgeRoute: (
    id: string,
    patch: {
      midOffsetY?: number;
      fromOffsetX?: number;
      toOffsetX?: number;
      cbPosRatio?: number;
      labelOffsetX?: number;
      labelOffsetY?: number;
      customCableText?: string;
      fontScale?: number;
      cbFontScale?: number;
      waypoints?: { x: number; y: number }[];
    }
  ) => void;
  onConnectNodes: (
    fromId: string,
    toId: string,
    waypoints?: { x: number; y: number }[],
    opts?: {
      fromOffsetX?: number;
      fromOffsetY?: number;
      fromSide?: BoxSide;
      fromBranchId?: string;
      toOffsetX?: number;
      toOffsetY?: number;
      toSide?: BoxSide;
      branchCb?: {
        type: 'MCB' | 'MCCB' | 'ACB' | 'RCBO' | 'LBS' | 'FUSE';
        ratingA: number;
        poles: 1 | 3 | 4;
        icuKa: number;
      };
    }
  ) => void;
  svgRef?: React.RefObject<SVGSVGElement | null>;
}

export const SldCanvas: React.FC<SldCanvasProps> = ({
  meta,
  nodes,
  edges,
  analysis,
  selectedNodeId,
  selectedNodeIds = selectedNodeId ? [selectedNodeId] : [],
  selectedEdgeId,
  selectedTitleBlock = false,
  connectSourceId,
  isConnectMode,
  isPolylineMode = false,
  onSelectNode,
  onSelectNodes,
  onSelectEdge,
  onSelectTitleBlock,
  onUpdateMeta,
  onMoveNode,
  onMoveNodes,
  onResizeNode,
  onUpdateNode,
  onCopySelected,
  onPasteClipboard,
  onDuplicateSelected,
  onDeleteSelected,
  onUpdateNodesStyle,
  onUpdateEdgeRoute,
  onConnectNodes,
  svgRef: externalSvgRef,
}) => {
  const internalSvgRef = useRef<SVGSVGElement | null>(null);
  const svgRef = externalSvgRef ?? internalSvgRef;

  const [zoom, setZoom] = useState(0.76);
  const [pan, setPan] = useState({ x: 16, y: 12 });
  const [cadWhite, setCadWhite] = useState(true);
  const [printMenuOpen, setPrintMenuOpen] = useState(false);
  const [printScope, setPrintScope] = useState<'with_title' | 'diagram_only' | null>(null);
  const [isSelectBoxMode, setIsSelectBoxMode] = useState(false);
  const [marquee, setMarquee] = useState<{
    startX: number;
    startY: number;
    currX: number;
    currY: number;
    additive: boolean;
  } | null>(null);
  const [draggingNode, setDraggingNode] = useState<{
    id: string;
    offsetX: number;
    offsetY: number;
    initialPositions: Map<string, { x: number; y: number }>;
  } | null>(null);
  const [resizingNode, setResizingNode] = useState<{
    id: string;
    mode: 'se' | 'e' | 's';
    startX: number;
    startY: number;
    origW: number;
    origH: number;
  } | null>(null);
  const [resizingTitle, setResizingTitle] = useState<{
    mode: 'titleW' | 'frameW' | 'frameH' | 'frameSE';
    startX: number;
    startY: number;
    origFrameW: number;
    origFrameH: number;
    origTitleW: number;
  } | null>(null);
  const [draggingEdge, setDraggingEdge] = useState<{
    id: string;
    mode: 'mid' | 'fromX' | 'toX' | 'cb' | 'label';
    startX: number;
    startY: number;
    origVal: number;
    origValY?: number;
    y1: number;
    y2: number;
    midY: number;
    fromBoxCenter: number;
    toBoxCenter: number;
  } | null>(null);
  const [isPanning, setIsPanning] = useState<{
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [polyOrtho, setPolyOrtho] = useState(true);
  const [polyFreehand, setPolyFreehand] = useState(false);
  const [freehandPoints, setFreehandPoints] = useState<{ x: number; y: number }[] | null>(null);
  const [draggingPolyLabel, setDraggingPolyLabel] = useState<{
    id: string;
    startX: number;
    startY: number;
    origX: number;
    origY: number;
  } | null>(null);
  const [polyDraft, setPolyDraft] = useState<{
    sourceNodeId: string | null;
    fromOffsetX?: number;
    fromOffsetY?: number;
    fromSide?: BoxSide;
    fromBranchId?: string;
    branchCb?: {
      type: 'MCB' | 'MCCB' | 'ACB' | 'RCBO' | 'LBS' | 'FUSE';
      ratingA: number;
      poles: 1 | 3 | 4;
      icuKa: number;
    };
    anchor: { x: number; y: number };
    points: { x: number; y: number }[];
    cursor: { x: number; y: number } | null;
  } | null>(null);
  const [selectedPolylineId, setSelectedPolylineId] = useState<string | null>(null);
  const [draggingPolyVertex, setDraggingPolyVertex] = useState<{
    kind: 'edge' | 'free';
    id: string;
    index: number;
  } | null>(null);
  const [editingEdgeLabelId, setEditingEdgeLabelId] = useState<string | null>(null);
  const [editingEdgeText, setEditingEdgeText] = useState('');
  const [editingPolyLabelId, setEditingPolyLabelId] = useState<string | null>(null);
  const [editingPolyText, setEditingPolyText] = useState('');
  const [editingTextBoxId, setEditingTextBoxId] = useState<string | null>(null);
  const [editingTextBoxVal, setEditingTextBoxVal] = useState('');
  const [selectedTextItem, setSelectedTextItem] = useState<{
    kind: 'node_label' | 'node_sublabel' | 'main_cb' | 'branch_cb' | 'edge_cb' | 'edge_cable';
    nodeId?: string;
    itemId?: string;
    edgeId?: string;
    title: string;
  } | null>(null);
  const [connectSourcePort, setConnectSourcePort] = useState<{
    nodeId: string;
    fromOffsetX?: number;
    fromOffsetY?: number;
    fromSide?: BoxSide;
    fromBranchId?: string;
    branchCb?: {
      type: 'MCB' | 'MCCB' | 'ACB' | 'RCBO' | 'LBS' | 'FUSE';
      ratingA: number;
      poles: 1 | 3 | 4;
      icuKa: number;
    };
  } | null>(null);
  const [wireDrag, setWireDrag] = useState<{
    fromId: string;
    fromX: number;
    fromY: number;
    fromOffsetX?: number;
    fromOffsetY?: number;
    fromSide?: BoxSide;
    fromBranchId?: string;
    branchCb?: {
      type: 'MCB' | 'MCCB' | 'ACB' | 'RCBO' | 'LBS' | 'FUSE';
      ratingA: number;
      poles: 1 | 3 | 4;
      icuKa: number;
    };
    cursorX: number;
    cursorY: number;
  } | null>(null);

  const circuitMap = new Map<string, CircuitCalcResult>(
    analysis.circuits.map((c) => [c.edgeId, c])
  );
  const nodeMap = new Map<string, SldNode>(nodes.map((n) => [n.id, n]));

  const resolveEdgeEndpoints = (edge: SldEdge, from: SldNode, to: SldNode) => {
    const isTie = edge.cb.normalState === 'NO' && from.type === to.type;
    const samePairEdges = edges.filter(
      (e) => e.fromId === edge.fromId && e.toId === edge.toId
    );
    const pairIdx = samePairEdges.findIndex((e) => e.id === edge.id);
    const autoSpread =
      samePairEdges.length > 1
        ? (pairIdx - (samePairEdges.length - 1) / 2) * 56
        : 0;

    const toMains = to.props.mainCbs ?? (to.props.mainCb ? [to.props.mainCb] : []);
    let autoToOffset = autoSpread;
    if (toMains.length > 1 && samePairEdges.length > 1) {
      const mIdx = Math.min(pairIdx, toMains.length - 1);
      const mSpacing = (to.width - 24) / Math.max(1, toMains.length);
      const mx = 12 + mSpacing * mIdx + mSpacing / 2;
      autoToOffset = mx - to.width / 2;
    }

    const fromBranches = from.props.branches ?? [];
    const outgoingEdges = edges.filter(
      (e) => e.fromId === edge.fromId && !(e.cb.normalState === 'NO' && from.type === nodeMap.get(e.toId)?.type)
    );
    const outIdx = outgoingEdges.findIndex((e) => e.id === edge.id);
    let autoFromOffset = autoSpread;
    if (fromBranches.length > 0 && outgoingEdges.length > 1 && from.props.busLayout !== 'loadcenter') {
      const bIdx = Math.min(Math.max(0, outIdx), fromBranches.length - 1);
      const bSpacing = (from.width - 28) / Math.max(1, fromBranches.length);
      const bx = 14 + bSpacing * bIdx + bSpacing / 2;
      autoFromOffset = bx - from.width / 2;
    }

    const fromOffX = edge.fromOffsetX ?? autoFromOffset;
    const toOffX = edge.toOffsetX ?? autoToOffset;

    const fromMains = from.props.mainCbs ?? (from.props.mainCb ? [from.props.mainCb] : []);
    const fromBusY = fromMains.length > 0 ? 38 : 14;
    let snappedFromY = from.y + from.height;
    let snappedFromX = from.x + from.width / 2 + fromOffX;
    let matchedFromBranch = false;
    let lcStubStartX: number | undefined;
    let lcStubStartY: number | undefined;

    if (edge.fromSide === 'top') {
      snappedFromX = from.x + from.width / 2 + (edge.fromOffsetX ?? 0);
      snappedFromY = from.y;
    } else if (edge.fromSide === 'left' && !(from.props.busLayout === 'loadcenter' && edge.fromBranchId)) {
      snappedFromX = from.x;
      snappedFromY = from.y + from.height / 2 + (edge.fromOffsetY ?? 0);
    } else if (edge.fromSide === 'right' && !(from.props.busLayout === 'loadcenter' && edge.fromBranchId)) {
      snappedFromX = from.x + from.width;
      snappedFromY = from.y + from.height / 2 + (edge.fromOffsetY ?? 0);
    } else if (fromBranches.length > 0 && from.props.busLayout === 'loadcenter' && edge.fromBranchId) {
      const bIdx = fromBranches.findIndex((b) => b.id === edge.fromBranchId);
      if (bIdx >= 0) {
        const isLeft = bIdx % 2 === 0;
        const row = Math.floor(bIdx / 2);
        const busTopY = fromMains.length > 0 ? 42 : 16;
        const ry = busTopY + 18 + row * 28;
        const dir = isLeft ? -1 : 1;
        const armLen = Math.min(48, from.width / 2 - 62);
        const endOffset = dir * Math.max(46, armLen);
        lcStubStartX = from.x + from.width / 2 + endOffset;
        lcStubStartY = from.y + ry;
        snappedFromX = isLeft ? from.x : from.x + from.width;
        snappedFromY = from.y + ry;
        matchedFromBranch = true;
      }
    } else if (fromBranches.length > 0 && from.props.busLayout !== 'loadcenter') {
      const bSpacing = (from.width - 28) / Math.max(1, fromBranches.length);
      const explicitIdx = edge.fromBranchId
        ? fromBranches.findIndex((b) => b.id === edge.fromBranchId)
        : -1;
      if (explicitIdx >= 0) {
        const bxOff = 14 + bSpacing * explicitIdx + bSpacing / 2 - from.width / 2;
        snappedFromY = from.y + fromBusY + 42;
        snappedFromX = from.x + from.width / 2 + bxOff;
        matchedFromBranch = true;
      } else {
        let bestDiff = Infinity;
        let bestBxOff = fromOffX;
        fromBranches.forEach((_, idx) => {
          const bxOff = 14 + bSpacing * idx + bSpacing / 2 - from.width / 2;
          const d = Math.abs(fromOffX - bxOff);
          if (d < bestDiff) {
            bestDiff = d;
            bestBxOff = bxOff;
          }
        });
        if (bestDiff <= 24) {
          snappedFromY = from.y + fromBusY + 42;
          snappedFromX = from.x + from.width / 2 + bestBxOff;
          matchedFromBranch = true;
        }
      }
    }

    let snappedToY = to.y;
    let snappedToX = to.x + to.width / 2 + toOffX;
    let matchedToMain = false;
    if (edge.toSide === 'bottom') {
      snappedToX = to.x + to.width / 2 + (edge.toOffsetX ?? 0);
      snappedToY = to.y + to.height;
    } else if (edge.toSide === 'left') {
      snappedToX = to.x;
      snappedToY = to.y + to.height / 2 + (edge.toOffsetY ?? 0);
    } else if (edge.toSide === 'right') {
      snappedToX = to.x + to.width;
      snappedToY = to.y + to.height / 2 + (edge.toOffsetY ?? 0);
    } else if (toMains.length > 0) {
      const mSpacing = (to.width - 24) / Math.max(1, toMains.length);
      let bestDiff = Infinity;
      let bestMxOff = toOffX;
      toMains.forEach((_, idx) => {
        const mxOff = 12 + mSpacing * idx + mSpacing / 2 - to.width / 2;
        const d = Math.abs(toOffX - mxOff);
        if (d < bestDiff) {
          bestDiff = d;
          bestMxOff = mxOff;
        }
      });
      if (bestDiff <= 24) {
        snappedToY = to.y + 4;
        snappedToX = to.x + to.width / 2 + bestMxOff;
        matchedToMain = true;
      }
    }

    const x1 = isTie ? from.x + from.width : snappedFromX;
    const y1 = isTie ? from.y + from.height / 2 : snappedFromY;
    const x2 = isTie ? to.x : snappedToX;
    const y2 = isTie ? to.y + to.height / 2 : snappedToY;

    return {
      isTie,
      fromOffX,
      toOffX,
      x1,
      y1,
      x2,
      y2,
      matchedFromBranch,
      matchedToMain,
      lcStubStartX,
      lcStubStartY,
    };
  };

  // Theme tokens: AIS CAD White vs Dark Studio (force white when printing)
  const effectiveCadWhite = printScope !== null ? true : cadWhite;
  const th = effectiveCadWhite
    ? {
        bg: '#ffffff',
        grid: '#e2e8f0',
        border: '#0f172a',
        boxBg: '#ffffff',
        textMain: '#0f172a',
        textSub: '#334155',
        wire: '#0f172a',
        bus: '#0f172a',
        edpBus: '#b45309',
        tieWire: '#b91c1c',
        accent: '#0284c7',
        fail: '#dc2626',
        ok: '#15803d',
      }
    : {
        bg: '#0b1120',
        grid: '#1e293b',
        border: '#475569',
        boxBg: '#0f172a',
        textMain: '#f8fafc',
        textSub: '#94a3b8',
        wire: '#cbd5e1',
        bus: '#facc15',
        edpBus: '#f97316',
        tieWire: '#f59e0b',
        accent: '#38bdf8',
        fail: '#ef4444',
        ok: '#10b981',
      };

  const toCanvasCoords = (clientX: number, clientY: number) => {
    const svg = svgRef.current;
    if (!svg) return { x: 0, y: 0 };
    const rect = svg.getBoundingClientRect();
    return {
      x: (clientX - rect.left - pan.x) / zoom,
      y: (clientY - rect.top - pan.y) / zoom,
    };
  };

  const frameW = meta.frameWidth ?? 1420;
  const frameH = meta.frameHeight ?? 1060;
  const titleW = meta.titleWidth ?? 192;
  const titleFontScale = meta.titleFontScale ?? 1;
  const sheetMargin = 14;
  const titleX = frameW - sheetMargin - titleW;
  const titleY = sheetMargin;
  const titleH = frameH - sheetMargin * 2;
  const bottomStripY = frameH - sheetMargin - 80;
  const bottomStripW = Math.max(300, titleX - sheetMargin * 2);
  const innerFrameW = Math.max(400, titleX - sheetMargin);
  const innerFrameH = Math.max(300, bottomStripY - sheetMargin);

  useEffect(() => {
    if (!printScope) return;
    const onAfterPrint = () => setPrintScope(null);
    window.addEventListener('afterprint', onAfterPrint);
    const timer = window.setTimeout(() => {
      window.print();
    }, 60);
    return () => {
      window.clearTimeout(timer);
      window.removeEventListener('afterprint', onAfterPrint);
    };
  }, [printScope]);

  useEffect(() => {
    if (!isPolylineMode) {
      setPolyDraft(null);
      setFreehandPoints(null);
    }
  }, [isPolylineMode]);

  const snapPolyPoint = (
    raw: { x: number; y: number },
    lastPt: { x: number; y: number } | null,
    shiftFree: boolean
  ) => {
    const sx = Math.round(raw.x / 10) * 10;
    const sy = Math.round(raw.y / 10) * 10;
    if (!lastPt || !polyOrtho || shiftFree) {
      return { x: sx, y: sy };
    }
    const dx = Math.abs(sx - lastPt.x);
    const dy = Math.abs(sy - lastPt.y);
    return dx >= dy ? { x: sx, y: lastPt.y } : { x: lastPt.x, y: sy };
  };

  const finishFreePolyline = () => {
    if (!polyDraft) return;
    const allPts = polyDraft.sourceNodeId
      ? [polyDraft.anchor, ...polyDraft.points]
      : polyDraft.points;
    if (allPts.length >= 2 && onUpdateMeta) {
      const nextPoly: FreePolyline = {
        id: `poly-${Date.now().toString(36)}`,
        points: allPts,
        color: '#dc2626',
        style: 'dashed',
        width: 1.8,
        showCableLabel: true,
        cableText: '(4x10-IEC01\n1x10-IEC01/N,1x4/G)\nIN 1" IMC\n25m',
        showCb: false,
        cbText: '3P,32 AT\nIC> 10 KA',
      };
      onUpdateMeta({ polylines: [...(meta.polylines ?? []), nextPoly] });
      setSelectedPolylineId(nextPoly.id);
    }
    setPolyDraft(null);
  };

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (polyDraft) {
        if (e.key === 'Escape') {
          e.preventDefault();
          setPolyDraft(null);
        } else if (e.key === 'Backspace' || e.key.toLowerCase() === 'z') {
          e.preventDefault();
          setPolyDraft((prev) => {
            if (!prev) return null;
            if (prev.points.length === 0) return null;
            const nextPts = prev.points.slice(0, -1);
            if (!prev.sourceNodeId && nextPts.length === 0) return null;
            return { ...prev, points: nextPts };
          });
        } else if (e.key === 'Enter') {
          e.preventDefault();
          finishFreePolyline();
        }
        return;
      }
      if ((e.key === 'Delete' || e.key === 'Backspace') && selectedPolylineId && onUpdateMeta) {
        const target = e.target as HTMLElement | null;
        if (
          target &&
          (target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.tagName === 'SELECT')
        ) {
          return;
        }
        e.preventDefault();
        onUpdateMeta({
          polylines: (meta.polylines ?? []).filter((p) => p.id !== selectedPolylineId),
        });
        setSelectedPolylineId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const handleMouseDownCanvas = (e: React.MouseEvent<SVGSVGElement>) => {
    if (isPolylineMode && e.button === 0) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      if (polyFreehand) {
        setFreehandPoints([{ x: Math.round(pt.x), y: Math.round(pt.y) }]);
        setSelectedPolylineId(null);
        return;
      }
      if (!polyDraft) {
        const snapped = snapPolyPoint(pt, null, e.shiftKey);
        setPolyDraft({
          sourceNodeId: null,
          anchor: snapped,
          points: [snapped],
          cursor: snapped,
        });
      } else {
        const lastPt =
          polyDraft.points.length > 0
            ? polyDraft.points[polyDraft.points.length - 1]
            : polyDraft.anchor;
        const snapped = snapPolyPoint(pt, lastPt, e.shiftKey);
        setPolyDraft((prev) =>
          prev ? { ...prev, points: [...prev.points, snapped], cursor: snapped } : null
        );
      }
      return;
    }

    if (e.target === svgRef.current || (e.target as SVGElement).dataset.bg === 'true') {
      setSelectedPolylineId(null);
      if (isSelectBoxMode || e.shiftKey) {
        const pt = toCanvasCoords(e.clientX, e.clientY);
        onSelectEdge(null);
        onSelectTitleBlock?.(false);
        setMarquee({
          startX: pt.x,
          startY: pt.y,
          currX: pt.x,
          currY: pt.y,
          additive: e.shiftKey && selectedNodeIds.length > 0,
        });
        return;
      }
      onSelectNode(null);
      onSelectNodes?.([]);
      onSelectEdge(null);
      onSelectTitleBlock?.(false);
      setIsPanning({
        startX: e.clientX,
        startY: e.clientY,
        origX: pan.x,
        origY: pan.y,
      });
    }
  };

  const handleMouseMove = (e: React.MouseEvent<SVGSVGElement>) => {
    if (draggingPolyLabel && onUpdateMeta) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const dx = pt.x - draggingPolyLabel.startX;
      const dy = pt.y - draggingPolyLabel.startY;
      onUpdateMeta({
        polylines: (meta.polylines ?? []).map((pl) =>
          pl.id === draggingPolyLabel.id
            ? {
                ...pl,
                labelOffsetX: Math.round((draggingPolyLabel.origX + dx) / 5) * 5,
                labelOffsetY: Math.round((draggingPolyLabel.origY + dy) / 5) * 5,
              }
            : pl
        ),
      });
      return;
    }
    if (isPolylineMode && polyFreehand && freehandPoints) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const last = freehandPoints[freehandPoints.length - 1];
      if (!last || Math.hypot(pt.x - last.x, pt.y - last.y) >= 8) {
        setFreehandPoints([...freehandPoints, { x: Math.round(pt.x), y: Math.round(pt.y) }]);
      }
      return;
    }
    if (isPolylineMode && polyDraft) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const lastPt =
        polyDraft.points.length > 0
          ? polyDraft.points[polyDraft.points.length - 1]
          : polyDraft.anchor;
      const snapped = snapPolyPoint(pt, lastPt, e.shiftKey);
      setPolyDraft((prev) => (prev ? { ...prev, cursor: snapped } : null));
      return;
    }
    if (draggingPolyVertex) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const sx = Math.round(pt.x / 10) * 10;
      const sy = Math.round(pt.y / 10) * 10;
      if (draggingPolyVertex.kind === 'edge') {
        const edge = edges.find((ed) => ed.id === draggingPolyVertex.id);
        if (edge?.waypoints) {
          const next = edge.waypoints.map((p, idx) =>
            idx === draggingPolyVertex.index ? { x: sx, y: sy } : p
          );
          onUpdateEdgeRoute(edge.id, { waypoints: next });
        }
      } else if (draggingPolyVertex.kind === 'free' && onUpdateMeta) {
        const nextPolys = (meta.polylines ?? []).map((pl) =>
          pl.id === draggingPolyVertex.id
            ? {
                ...pl,
                points: pl.points.map((p, idx) =>
                  idx === draggingPolyVertex.index ? { x: sx, y: sy } : p
                ),
              }
            : pl
        );
        onUpdateMeta({ polylines: nextPolys });
      }
      return;
    }
    if (marquee) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setMarquee((prev) => (prev ? { ...prev, currX: pt.x, currY: pt.y } : null));
    } else if (resizingTitle) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const dx = pt.x - resizingTitle.startX;
      const dy = pt.y - resizingTitle.startY;
      if (resizingTitle.mode === 'titleW') {
        const nextTitleW = Math.max(
          130,
          Math.min(440, Math.round((resizingTitle.origTitleW - dx) / 10) * 10)
        );
        onUpdateMeta?.({ titleWidth: nextTitleW });
      } else {
        const nextFrameW =
          resizingTitle.mode === 'frameH'
            ? resizingTitle.origFrameW
            : Math.max(820, Math.round((resizingTitle.origFrameW + dx) / 10) * 10);
        const nextFrameH =
          resizingTitle.mode === 'frameW'
            ? resizingTitle.origFrameH
            : Math.max(620, Math.round((resizingTitle.origFrameH + dy) / 10) * 10);
        onUpdateMeta?.({ frameWidth: nextFrameW, frameHeight: nextFrameH });
      }
    } else if (resizingNode) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const dx = pt.x - resizingNode.startX;
      const dy = pt.y - resizingNode.startY;
      const nextW =
        resizingNode.mode === 's'
          ? resizingNode.origW
          : Math.max(110, Math.round((resizingNode.origW + dx) / 10) * 10);
      const nextH =
        resizingNode.mode === 'e'
          ? resizingNode.origH
          : Math.max(48, Math.round((resizingNode.origH + dy) / 10) * 10);
      onResizeNode(resizingNode.id, nextW, nextH);
    } else if (draggingEdge) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      if (draggingEdge.mode === 'mid') {
        const dy = pt.y - draggingEdge.startY;
        const snapped = Math.round((draggingEdge.origVal + dy) / 10) * 10;
        onUpdateEdgeRoute(draggingEdge.id, { midOffsetY: snapped });
      } else if (draggingEdge.mode === 'fromX') {
        const dx = pt.x - draggingEdge.startX;
        let snapped = Math.round((draggingEdge.origVal + dx) / 5) * 5;
        const edgeObj = edges.find((ed) => ed.id === draggingEdge.id);
        const fromNode = edgeObj ? nodeMap.get(edgeObj.fromId) : undefined;
        if (fromNode && fromNode.props.branches?.length && fromNode.props.busLayout !== 'loadcenter') {
          const brCount = fromNode.props.branches.length;
          const spacing = (fromNode.width - 28) / Math.max(1, brCount);
          for (let i = 0; i < brCount; i++) {
            const brOff = 14 + spacing * i + spacing / 2 - fromNode.width / 2;
            if (Math.abs(snapped - brOff) <= 10) {
              snapped = Number(brOff.toFixed(1));
              break;
            }
          }
        }
        onUpdateEdgeRoute(draggingEdge.id, { fromOffsetX: snapped });
      } else if (draggingEdge.mode === 'toX') {
        const dx = pt.x - draggingEdge.startX;
        let snapped = Math.round((draggingEdge.origVal + dx) / 5) * 5;
        const edgeObj = edges.find((ed) => ed.id === draggingEdge.id);
        const toNode = edgeObj ? nodeMap.get(edgeObj.toId) : undefined;
        const toMains = toNode ? (toNode.props.mainCbs ?? (toNode.props.mainCb ? [toNode.props.mainCb] : [])) : [];
        if (toNode && toMains.length > 0) {
          const mSpacing = (toNode.width - 24) / Math.max(1, toMains.length);
          for (let i = 0; i < toMains.length; i++) {
            const mOff = 12 + mSpacing * i + mSpacing / 2 - toNode.width / 2;
            if (Math.abs(snapped - mOff) <= 10) {
              snapped = Number(mOff.toFixed(1));
              break;
            }
          }
        }
        onUpdateEdgeRoute(draggingEdge.id, { toOffsetX: snapped });
      } else if (draggingEdge.mode === 'label') {
        const dx = pt.x - draggingEdge.startX;
        const dy = pt.y - draggingEdge.startY;
        const snappedX = Math.round((draggingEdge.origVal + dx) / 5) * 5;
        const snappedY = Math.round(((draggingEdge.origValY ?? 0) + dy) / 5) * 5;
        onUpdateEdgeRoute(draggingEdge.id, {
          labelOffsetX: snappedX,
          labelOffsetY: snappedY,
        });
      } else {
        const span = draggingEdge.y2 - draggingEdge.midY;
        const ratio =
          Math.abs(span) > 15
            ? Math.max(0.15, Math.min(0.85, (pt.y - draggingEdge.midY) / span))
            : 0.45;
        onUpdateEdgeRoute(draggingEdge.id, { cbPosRatio: Number(ratio.toFixed(2)) });
      }
    } else if (draggingNode) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      const snappedX = Math.round((pt.x - draggingNode.offsetX) / 10) * 10;
      const snappedY = Math.round((pt.y - draggingNode.offsetY) / 10) * 10;
      const anchorOrig = draggingNode.initialPositions.get(draggingNode.id);
      if (anchorOrig && onMoveNodes && draggingNode.initialPositions.size > 1) {
        const dx = snappedX - anchorOrig.x;
        const dy = snappedY - anchorOrig.y;
        const moves: { id: string; x: number; y: number }[] = [];
        draggingNode.initialPositions.forEach((pos, id) => {
          moves.push({ id, x: pos.x + dx, y: pos.y + dy });
        });
        onMoveNodes(moves);
      } else {
        onMoveNode(draggingNode.id, snappedX, snappedY);
      }
    } else if (wireDrag) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      setWireDrag({ ...wireDrag, cursorX: pt.x, cursorY: pt.y });
    } else if (isPanning) {
      setPan({
        x: isPanning.origX + (e.clientX - isPanning.startX),
        y: isPanning.origY + (e.clientY - isPanning.startY),
      });
    }
  };

  const handleMouseUp = (e: React.MouseEvent<SVGSVGElement>) => {
    if (draggingPolyLabel) {
      setDraggingPolyLabel(null);
      return;
    }
    if (freehandPoints) {
      if (freehandPoints.length >= 2 && onUpdateMeta) {
        const nextPoly: FreePolyline = {
          id: `poly-${Date.now().toString(36)}`,
          points: freehandPoints,
          color: '#dc2626',
          style: 'dashed',
          width: 1.8,
          showCableLabel: true,
          cableText: '(4x10-IEC01\n1x10-IEC01/N,1x4/G)\nIN 1" IMC\n25m',
          showCb: false,
          cbText: '3P,32 AT\nIC> 10 KA',
        };
        onUpdateMeta({ polylines: [...(meta.polylines ?? []), nextPoly] });
        setSelectedPolylineId(nextPoly.id);
      }
      setFreehandPoints(null);
      return;
    }
    if (wireDrag) {
      const pt = toCanvasCoords(e.clientX, e.clientY);
      let matchedNode: SldNode | undefined;
      let matchedToSide: BoxSide | undefined;
      let matchedToOffsetX: number | undefined;
      let matchedToOffsetY: number | undefined;
      for (const n of nodes) {
        if (n.id === wireDrag.fromId) continue;
        const mains = n.props.mainCbs ?? (n.props.mainCb ? [n.props.mainCb] : []);
        if (mains.length > 0) {
          const mSpacing = (n.width - 24) / Math.max(1, mains.length);
          for (let i = 0; i < mains.length; i++) {
            const mx = n.x + 12 + mSpacing * i + mSpacing / 2;
            const my = n.y + 4;
            if (Math.hypot(pt.x - mx, pt.y - my) <= 18) {
              matchedNode = n;
              matchedToSide = 'top';
              matchedToOffsetX = Number((mx - (n.x + n.width / 2)).toFixed(1));
              break;
            }
          }
        }
        if (matchedNode) break;
        const sidePorts: { side: BoxSide; px: number; py: number }[] = [
          { side: 'top', px: n.x + n.width / 2, py: n.y },
          { side: 'bottom', px: n.x + n.width / 2, py: n.y + n.height },
          { side: 'left', px: n.x, py: n.y + n.height / 2 },
          { side: 'right', px: n.x + n.width, py: n.y + n.height / 2 },
        ];
        for (const sp of sidePorts) {
          if (Math.hypot(pt.x - sp.px, pt.y - sp.py) <= 18) {
            matchedNode = n;
            matchedToSide = sp.side;
            matchedToOffsetX = 0;
            matchedToOffsetY = 0;
            break;
          }
        }
        if (matchedNode) break;
      }
      if (!matchedNode) {
        matchedNode = nodes.find(
          (n) =>
            n.id !== wireDrag.fromId &&
            pt.x >= n.x - 8 &&
            pt.x <= n.x + n.width + 8 &&
            pt.y >= n.y - 12 &&
            pt.y <= n.y + n.height + 8
        );
      }
      if (matchedNode) {
        onConnectNodes(wireDrag.fromId, matchedNode.id, undefined, {
          fromOffsetX: wireDrag.fromOffsetX,
          fromOffsetY: wireDrag.fromOffsetY,
          fromSide: wireDrag.fromSide,
          fromBranchId: wireDrag.fromBranchId,
          toOffsetX: matchedToOffsetX,
          toOffsetY: matchedToOffsetY,
          toSide: matchedToSide,
          branchCb: wireDrag.branchCb,
        });
      }
      setWireDrag(null);
      return;
    }
    if (marquee) {
      const minX = Math.min(marquee.startX, marquee.currX);
      const maxX = Math.max(marquee.startX, marquee.currX);
      const minY = Math.min(marquee.startY, marquee.currY);
      const maxY = Math.max(marquee.startY, marquee.currY);
      if (maxX - minX > 4 || maxY - minY > 4) {
        const hitIds = nodes
          .filter(
            (n) =>
              n.x + n.width >= minX &&
              n.x <= maxX &&
              n.y + n.height >= minY &&
              n.y <= maxY
          )
          .map((n) => n.id);
        if (marquee.additive) {
          const merged = Array.from(new Set([...selectedNodeIds, ...hitIds]));
          onSelectNodes?.(merged);
        } else {
          onSelectNodes?.(hitIds);
        }
      }
      setMarquee(null);
    }
    setDraggingNode(null);
    setResizingNode(null);
    setResizingTitle(null);
    setDraggingEdge(null);
    setDraggingPolyVertex(null);
    setIsPanning(null);
  };

  const handleExportSvg = () => {
    if (!svgRef.current) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svgRef.current);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `SLD-${meta.docNo}.svg`;
    a.click();
    URL.revokeObjectURL(url);
  };

  /**
   * Authentic AIS / SNB Consultant Electrical Symbols
   */
  const renderNodeSymbol = (n: SldNode) => {
    const cx = n.width / 2;
    const stroke = th.wire;
    const nFs = n.fontScale ?? 1;

    if (n.type === 'utility_hv') {
      // PEA Overhead + Drop-out Fuse + Lightning Arrester + PEA Meter
      return (
        <g transform={`translate(${cx}, 18)`}>
          {/* Incoming line + Arrow */}
          <line x1={-45} y1={-6} x2={45} y2={-6} stroke={stroke} strokeWidth={1.6} />
          <circle cx={-26} cy={-6} r={5} fill={th.boxBg} stroke={stroke} strokeWidth={1.2} />
          <text x={-26} y={-3} textAnchor="middle" fill={stroke} fontSize={7} fontWeight="bold">
            M
          </text>
          {/* Drop-out fuse cutout */}
          <line x1={0} y1={-6} x2={8} y2={8} stroke={stroke} strokeWidth={1.6} />
          <rect x={1} y={-2} width={5} height={8} transform="rotate(-25 3 2)" fill={th.boxBg} stroke={stroke} strokeWidth={1} />
          {/* Lightning Arrester */}
          <line x1={22} y1={-6} x2={22} y2={8} stroke={stroke} strokeWidth={1.1} />
          <polyline points="19,1 25,4 19,7 25,10" fill="none" stroke={stroke} strokeWidth={1} />
          <line x1={17} y1={11} x2={27} y2={11} stroke={stroke} strokeWidth={1.1} />
          <line x1={19} y1={14} x2={25} y2={14} stroke={stroke} strokeWidth={1.1} />
        </g>
      );
    }

    if (n.type === 'rmu') {
      // SF6 Ring Main Unit (1 IN + 2 OUT LBS)
      return (
        <g transform={`translate(${cx}, 18)`}>
          <line x1={-45} y1={0} x2={45} y2={0} stroke={stroke} strokeWidth={2.4} />
          <circle cx={-25} cy={0} r={3} fill={stroke} />
          <circle cx={0} cy={0} r={3} fill={stroke} />
          <circle cx={25} cy={0} r={3} fill={stroke} />
          <text x={-25} y={-6} textAnchor="middle" fill={th.textSub} fontSize={7}>LBS</text>
          <text x={25} y={-6} textAnchor="middle" fill={th.textSub} fontSize={7}>LBS</text>
        </g>
      );
    }

    if (n.type === 'transformer') {
      // AIS Oil-Immersed Transformer: Double circle + Delta/Wye + Ground + 49A/49T
      return (
        <g transform={`translate(${cx}, 22)`}>
          <circle cx={0} cy={-8} r={11} fill={th.boxBg} stroke={stroke} strokeWidth={1.8} />
          <circle cx={0} cy={7} r={11} fill="none" stroke={stroke} strokeWidth={1.8} />
          {/* Delta top */}
          <polygon points="0,-13 -5,-5 5,-5" fill="none" stroke={stroke} strokeWidth={1} />
          {/* Wye bottom */}
          <line x1={0} y1={7} x2={0} y2={12} stroke={stroke} strokeWidth={1} />
          <line x1={0} y1={7} x2={-4} y2={3} stroke={stroke} strokeWidth={1} />
          <line x1={0} y1={7} x2={4} y2={3} stroke={stroke} strokeWidth={1} />
          {/* Temp relay 49A / 49T circles */}
          <circle cx={-26} cy={-4} r={6} fill={th.boxBg} stroke={stroke} strokeWidth={1} />
          <text x={-26} y={-1.5} textAnchor="middle" fill={stroke} fontSize={6.5}>49A</text>
          <circle cx={-26} cy={10} r={6} fill={th.boxBg} stroke={stroke} strokeWidth={1} />
          <text x={-26} y={12.5} textAnchor="middle" fill={stroke} fontSize={6.5}>49T</text>
          {/* Neutral ground */}
          <line x1={11} y1={7} x2={22} y2={7} stroke={stroke} strokeWidth={1} />
          <line x1={22} y1={7} x2={22} y2={13} stroke={stroke} strokeWidth={1} />
          <line x1={18} y1={13} x2={26} y2={13} stroke={stroke} strokeWidth={1} />
          <line x1={20} y1={16} x2={24} y2={16} stroke={stroke} strokeWidth={1} />
        </g>
      );
    }

    if (n.type === 'generator') {
      // Generator G + GCP enclosure
      return (
        <g transform={`translate(${cx}, 22)`}>
          <circle cx={0} cy={0} r={14} fill={th.boxBg} stroke={stroke} strokeWidth={1.8} />
          <text x={0} y={4.5} textAnchor="middle" fill={stroke} fontSize={13} fontWeight="bold">
            G
          </text>
          <rect x={20} y={-10} width={22} height={18} fill={th.boxBg} stroke={stroke} strokeWidth={1} />
          <text x={31} y={2} textAnchor="middle" fill={stroke} fontSize={7} fontWeight="bold">
            GCP
          </text>
        </g>
      );
    }

    if (n.type === 'ats' || n.type === 'mts') {
      // AIS Dual-throw ATS / MTS.AC / MTS-UPS with ON1 / OFF / ON2 + Pilot Lamps + [R] SCADA
      return (
        <g transform={`translate(${cx}, 18)`}>
          {/* Top 1 & 2 terminals + 3xE27 6A fuses */}
          <circle cx={-20} cy={-7} r={2.8} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <circle cx={20} cy={-7} r={2.8} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <circle cx={0} cy={9} r={2.8} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <line x1={0} y1={9} x2={-18} y2={-5} stroke={stroke} strokeWidth={1.8} />
          <text x={-32} y={-4} fill={th.textSub} fontSize={6.5} fontWeight="bold">ON1</text>
          <text x={24} y={-4} fill={th.textSub} fontSize={6.5} fontWeight="bold">ON2</text>
          {/* Pilot Lamps */}
          <circle cx={-38} cy={6} r={3.5} fill={th.boxBg} stroke={stroke} strokeWidth={0.9} />
          <line x1={-40.5} y1={3.5} x2={-35.5} y2={8.5} stroke={stroke} strokeWidth={0.8} />
          <line x1={-35.5} y1={3.5} x2={-40.5} y2={8.5} stroke={stroke} strokeWidth={0.8} />
          <circle cx={38} cy={6} r={3.5} fill={th.boxBg} stroke={stroke} strokeWidth={0.9} />
          <line x1={35.5} y1={3.5} x2={40.5} y2={8.5} stroke={stroke} strokeWidth={0.8} />
          <line x1={40.5} y1={3.5} x2={35.5} y2={8.5} stroke={stroke} strokeWidth={0.8} />
          {/* Relay [R] SCADA */}
          <rect x={22} y={5} width={11} height={8} fill={th.boxBg} stroke={stroke} strokeWidth={0.9} />
          <text x={27.5} y={11} textAnchor="middle" fill={stroke} fontSize={6} fontWeight="bold">R</text>
        </g>
      );
    }

    if (n.type === 'ups') {
      // Authentic AIS UPS: Battery Rack #1/#2 + AC/DC Rectifier + DC/AC Inverter + Static Switch
      return (
        <g transform={`translate(${cx - 46}, 8)`}>
          {/* Battery symbol on left */}
          <line x1={-12} y1={6} x2={-4} y2={6} stroke={stroke} strokeWidth={1.6} />
          <line x1={-10} y1={10} x2={-6} y2={10} stroke={stroke} strokeWidth={1.6} />
          <line x1={-12} y1={14} x2={-4} y2={14} stroke={stroke} strokeWidth={1.6} />
          <line x1={-8} y1={14} x2={-8} y2={20} stroke={stroke} strokeWidth={1} />
          <text x={-16} y={25} fill={th.textSub} fontSize={5.5}>BATT</text>
          {/* Rectifier AC/DC */}
          <rect x={2} y={0} width={30} height={20} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <line x1={2} y1={20} x2={32} y2={0} stroke={stroke} strokeWidth={1} />
          <text x={8} y={9} fill={stroke} fontSize={6.5} fontWeight="bold">AC</text>
          <text x={19} y={17} fill={stroke} fontSize={6.5} fontWeight="bold">DC</text>
          {/* Inverter DC/AC */}
          <rect x={38} y={0} width={30} height={20} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <line x1={38} y1={20} x2={68} y2={0} stroke={stroke} strokeWidth={1} />
          <text x={44} y={9} fill={stroke} fontSize={6.5} fontWeight="bold">DC</text>
          <text x={55} y={17} fill={stroke} fontSize={6.5} fontWeight="bold">AC</text>
          <line x1={32} y1={10} x2={38} y2={10} stroke={stroke} strokeWidth={1.3} />
          {/* Static Switch */}
          <rect x={74} y={2} width={18} height={16} fill={th.boxBg} stroke={stroke} strokeWidth={1.1} />
          <text x={83} y={12} textAnchor="middle" fill={stroke} fontSize={6} fontWeight="bold">SS</text>
        </g>
      );
    }

    if (n.type === 'gcp') {
      // Generator Control Panel + Fuel Day Tank + Ultra Sonic Sensor [US]
      return (
        <g transform={`translate(${cx}, 18)`}>
          <rect x={-48} y={-10} width={34} height={18} fill={th.boxBg} stroke={stroke} strokeWidth={1.2} />
          <text x={-31} y={1.5} textAnchor="middle" fill={stroke} fontSize={7} fontWeight="bold">GCP</text>
          <rect x={-6} y={-10} width={32} height={18} fill={th.boxBg} stroke={stroke} strokeWidth={1.2} />
          <text x={10} y={1.5} textAnchor="middle" fill={stroke} fontSize={6.5}>TANK</text>
          <rect x={32} y={-8} width={16} height={14} fill={th.boxBg} stroke={stroke} strokeWidth={1.1} />
          <text x={40} y={1.5} textAnchor="middle" fill={stroke} fontSize={6.5} fontWeight="bold">US</text>
        </g>
      );
    }

    if (n.type === 'surge_arrester') {
      // AIS Surge Voltage / Lightning Current Arrester (SA / LA)
      const isLa = n.props.arresterType === 'LA' || n.props.arresterType === 'LA+SA';
      return (
        <g transform={`translate(${cx}, 18)`}>
          <rect x={-16} y={-9} width={16} height={14} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <line x1={-16} y1={5} x2={0} y2={-9} stroke={stroke} strokeWidth={1.2} />
          {isLa && (
            <g transform="translate(6, -9)">
              <rect x={0} y={0} width={16} height={14} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
              <line x1={3} y1={7} x2={13} y2={7} stroke={stroke} strokeWidth={1.1} />
              <polyline points="6,4 3,7 6,10" fill="none" stroke={stroke} strokeWidth={1} />
              <polyline points="10,4 13,7 10,10" fill="none" stroke={stroke} strokeWidth={1} />
            </g>
          )}
          <circle cx={-26} cy={-2} r={6} fill={th.boxBg} stroke={stroke} strokeWidth={1} />
          <text x={-26} y={0.5} textAnchor="middle" fill={stroke} fontSize={6.5} fontWeight="bold">
            {isLa ? '1' : '3'}
          </text>
          {/* PE Ground */}
          <line x1={0} y1={5} x2={0} y2={11} stroke={stroke} strokeWidth={1.1} />
          <line x1={-6} y1={11} x2={6} y2={11} stroke={stroke} strokeWidth={1.2} />
          <line x1={-4} y1={14} x2={4} y2={14} stroke={stroke} strokeWidth={1.2} />
        </g>
      );
    }

    if (n.type === 'hrc_fuse') {
      return (
        <g transform={`translate(${cx}, 17)`}>
          <rect x={-16} y={-6} width={32} height={12} fill={th.boxBg} stroke={stroke} strokeWidth={1.3} />
          <line x1={-24} y1={0} x2={24} y2={0} stroke={stroke} strokeWidth={1.3} />
        </g>
      );
    }

    if (n.type === 'digital_meter') {
      return (
        <g transform={`translate(${cx}, 18)`}>
          <rect x={-22} y={-9} width={28} height={16} fill={th.boxBg} stroke={stroke} strokeWidth={1.2} />
          <text x={-8} y={1.5} textAnchor="middle" fill={stroke} fontSize={7.5} fontWeight="bold">DPM</text>
          {/* Pilot Lamps R Y B */}
          {[0, 1, 2].map((i) => (
            <g key={i} transform={`translate(${14 + i * 9}, -1)`}>
              <circle cx={0} cy={0} r={3.2} fill={th.boxBg} stroke={stroke} strokeWidth={0.9} />
              <line x1={-2.2} y1={-2.2} x2={2.2} y2={2.2} stroke={stroke} strokeWidth={0.8} />
              <line x1={2.2} y1={-2.2} x2={-2.2} y2={2.2} stroke={stroke} strokeWidth={0.8} />
            </g>
          ))}
        </g>
      );
    }

    if (n.type === 'ground_rod') {
      return (
        <g transform={`translate(${cx}, 16)`}>
          <rect x={-28} y={-8} width={14} height={14} fill={th.boxBg} stroke={stroke} strokeWidth={1.1} />
          <text x={-21} y={1.5} textAnchor="middle" fill={stroke} fontSize={7.5} fontWeight="bold">T</text>
          <line x1={-14} y1={0} x2={16} y2={0} stroke={stroke} strokeWidth={1.3} />
          <line x1={16} y1={-4} x2={16} y2={10} stroke={stroke} strokeWidth={2} />
          <line x1={8} y1={10} x2={24} y2={10} stroke={stroke} strokeWidth={1.4} />
          <line x1={11} y1={13} x2={21} y2={13} stroke={stroke} strokeWidth={1.2} />
        </g>
      );
    }

    if (n.type === 'cap_bank') {
      // Capacitor + 6% Detuned Reactor
      return (
        <g transform={`translate(${cx}, 18)`}>
          <line x1={-12} y1={-4} x2={12} y2={-4} stroke={stroke} strokeWidth={2.2} />
          <line x1={-12} y1={3} x2={12} y2={3} stroke={stroke} strokeWidth={2.2} />
          <path d="M -8 9 Q -4 5 0 9 Q 4 5 8 9" fill="none" stroke={stroke} strokeWidth={1.3} />
        </g>
      );
    }

    if (['mdb', 'edp', 'db', 'i_ups', 'o_ups'].includes(n.type)) {
      const busColor = n.type === 'edp' ? th.edpBus : th.bus;
      const mainCbs = n.props.mainCbs ?? (n.props.mainCb ? [n.props.mainCb] : []);
      const branches = n.props.branches ?? [];
      const isLoadCenter = n.props.busLayout === 'loadcenter';
      const busY = mainCbs.length > 0 ? 38 : 14;
      const meterText = n.type === 'i_ups' ? 'DPM' : n.type === 'o_ups' ? 'kWh' : 'DM';
      const resolveBreakerColor = (item: { workStatus?: string; color?: string }) =>
        item.color ??
        (item.workStatus === 'existing'
          ? '#64748b'
          : item.workStatus === 'new'
          ? '#dc2626'
          : item.workStatus === 'modify'
          ? '#d97706'
          : stroke);

      if (isLoadCenter) {
        const rows = Math.max(1, Math.ceil(branches.length / 2));
        const busTopY = mainCbs.length > 0 ? 42 : 16;
        const busBottomY = Math.min(n.height - 34, busTopY + rows * 28 + 10);
        return (
          <g>
            {/* Cabinet dashed border inside */}
            <rect
              x={4}
              y={4}
              width={n.width - 8}
              height={n.height - 8}
              fill="none"
              stroke={th.textSub}
              strokeWidth={0.8}
              strokeDasharray="4 2"
            />
            {/* Main Circuit Breakers at Top */}
            {mainCbs.map((m, idx) => {
              const mSpacing = (n.width - 24) / Math.max(1, mainCbs.length);
              const mx = 12 + mSpacing * idx + mSpacing / 2;
              const mColor = resolveBreakerColor(m);
              const mBoxFill =
                m.workStatus === 'new'
                  ? '#fef2f2'
                  : m.workStatus === 'existing'
                  ? '#f1f5f9'
                  : th.boxBg;
              return (
                <g key={m.id} transform={`translate(${mx}, 20)`}>
                  <line
                    x1={0}
                    y1={-16}
                    x2={0}
                    y2={22}
                    stroke={mColor}
                    strokeWidth={m.workStatus === 'new' ? 1.8 : 1.5}
                    strokeDasharray={m.workStatus === 'existing' ? '3 2' : undefined}
                  />
                  {/* Arc Circuit Breaker Symbol */}
                  <rect x={-3} y={-7} width={6} height={14} fill={mBoxFill} />
                  <path d="M 1 -5.5 A 6 6 0 0 1 1 5.5" fill="none" stroke={mColor} strokeWidth={1.4} />
                  <circle cx={0} cy={-6.5} r={1.8} fill={mBoxFill} stroke={mColor} strokeWidth={1.1} />
                  <circle cx={0} cy={6.5} r={1.8} fill={mBoxFill} stroke={mColor} strokeWidth={1.1} />
                  <text x={9} y={-1.5} fill={m.color || m.workStatus ? mColor : th.textMain} fontSize={5.8 * nFs * (m.fontScale ?? 1)} fontWeight="bold" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'main_cb', nodeId: n.id, itemId: m.id, title: `Main CB (${m.poles}P,${m.ratingA} AT)` }); }}>
                    {m.poles}P,{m.ratingA} AT
                  </text>
                  <text x={9} y={6} fill={m.color || m.workStatus ? mColor : th.textSub} fontSize={5.4 * nFs * (m.fontScale ?? 1)} fontWeight="600" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'main_cb', nodeId: n.id, itemId: m.id, title: `Main CB (${m.poles}P,${m.ratingA} AT)` }); }}>
                    IC&gt; {m.icuKa} KA
                  </text>
                </g>
              );
            })}

            {/* Vertical Center Busbar (Load Center Style) */}
            <line
              x1={cx}
              y1={busTopY}
              x2={cx}
              y2={busBottomY}
              stroke={busColor}
              strokeWidth={4}
            />

            {/* Digital Meter & IG indicator at top corners */}
            <rect x={n.width - 32} y={10} width={22} height={11} fill={th.boxBg} stroke={stroke} strokeWidth={0.9} />
            <text x={n.width - 21} y={18} textAnchor="middle" fill={stroke} fontSize={6} fontWeight="bold">
              {meterText}
            </text>
            {n.props.isolatedGround && (
              <text x={12} y={18} fill={th.accent} fontSize={6.5} fontWeight="bold">
                IG ≤1Ω
              </text>
            )}

            {/* Left & Right Branch Circuit Breakers */}
            {branches.map((br, idx) => {
              const isLeft = idx % 2 === 0;
              const row = Math.floor(idx / 2);
              const ry = busTopY + 18 + row * 28;
              const dir = isLeft ? -1 : 1;
              const armLen = Math.min(48, (n.width / 2) - 62);
              const cbOffset = dir * Math.max(24, armLen * 0.55);
              const endOffset = dir * Math.max(46, armLen);
              const brColor = resolveBreakerColor(br);
              const brBoxFill =
                br.workStatus === 'new'
                  ? '#fef2f2'
                  : br.workStatus === 'existing'
                  ? '#f1f5f9'
                  : th.boxBg;
              const hasCustom = Boolean(br.color || br.workStatus);

              return (
                <g key={br.id} transform={`translate(${cx}, ${ry})`}>
                  <line
                    x1={0}
                    y1={0}
                    x2={endOffset}
                    y2={0}
                    stroke={brColor}
                    strokeWidth={br.workStatus === 'new' ? 1.7 : 1.3}
                    strokeDasharray={br.workStatus === 'existing' ? '3 2' : undefined}
                  />
                  {br.status === 'SPACE' ? (
                    <circle cx={cbOffset} cy={0} r={3.5} fill={brBoxFill} stroke={brColor} strokeWidth={1} />
                  ) : (
                    <g transform={`translate(${cbOffset}, 0)`}>
                      <rect x={-6} y={-3} width={12} height={6} fill={brBoxFill} />
                      <path d="M -4.5 -1 A 5 5 0 0 1 4.5 -1" fill="none" stroke={brColor} strokeWidth={1.2} />
                      <circle cx={-5.5} cy={0} r={1.5} fill={brBoxFill} stroke={brColor} strokeWidth={1} />
                      <circle cx={5.5} cy={0} r={1.5} fill={brBoxFill} stroke={brColor} strokeWidth={1} />
                      <text x={0} y={-8} textAnchor="middle" fill={hasCustom ? brColor : th.textMain} fontSize={5.6 * nFs * (br.fontScale ?? 1)} fontWeight="bold" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'branch_cb', nodeId: n.id, itemId: br.id, title: `#${br.circuitNo} ${br.targetLabel || `${br.ratingA}AT`}` }); }}>
                        {br.circuitNo}. {br.poles}P,{br.ratingA}AT
                      </text>
                    </g>
                  )}
                  {/* Outer label (placed above outgoing wire line so horizontal circuit wires never cross text) */}
                  <text
                    x={endOffset + dir * 7}
                    y={-5}
                    textAnchor={isLeft ? 'end' : 'start'}
                    fill={hasCustom ? brColor : th.textSub}
                    fontSize={6.5 * nFs * (br.fontScale ?? 1)}
                    className="cursor-pointer"
                    onClick={(e) => {
                      e.stopPropagation();
                      setSelectedTextItem({ kind: 'branch_cb', nodeId: n.id, itemId: br.id, title: `#${br.circuitNo} ${br.targetLabel || `${br.ratingA}AT`}` });
                    }}
                    fontWeight={br.workStatus === 'new' ? '700' : '600'}
                  >
                    {br.targetLabel.slice(0, 13)}
                  </text>
                </g>
              );
            })}
          </g>
        );
      }

      return (
        <g>
          {/* Cabinet dashed border inside */}
          <rect
            x={4}
            y={4}
            width={n.width - 8}
            height={n.height - 8}
            fill="none"
            stroke={th.textSub}
            strokeWidth={0.8}
            strokeDasharray="4 2"
          />
          {/* Multiple Internal Main Circuit Breakers */}
          {mainCbs.length > 0 &&
            mainCbs.map((m, idx) => {
              const mSpacing = (n.width - 24) / Math.max(1, mainCbs.length);
              const mx = 12 + mSpacing * idx + mSpacing / 2;
              const mColor = resolveBreakerColor(m);
              const mBoxFill =
                m.workStatus === 'new'
                  ? '#fef2f2'
                  : m.workStatus === 'existing'
                  ? '#f1f5f9'
                  : th.boxBg;
              const hasCustom = Boolean(m.color || m.workStatus);
              return (
                <g key={m.id} transform={`translate(${mx}, 19)`}>
                  <line
                    x1={0}
                    y1={-15}
                    x2={0}
                    y2={19}
                    stroke={mColor}
                    strokeWidth={m.workStatus === 'new' ? 1.6 : 1.3}
                    strokeDasharray={m.workStatus === 'existing' ? '3 2' : undefined}
                  />
                  {/* Arc Circuit Breaker Symbol */}
                  <rect x={-3} y={-7} width={6} height={14} fill={mBoxFill} />
                  <path d="M 1 -5.5 A 6 6 0 0 1 1 5.5" fill="none" stroke={mColor} strokeWidth={1.4} />
                  <circle cx={0} cy={-6.5} r={1.8} fill={mBoxFill} stroke={mColor} strokeWidth={1.1} />
                  <circle cx={0} cy={6.5} r={1.8} fill={mBoxFill} stroke={mColor} strokeWidth={1.1} />
                  <text x={9} y={-1.5} fill={hasCustom ? mColor : th.textMain} fontSize={5.8 * nFs * (m.fontScale ?? 1)} fontWeight="bold" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'main_cb', nodeId: n.id, itemId: m.id, title: `Main CB (${m.poles}P,${m.ratingA} AT)` }); }}>
                    {m.poles}P,{m.ratingA} AT
                  </text>
                  <text x={9} y={6} fill={hasCustom ? mColor : th.textSub} fontSize={5.4 * nFs * (m.fontScale ?? 1)} fontWeight="600" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'main_cb', nodeId: n.id, itemId: m.id, title: `Main CB (${m.poles}P,${m.ratingA} AT)` }); }}>
                    IC&gt; {m.icuKa} KA
                  </text>
                </g>
              );
            })}

          {/* Heavy Busbar */}
          <line
            x1={10}
            y1={busY}
            x2={n.width - 10}
            y2={busY}
            stroke={busColor}
            strokeWidth={4}
          />
          {/* Digital Meter indicator */}
          <rect x={n.width - 32} y={busY + 5} width={22} height={11} fill={th.boxBg} stroke={stroke} strokeWidth={0.9} />
          <text x={n.width - 21} y={busY + 13} textAnchor="middle" fill={stroke} fontSize={6} fontWeight="bold">
            {meterText}
          </text>
          {(n.type === 'i_ups' || n.type === 'o_ups') &&
            [0, 1, 2].map((i) => (
              <g key={i} transform={`translate(${16 + i * 10}, ${busY + 10})`}>
                <circle cx={0} cy={0} r={3} fill={th.boxBg} stroke={stroke} strokeWidth={0.8} />
                <line x1={-2} y1={-2} x2={2} y2={2} stroke={stroke} strokeWidth={0.7} />
                <line x1={2} y1={-2} x2={-2} y2={2} stroke={stroke} strokeWidth={0.7} />
              </g>
            ))}
          {n.props.isolatedGround && n.type !== 'i_ups' && n.type !== 'o_ups' && (
            <text x={14} y={busY + 13} fill={th.accent} fontSize={6.5} fontWeight="bold">
              IG ≤1Ω
            </text>
          )}

          {/* Internal Branch Circuit Breakers */}
          {branches.length > 0 && (
            <g transform={`translate(0, ${busY})`}>
              {branches.map((br, idx) => {
                const spacing = (n.width - 28) / Math.max(1, branches.length);
                const bx = 14 + spacing * idx + spacing / 2;
                const brColor = resolveBreakerColor(br);
                const brBoxFill =
                  br.workStatus === 'new'
                    ? '#fef2f2'
                    : br.workStatus === 'existing'
                    ? '#f1f5f9'
                    : th.boxBg;
                const hasCustom = Boolean(br.color || br.workStatus);
                return (
                  <g key={br.id} transform={`translate(${bx}, 0)`}>
                    <text x={0} y={-5} textAnchor="middle" fill={hasCustom ? brColor : th.textSub} fontSize={6.5 * nFs * (br.fontScale ?? 1)} className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'branch_cb', nodeId: n.id, itemId: br.id, title: `#${br.circuitNo} ${br.targetLabel || `${br.ratingA}AT`}` }); }}>
                      {br.circuitNo}
                    </text>
                    <line
                      x1={0}
                      y1={0}
                      x2={0}
                      y2={36}
                      stroke={brColor}
                      strokeWidth={br.workStatus === 'new' ? 1.4 : 1}
                      strokeDasharray={br.workStatus === 'existing' ? '3 2' : undefined}
                    />
                    {br.status === 'SPACE' ? (
                      <circle cx={0} cy={16} r={3} fill={brBoxFill} stroke={brColor} strokeWidth={1} />
                    ) : (
                      <g transform="translate(0, 16)">
                        <rect x={-2.5} y={-6} width={5} height={12} fill={brBoxFill} />
                        <path d="M 0.8 -4.8 A 5.2 5.2 0 0 1 0.8 4.8" fill="none" stroke={brColor} strokeWidth={1.2} />
                        <circle cx={0} cy={-5.5} r={1.5} fill={brBoxFill} stroke={brColor} strokeWidth={1} />
                        <circle cx={0} cy={5.5} r={1.5} fill={brBoxFill} stroke={brColor} strokeWidth={1} />
                        <text x={7.5} y={-1} fill={hasCustom ? brColor : th.textMain} fontSize={5.2 * nFs * (br.fontScale ?? 1)} fontWeight="bold" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'branch_cb', nodeId: n.id, itemId: br.id, title: `#${br.circuitNo} ${br.targetLabel || `${br.ratingA}AT`}` }); }}>
                          {br.poles}P,{br.ratingA} AT
                        </text>
                        <text x={7.5} y={5} fill={hasCustom ? brColor : th.textSub} fontSize={4.8 * nFs * (br.fontScale ?? 1)} fontWeight="600" className="cursor-pointer" onClick={(e) => { e.stopPropagation(); setSelectedTextItem({ kind: 'branch_cb', nodeId: n.id, itemId: br.id, title: `#${br.circuitNo} ${br.targetLabel || `${br.ratingA}AT`}` }); }}>
                          IC&gt; {br.icuKa} KA
                        </text>
                      </g>
                    )}
                    {/* Feeder arrow triangle */}
                    <polygon points="0,42 -3.5,36 3.5,36" fill="none" stroke={brColor} strokeWidth={0.9} />
                    <text
                      x={0}
                      y={51}
                      textAnchor="middle"
                      fill={hasCustom ? brColor : th.textSub}
                      fontSize={5.5 * nFs * (br.fontScale ?? 1)}
                      className="cursor-pointer"
                      onClick={(e) => {
                        e.stopPropagation();
                        setSelectedTextItem({ kind: 'branch_cb', nodeId: n.id, itemId: br.id, title: `#${br.circuitNo} ${br.targetLabel || `${br.ratingA}AT`}` });
                      }}
                      fontWeight={br.workStatus === 'new' ? 'bold' : undefined}
                    >
                      {br.targetLabel.slice(0, 10)}
                    </text>
                  </g>
                );
              })}
            </g>
          )}
        </g>
      );
    }

    if (n.type === 'load') {
      const kind = n.props.loadKind ?? 'general';
      if (kind === 'rectifier') {
        return (
          <g transform={`translate(${cx}, 17)`}>
            <rect x={-16} y={-11} width={32} height={22} fill={th.boxBg} stroke={stroke} strokeWidth={1.4} />
            <line x1={-16} y1={-11} x2={16} y2={11} stroke={stroke} strokeWidth={1.1} />
            <line x1={16} y1={-11} x2={-16} y2={11} stroke={stroke} strokeWidth={1.1} />
            <text x={0} y={3.5} textAnchor="middle" fill={stroke} fontSize={7} fontWeight="bold">
              RECT
            </text>
          </g>
        );
      }
      if (kind === 'ac' || kind === 'pac_hvac') {
        return (
          <g transform={`translate(${cx}, 17)`}>
            <rect x={-16} y={-11} width={32} height={22} fill={th.boxBg} stroke={stroke} strokeWidth={1.4} />
            <text x={0} y={3.5} textAnchor="middle" fill={stroke} fontSize={8} fontWeight="bold">
              {kind === 'ac' ? 'AIR' : 'PAC'}
            </text>
          </g>
        );
      }
      const badge =
        kind === 'motor_pump'
          ? 'M'
          : kind === 'ev_charger'
          ? 'EV'
          : kind === 'water_heater'
          ? 'WH'
          : kind === 'ups_load'
          ? 'PDU'
          : 'L';
      return (
        <g transform={`translate(${cx}, 17)`}>
          <circle cx={0} cy={0} r={11} fill={th.boxBg} stroke={stroke} strokeWidth={1.4} />
          <text x={0} y={3.5} textAnchor="middle" fill={stroke} fontSize={8} fontWeight="bold">
            {badge}
          </text>
        </g>
      );
    }
    return null;
  };

  return (
    <div
      className="relative w-full h-full overflow-hidden select-none"
      style={{ backgroundColor: th.bg }}
    >
      {/* Canvas Floating Controls */}
      <div className="no-print print:hidden absolute top-3 right-3 z-20 flex items-center gap-1.5 bg-slate-900/95 border border-slate-700/80 rounded-lg px-2 py-1.5 shadow-lg backdrop-blur">
        <button
          onClick={() => setIsSelectBoxMode((v) => !v)}
          className={`flex items-center gap-1 px-2 py-1 text-xs font-medium rounded ${
            isSelectBoxMode
              ? 'bg-sky-600 text-white'
              : 'text-slate-300 hover:bg-slate-800'
          }`}
          title="โหมดลากกรอบเลือกหลายอุปกรณ์ (หรือกด Shift + ลากบนพื้นที่ว่าง)"
        >
          <BoxSelect className="w-3.5 h-3.5" />
          เลือกกรอบ
        </button>
        <div className="w-px h-4 bg-slate-700 mx-0.5" />
        <button
          onClick={() => setCadWhite((v) => !v)}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-amber-300 hover:bg-slate-800 rounded"
          title="สลับโหมดสีแบบ CAD ขาว (AIS) / Dark Studio"
        >
          {cadWhite ? <Moon className="w-3.5 h-3.5" /> : <Sun className="w-3.5 h-3.5" />}
          {cadWhite ? 'Dark' : 'CAD ขาว'}
        </button>
        <div className="w-px h-4 bg-slate-700 mx-0.5" />
        <button
          onClick={() => setZoom((z) => Math.max(0.35, Number((z - 0.1).toFixed(2))))}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
          title="Zoom Out"
        >
          <ZoomOut className="w-4 h-4" />
        </button>
        <span className="text-xs font-mono text-slate-300 w-11 text-center">
          {Math.round(zoom * 100)}%
        </span>
        <button
          onClick={() => setZoom((z) => Math.min(1.8, Number((z + 0.1).toFixed(2))))}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
          title="Zoom In"
        >
          <ZoomIn className="w-4 h-4" />
        </button>
        <button
          onClick={() => {
            setZoom(0.76);
            setPan({ x: 16, y: 12 });
          }}
          className="p-1.5 text-slate-300 hover:text-white hover:bg-slate-800 rounded"
          title="Fit View"
        >
          <Maximize2 className="w-4 h-4" />
        </button>
        <div className="w-px h-4 bg-slate-700 mx-0.5" />
        <button
          onClick={handleExportSvg}
          className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-sky-300 hover:bg-sky-950/60 rounded"
          title="Export SLD as SVG"
        >
          <Download className="w-3.5 h-3.5" />
          SVG
        </button>
        <div className="relative">
          <button
            onClick={() => setPrintMenuOpen((v) => !v)}
            className="flex items-center gap-1 px-2 py-1 text-xs font-medium text-emerald-300 hover:bg-emerald-950/60 rounded"
            title="พิมพ์แบบ / บันทึก PDF (เลือกทั้งกรอบ หรือ เฉพาะในกรอบไม่รวม Title)"
          >
            <Printer className="w-3.5 h-3.5" />
            Print PDF
            <ChevronDown className="w-3 h-3" />
          </button>
          {printMenuOpen && (
            <div className="absolute right-0 mt-1.5 w-60 bg-slate-900 border border-slate-700 rounded-lg shadow-2xl py-1 z-30">
              <button
                onClick={() => {
                  setPrintMenuOpen(false);
                  setPrintScope('with_title');
                }}
                className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex flex-col gap-0.5"
              >
                <span className="font-semibold text-emerald-300">
                  พิมพ์ทั้งกรอบแบบ (รวม Title Box)
                </span>
                <span className="text-[10px] text-slate-400">
                  พอดีหน้ากระดาษพร้อมกรอบและ Title Box
                </span>
              </button>
              <button
                onClick={() => {
                  setPrintMenuOpen(false);
                  setPrintScope('diagram_only');
                }}
                className="w-full text-left px-3 py-2 text-xs text-slate-200 hover:bg-slate-800 flex flex-col gap-0.5 border-t border-slate-800"
              >
                <span className="font-semibold text-sky-300">
                  พิมพ์เฉพาะในกรอบ (ไม่รวม Title Box)
                </span>
                <span className="text-[10px] text-slate-400">
                  ตัดกรอบ Title Box และ Symbols/Note ด้านล่างออก
                </span>
              </button>
            </div>
          )}
        </div>
      </div>

      {selectedTextItem && (() => {
        const getScale = () => {
          if (selectedTextItem.edgeId) {
            const ed = edges.find((e) => e.id === selectedTextItem.edgeId);
            if (!ed) return 1;
            return selectedTextItem.kind === 'edge_cb' ? (ed.cbFontScale ?? ed.fontScale ?? 1) : (ed.fontScale ?? 1);
          }
          const nd = nodes.find((n) => n.id === selectedTextItem.nodeId);
          if (!nd) return 1;
          if (selectedTextItem.kind === 'node_label') return nd.labelFontScale ?? nd.fontScale ?? 1;
          if (selectedTextItem.kind === 'node_sublabel') return nd.sublabelFontScale ?? nd.fontScale ?? 1;
          if (selectedTextItem.kind === 'main_cb') {
            const mains = nd.props.mainCbs ?? (nd.props.mainCb ? [nd.props.mainCb] : []);
            return mains.find((m) => m.id === selectedTextItem.itemId)?.fontScale ?? 1;
          }
          if (selectedTextItem.kind === 'branch_cb') {
            return (nd.props.branches ?? []).find((b) => b.id === selectedTextItem.itemId)?.fontScale ?? 1;
          }
          return 1;
        };
        const applyScale = (next: number | undefined) => {
          if (selectedTextItem.edgeId) {
            if (selectedTextItem.kind === 'edge_cb') {
              onUpdateEdgeRoute(selectedTextItem.edgeId, { cbFontScale: next });
            } else {
              onUpdateEdgeRoute(selectedTextItem.edgeId, { fontScale: next });
            }
            return;
          }
          const nd = nodes.find((n) => n.id === selectedTextItem.nodeId);
          if (!nd || !onUpdateNode) return;
          if (selectedTextItem.kind === 'node_label') {
            onUpdateNode(nd.id, { labelFontScale: next });
          } else if (selectedTextItem.kind === 'node_sublabel') {
            onUpdateNode(nd.id, { sublabelFontScale: next });
          } else if (selectedTextItem.kind === 'main_cb') {
            const mains = nd.props.mainCbs ?? (nd.props.mainCb ? [nd.props.mainCb] : []);
            const nextMains = mains.map((m) =>
              m.id === selectedTextItem.itemId ? { ...m, fontScale: next } : m
            );
            onUpdateNode(nd.id, { props: { ...nd.props, mainCb: undefined, mainCbs: nextMains } });
          } else if (selectedTextItem.kind === 'branch_cb') {
            const nextBranches = (nd.props.branches ?? []).map((b) =>
              b.id === selectedTextItem.itemId ? { ...b, fontScale: next } : b
            );
            onUpdateNode(nd.id, { props: { ...nd.props, branches: nextBranches } });
          }
        };
        const cur = getScale();
        return (
          <div className="no-print print:hidden absolute top-3 left-1/2 -translate-x-1/2 z-30 flex items-center gap-2 bg-slate-900/95 border border-sky-500/60 text-white text-xs px-3 py-1.5 rounded-lg shadow-xl backdrop-blur">
            <span className="text-sky-300 font-semibold max-w-[180px] truncate">
              ตัวอักษร: {selectedTextItem.title}
            </span>
            <button
              onClick={() => applyScale(Math.max(0.4, Number((cur - 0.1).toFixed(2))))}
              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded font-bold"
              title="ลดขนาดตัวอักษร"
            >
              A-
            </button>
            <span className="font-mono text-[11px] w-10 text-center text-amber-300">
              {Math.round(cur * 100)}%
            </span>
            <button
              onClick={() => applyScale(Math.min(2.5, Number((cur + 0.1).toFixed(2))))}
              className="px-2 py-0.5 bg-slate-800 hover:bg-slate-700 border border-slate-600 rounded font-bold"
              title="เพิ่มขนาดตัวอักษร"
            >
              A+
            </button>
            {cur !== 1 && (
              <button
                onClick={() => applyScale(undefined)}
                className="text-[11px] text-slate-300 hover:text-amber-300 px-1"
              >
                รีเซ็ต
              </button>
            )}
            <button
              onClick={() => setSelectedTextItem(null)}
              className="text-slate-400 hover:text-white ml-1 px-1"
              title="ปิด"
            >
              ✕
            </button>
          </div>
        );
      })()}

      {isConnectMode && (
        <div className="no-print print:hidden absolute top-3 left-3 z-20 bg-amber-600 text-white text-xs px-3 py-1.5 rounded-lg shadow">
          {connectSourceId
            ? `โหมดเดินสาย: คลิกที่อุปกรณ์ปลายทางเพื่อเชื่อมจาก "${nodeMap.get(connectSourceId)?.label}"`
            : 'โหมดเดินสาย: คลิกที่อุปกรณ์ต้นทาง (เช่น TR, MDP, EDP, DB)'}
        </div>
      )}

      {isPolylineMode && (
        <div className="no-print print:hidden absolute top-3 left-3 z-20 flex flex-wrap items-center gap-2 bg-sky-700/95 border border-sky-400/60 text-white text-xs px-3 py-1.5 rounded-lg shadow-lg">
          <span>
            {polyFreehand
              ? 'โหมดลากสายฟรีสไตล์: กดคลิกซ้ายค้างแล้วลากวาดเส้นสายไฟได้เลย'
              : polyDraft
              ? polyDraft.sourceNodeId
                ? `Polyline (${polyDraft.points.length} จุด): คลิกจุดหักมุมต่อเนื่อง → คลิกอุปกรณ์ปลายทางเพื่อเชื่อม (Enter/ดับเบิลคลิก = เส้นอิสระ)`
                : `Polyline (${polyDraft.points.length} จุด): คลิกจุดต่อไปต่อเนื่อง · Enter / ดับเบิลคลิก เพื่อจบ`
              : 'โหมด Polyline (AutoCAD): คลิกอุปกรณ์ต้นทาง หรือคลิกพื้นที่ว่างเพื่อเริ่มวาดเส้น'}
          </span>
          <button
            onClick={() => {
              setPolyFreehand(false);
              setPolyOrtho(true);
            }}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
              !polyFreehand && polyOrtho ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
            title="ล็อกมุมฉาก 90° (กด Shift ค้างเพื่อลากอิสระชั่วคราว)"
          >
            Ortho 90°
          </button>
          <button
            onClick={() => {
              setPolyFreehand(false);
              setPolyOrtho(false);
            }}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
              !polyFreehand && !polyOrtho ? 'bg-amber-400 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
            title="วาดเส้นตรงมุมอิสระ"
          >
            มุมอิสระ
          </button>
          <button
            onClick={() => {
              setPolyDraft(null);
              setPolyFreehand(true);
            }}
            className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
              polyFreehand ? 'bg-emerald-400 text-slate-950' : 'bg-slate-800 text-slate-200'
            }`}
            title="กดค้างแล้วลากวาดเส้นสายไฟแบบฟรีสไตล์"
          >
            ลากฟรีสไตล์
          </button>
          {polyDraft && (
            <>
              <button
                onClick={finishFreePolyline}
                className="px-2 py-0.5 rounded bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-semibold text-[11px]"
              >
                จบเส้น (Enter)
              </button>
              <button
                onClick={() => setPolyDraft(null)}
                className="px-2 py-0.5 rounded bg-slate-900/70 hover:bg-slate-900 text-slate-200 text-[11px]"
              >
                ยกเลิก (Esc)
              </button>
            </>
          )}
        </div>
      )}

      {selectedPolylineId && onUpdateMeta && !isPolylineMode && (
        <div className="no-print print:hidden absolute bottom-3 left-3 z-20 flex items-center gap-1.5 bg-slate-900/95 border border-sky-500/60 rounded-lg px-2.5 py-1.5 shadow-xl text-xs text-slate-200">
          <span className="font-semibold text-sky-300">เส้น Polyline</span>
          <div className="w-px h-4 bg-slate-700" />
          {[
            { label: 'ดำ', color: '#0f172a' },
            { label: 'New (แดง)', color: '#dc2626' },
            { label: 'Existing (เทา)', color: '#64748b' },
          ].map((c) => (
            <button
              key={c.color}
              onClick={() =>
                onUpdateMeta({
                  polylines: (meta.polylines ?? []).map((p) =>
                    p.id === selectedPolylineId ? { ...p, color: c.color } : p
                  ),
                })
              }
              className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px]"
            >
              {c.label}
            </button>
          ))}
          <button
            onClick={() =>
              onUpdateMeta({
                polylines: (meta.polylines ?? []).map((p) =>
                  p.id === selectedPolylineId
                    ? { ...p, style: p.style === 'dashed' ? 'solid' : 'dashed' }
                    : p
                ),
              })
            }
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px]"
          >
            ทึบ/ประ
          </button>
          {(() => {
            const selPl = (meta.polylines ?? []).find((p) => p.id === selectedPolylineId);
            if (!selPl) return null;
            return (
              <>
                <button
                  onClick={() =>
                    onUpdateMeta({
                      polylines: (meta.polylines ?? []).map((p) =>
                        p.id === selectedPolylineId ? { ...p, showCb: !p.showCb } : p
                      ),
                    })
                  }
                  className={`px-2 py-0.5 rounded text-[11px] ${
                    selPl.showCb ? 'bg-amber-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  {selPl.showCb ? 'ซ่อน CB' : '+ CB'}
                </button>
                <button
                  onClick={() =>
                    onUpdateMeta({
                      polylines: (meta.polylines ?? []).map((p) =>
                        p.id === selectedPolylineId
                          ? { ...p, showCableLabel: p.showCableLabel === false }
                          : p
                      ),
                    })
                  }
                  className={`px-2 py-0.5 rounded text-[11px] ${
                    selPl.showCableLabel !== false ? 'bg-sky-600 text-white' : 'bg-slate-800 hover:bg-slate-700 text-slate-200'
                  }`}
                >
                  ป้ายสายไฟ
                </button>
                <button
                  onClick={() =>
                    onUpdateMeta({
                      polylines: (meta.polylines ?? []).map((p) =>
                        p.id === selectedPolylineId
                          ? { ...p, fontScale: Math.max(0.5, Number(((p.fontScale ?? 1) - 0.1).toFixed(2))) }
                          : p
                      ),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold"
                >
                  A-
                </button>
                <button
                  onClick={() =>
                    onUpdateMeta({
                      polylines: (meta.polylines ?? []).map((p) =>
                        p.id === selectedPolylineId
                          ? { ...p, fontScale: Math.min(2.2, Number(((p.fontScale ?? 1) + 0.1).toFixed(2))) }
                          : p
                      ),
                    })
                  }
                  className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] font-bold"
                >
                  A+
                </button>
              </>
            );
          })()}
          <button
            onClick={() => {
              onUpdateMeta({
                polylines: (meta.polylines ?? []).filter((p) => p.id !== selectedPolylineId),
              });
              setSelectedPolylineId(null);
            }}
            className="px-2 py-0.5 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300 text-[11px]"
          >
            ลบเส้น
          </button>
        </div>
      )}

      {selectedNodeIds.length > 0 && !selectedTitleBlock && (
        <div className="no-print print:hidden absolute bottom-3 left-3 z-20 flex flex-wrap items-center gap-1.5 bg-slate-900/95 border border-sky-500/60 rounded-lg px-2.5 py-1.5 shadow-xl backdrop-blur text-xs text-slate-200">
          <span className="font-semibold text-sky-300 px-1">
            เลือก {selectedNodeIds.length} รายการ
          </span>
          <div className="w-px h-4 bg-slate-700" />
          {onCopySelected && (
            <button
              onClick={onCopySelected}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="คัดลอกที่เลือก (Ctrl+C)"
            >
              <Copy className="w-3.5 h-3.5" />
              คัดลอก
            </button>
          )}
          {onPasteClipboard && (
            <button
              onClick={onPasteClipboard}
              className="flex items-center gap-1 px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-200"
              title="วาง (Ctrl+V)"
            >
              <ClipboardPaste className="w-3.5 h-3.5" />
              วาง
            </button>
          )}
          {onDuplicateSelected && (
            <button
              onClick={onDuplicateSelected}
              className="flex items-center gap-1 px-2 py-1 rounded bg-sky-600 hover:bg-sky-500 text-white font-medium"
              title="ทำสำเนาทันที (Ctrl+D)"
            >
              <CopyPlus className="w-3.5 h-3.5" />
              ทำสำเนา
            </button>
          )}
          {onDeleteSelected && (
            <button
              onClick={onDeleteSelected}
              className="flex items-center gap-1 px-2 py-1 rounded bg-rose-950/70 hover:bg-rose-900 text-rose-300"
              title="ลบที่เลือก (Delete)"
            >
              <Trash2 className="w-3.5 h-3.5" />
              ลบ
            </button>
          )}
          {onUpdateNodesStyle && (
            <>
              <div className="w-px h-4 bg-slate-700" />
              <button
                onClick={() =>
                  onUpdateNodesStyle(selectedNodeIds, {
                    status: 'existing',
                    borderColor: '#64748b',
                    fillColor: '#f8fafc',
                    borderStyle: 'dashed',
                  })
                }
                className="px-2 py-1 rounded bg-slate-700 hover:bg-slate-600 text-slate-200 text-[11px]"
                title="กำหนดที่เลือกเป็นของเดิม (Existing)"
              >
                Existing
              </button>
              <button
                onClick={() =>
                  onUpdateNodesStyle(selectedNodeIds, {
                    status: 'new',
                    borderColor: '#dc2626',
                    fillColor: '#fef2f2',
                    borderStyle: 'solid',
                  })
                }
                className="px-2 py-1 rounded bg-rose-600 hover:bg-rose-500 text-white text-[11px] font-medium"
                title="กำหนดที่เลือกเป็นของใหม่ (New)"
              >
                New
              </button>
              <button
                onClick={() =>
                  onUpdateNodesStyle(selectedNodeIds, {
                    status: undefined,
                    borderColor: undefined,
                    fillColor: undefined,
                    borderStyle: undefined,
                  })
                }
                className="px-2 py-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-400 text-[11px]"
                title="รีเซ็ตสีที่เลือก"
              >
                รีเซ็ตสี
              </button>
            </>
          )}
          <span className="text-[10px] text-slate-400 pl-1 hidden sm:inline">
            ลากเพื่อย้ายพร้อมกัน · Shift+คลิก/ลากกรอบ เลือกเพิ่ม
          </span>
        </div>
      )}

      {selectedTitleBlock && onUpdateMeta && (
        <div className="no-print print:hidden absolute bottom-3 right-3 z-20 flex flex-wrap items-center gap-2 bg-slate-900/95 border border-sky-500/60 rounded-lg px-3 py-2 shadow-xl backdrop-blur text-xs text-slate-200">
          <span className="font-semibold text-sky-300">Title Box:</span>
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-400">กว้าง</span>
            <button
              onClick={() => onUpdateMeta({ titleWidth: Math.max(130, titleW - 20) })}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="ลดความกว้าง Title Box"
            >
              -
            </button>
            <span className="font-mono text-[11px] w-10 text-center">{titleW}</span>
            <button
              onClick={() => onUpdateMeta({ titleWidth: Math.min(440, titleW + 20) })}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="เพิ่มความกว้าง Title Box"
            >
              +
            </button>
          </div>
          <div className="w-px h-4 bg-slate-700" />
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-400">กรอบ W</span>
            <button
              onClick={() => onUpdateMeta({ frameWidth: Math.max(820, frameW - 100) })}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="ลดความกว้างกรอบแบบ"
            >
              -
            </button>
            <span className="font-mono text-[11px] w-10 text-center">{frameW}</span>
            <button
              onClick={() => onUpdateMeta({ frameWidth: frameW + 100 })}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="เพิ่มความกว้างกรอบแบบ"
            >
              +
            </button>
          </div>
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-400">H</span>
            <button
              onClick={() => onUpdateMeta({ frameHeight: Math.max(620, frameH - 80) })}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="ลดความสูงกรอบแบบ"
            >
              -
            </button>
            <span className="font-mono text-[11px] w-10 text-center">{frameH}</span>
            <button
              onClick={() => onUpdateMeta({ frameHeight: frameH + 80 })}
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="เพิ่มความสูงกรอบแบบ"
            >
              +
            </button>
          </div>
          <div className="w-px h-4 bg-slate-700" />
          <div className="flex items-center gap-1">
            <span className="text-[11px] text-slate-400">ตัวอักษร</span>
            <button
              onClick={() =>
                onUpdateMeta({
                  titleFontScale: Math.max(0.7, Number((titleFontScale - 0.1).toFixed(1))),
                })
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="ลดขนาดตัวอักษร Title Box"
            >
              -
            </button>
            <span className="font-mono text-[11px] w-9 text-center">
              {titleFontScale.toFixed(1)}x
            </span>
            <button
              onClick={() =>
                onUpdateMeta({
                  titleFontScale: Math.min(1.6, Number((titleFontScale + 0.1).toFixed(1))),
                })
              }
              className="px-1.5 py-0.5 rounded bg-slate-800 hover:bg-slate-700 font-bold"
              title="เพิ่มขนาดตัวอักษร Title Box"
            >
              +
            </button>
          </div>
          <button
            onClick={() =>
              onUpdateMeta({
                frameWidth: 1420,
                frameHeight: 1060,
                titleWidth: 192,
                titleFontScale: 1,
              })
            }
            className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[11px] text-amber-300"
            title="รีเซ็ตขนาดมาตรฐาน A3 (1420×1060)"
          >
            รีเซ็ต
          </button>
        </div>
      )}

      <svg
        ref={svgRef}
        className={`w-full h-full ${isPolylineMode ? 'cursor-crosshair' : 'cursor-grab active:cursor-grabbing'}`}
        viewBox={
          printScope === 'diagram_only'
            ? `0 0 ${innerFrameW} ${innerFrameH}`
            : printScope === 'with_title'
            ? `0 0 ${frameW} ${frameH}`
            : undefined
        }
        preserveAspectRatio={printScope ? 'xMidYMid meet' : undefined}
        onMouseDown={handleMouseDownCanvas}
        onMouseMove={handleMouseMove}
        onMouseUp={handleMouseUp}
        onMouseLeave={handleMouseUp}
        onDoubleClick={() => {
          if (isPolylineMode && polyDraft) {
            finishFreePolyline();
          }
        }}
        onContextMenu={(e) => {
          if (isPolylineMode && polyDraft) {
            e.preventDefault();
            setPolyDraft(null);
          }
        }}
      >
        <defs>
          <pattern id="sld-grid" width="20" height="20" patternUnits="userSpaceOnUse">
            <path d="M 20 0 L 0 0 0 20" fill="none" stroke={th.grid} strokeWidth="0.6" />
          </pattern>
        </defs>

        {!printScope && (
          <rect data-bg="true" width="100%" height="100%" fill="url(#sld-grid)" />
        )}

        <g
          transform={
            printScope
              ? 'translate(0, 0) scale(1)'
              : `translate(${pan.x}, ${pan.y}) scale(${zoom})`
          }
        >
          {/* Main Outer Drawing Frame (AIS / SNB Landscape Sheet) */}
          <rect
            data-bg="true"
            x={0}
            y={0}
            width={printScope === 'diagram_only' ? innerFrameW : frameW}
            height={printScope === 'diagram_only' ? innerFrameH : frameH}
            fill="none"
            stroke={!printScope && selectedTitleBlock ? th.accent : th.border}
            strokeWidth={!printScope && selectedTitleBlock ? 2.4 : 2}
          />

          {/* Edges (Feeders & Circuits) */}
          {edges.map((edge) => {
            const from = nodeMap.get(edge.fromId);
            const to = nodeMap.get(edge.toId);
            if (!from || !to) return null;

            const {
              isTie,
              fromOffX,
              toOffX,
              x1,
              y1,
              x2,
              y2,
            } = resolveEdgeEndpoints(edge, from, to);

            const baseMidY =
              y2 >= y1 + 30 ? (y1 + y2) / 2 : Math.max(y1, y2) + 28;
            const midY = baseMidY + (edge.midOffsetY ?? 0);
            const hasWaypoints = Boolean(edge.waypoints && edge.waypoints.length > 0);
            const pathD = isTie
              ? `M ${x1} ${y1} L ${x2} ${y2}`
              : hasWaypoints
              ? `M ${x1} ${y1} ${edge.waypoints!.map((p) => `L ${p.x} ${p.y}`).join(' ')} L ${x2} ${y2}`
              : `M ${x1} ${y1} L ${x1} ${midY} L ${x2} ${midY} L ${x2} ${y2}`;

            const calc = circuitMap.get(edge.id);
            const isSelected = selectedEdgeId === edge.id;
            const isFail = calc && !calc.checks.overallOk;
            const statusColor =
              edge.status === 'existing'
                ? '#64748b'
                : edge.status === 'new'
                ? '#dc2626'
                : edge.status === 'modify'
                ? '#d97706'
                : undefined;
            const strokeColor = isSelected
              ? th.accent
              : edge.wireColor ??
                statusColor ??
                (isFail
                  ? th.fail
                  : edge.cb.normalState === 'NO'
                  ? th.tieWire
                  : th.wire);
            const edgeDash =
              edge.wireStyle === 'dashed'
                ? '6 4'
                : edge.wireStyle === 'dotted'
                ? '2 3'
                : edge.wireStyle === 'solid'
                ? undefined
                : edge.status === 'existing' || edge.cb.normalState === 'NO'
                ? '6 4'
                : undefined;

            const lastPt = hasWaypoints
              ? edge.waypoints![edge.waypoints!.length - 1]
              : { x: x2, y: midY };
            const ratio = edge.cbPosRatio ?? 0.42;
            const cbX = isTie
              ? (x1 + x2) / 2
              : hasWaypoints
              ? lastPt.x + (x2 - lastPt.x) * ratio
              : x2;
            const cbY = isTie
              ? y1
              : hasWaypoints
              ? lastPt.y + (y2 - lastPt.y) * ratio
              : y2 >= midY + 24
              ? midY + (y2 - midY) * ratio
              : midY - (midY - y2) * ratio;
            const isDrawoutAcb = edge.cb.type === 'ACB';

            return (
              <g
                key={edge.id}
                className="cursor-pointer"
                onClick={(e) => {
                  e.stopPropagation();
                  onSelectEdge(edge.id);
                  onSelectNode(null);
                }}
              >
                <path d={pathD} fill="none" stroke="transparent" strokeWidth={14} />
                <path
                  d={pathD}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth={isSelected ? 2.4 : edge.status === 'new' ? 2 : 1.5}
                  strokeDasharray={edgeDash}
                />

                {/* Draggable Polyline Vertex Handles + Midpoint Insert Handles when edge has waypoints */}
                {isSelected && !isTie && hasWaypoints && (() => {
                  const fullPts = [{ x: x1, y: y1 }, ...edge.waypoints!, { x: x2, y: y2 }];
                  return (
                    <g>
                      {fullPts.slice(0, -1).map((a, idx) => {
                        const b = fullPts[idx + 1];
                        const mx = Math.round((a.x + b.x) / 2 / 10) * 10;
                        const my = Math.round((a.y + b.y) / 2 / 10) * 10;
                        return (
                          <circle
                            key={`emid-${idx}`}
                            cx={mx}
                            cy={my}
                            r={4}
                            fill="#fff"
                            stroke={th.accent}
                            strokeWidth={1.3}
                            className="cursor-pointer"
                            onMouseDown={(e) => {
                              e.stopPropagation();
                              const next = [...edge.waypoints!];
                              next.splice(idx, 0, { x: mx, y: my });
                              onUpdateEdgeRoute(edge.id, { waypoints: next });
                              setDraggingPolyVertex({ kind: 'edge', id: edge.id, index: idx });
                            }}
                          >
                            <title>ลากเพื่อเพิ่มจุดหักมุม</title>
                          </circle>
                        );
                      })}
                      {edge.waypoints!.map((wp, idx) => (
                        <rect
                          key={idx}
                          x={wp.x - 5}
                          y={wp.y - 5}
                          width={10}
                          height={10}
                          rx={2}
                          fill={th.accent}
                          stroke="#fff"
                          strokeWidth={1.2}
                          className="cursor-move"
                          onMouseDown={(e) => {
                            e.stopPropagation();
                            setDraggingPolyVertex({ kind: 'edge', id: edge.id, index: idx });
                          }}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSelectedTextItem({ kind: 'edge_cable', edgeId: edge.id, title: `สายไฟ (${edge.fdrNo})` });
                          }}
                          onDoubleClick={(e) => {
                            e.stopPropagation();
                            const next = edge.waypoints!.filter((_, i) => i !== idx);
                            onUpdateEdgeRoute(edge.id, { waypoints: next.length ? next : undefined });
                          }}
                        />
                      ))}
                    </g>
                  );
                })()}

                {/* Draggable Wire Handles when edge is selected (standard auto-route) */}
                {isSelected && !isTie && !hasWaypoints && (
                  <g>
                    {/* Top X-anchor handle (align with Branch CB) */}
                    <circle
                      cx={x1}
                      cy={y1}
                      r={5.5}
                      fill={th.accent}
                      stroke="#fff"
                      strokeWidth={1.2}
                      className="cursor-ew-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toCanvasCoords(e.clientX, e.clientY);
                        setDraggingEdge({
                          id: edge.id,
                          mode: 'fromX',
                          startX: pt.x,
                          startY: pt.y,
                          origVal: fromOffX,
                          y1,
                          y2,
                          midY,
                          fromBoxCenter: from.x + from.width / 2,
                          toBoxCenter: to.x + to.width / 2,
                        });
                      }}
                    />

                    {/* Mid Y-bend handle */}
                    <g
                      transform={`translate(${(x1 + x2) / 2}, ${midY})`}
                      className="cursor-ns-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toCanvasCoords(e.clientX, e.clientY);
                        setDraggingEdge({
                          id: edge.id,
                          mode: 'mid',
                          startX: pt.x,
                          startY: pt.y,
                          origVal: edge.midOffsetY ?? 0,
                          y1,
                          y2,
                          midY,
                          fromBoxCenter: from.x + from.width / 2,
                          toBoxCenter: to.x + to.width / 2,
                        });
                      }}
                    >
                      <rect x={-14} y={-6} width={28} height={12} rx={6} fill={th.accent} stroke="#fff" strokeWidth={1.2} />
                      <line x1={-6} y1={-1.5} x2={6} y2={-1.5} stroke="#fff" strokeWidth={1.2} />
                      <line x1={-6} y1={1.5} x2={6} y2={1.5} stroke="#fff" strokeWidth={1.2} />
                    </g>

                    {/* Top vertical leg left-right handle */}
                    {Math.abs(midY - y1) > 24 && (
                      <g
                        transform={`translate(${x1}, ${(y1 + midY) / 2})`}
                        className="cursor-ew-resize"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          const pt = toCanvasCoords(e.clientX, e.clientY);
                          setDraggingEdge({
                            id: edge.id,
                            mode: 'fromX',
                            startX: pt.x,
                            startY: pt.y,
                            origVal: fromOffX,
                            y1,
                            y2,
                            midY,
                            fromBoxCenter: from.x + from.width / 2,
                            toBoxCenter: to.x + to.width / 2,
                          });
                        }}
                      >
                        <rect x={-6} y={-14} width={12} height={28} rx={6} fill={th.accent} stroke="#fff" strokeWidth={1.2} />
                        <line x1={-1.5} y1={-6} x2={-1.5} y2={6} stroke="#fff" strokeWidth={1.2} />
                        <line x1={1.5} y1={-6} x2={1.5} y2={6} stroke="#fff" strokeWidth={1.2} />
                      </g>
                    )}

                    {/* Bottom vertical leg left-right handle */}
                    {Math.abs(y2 - midY) > 24 && (
                      <g
                        transform={`translate(${x2}, ${midY + (y2 - midY) * (ratio > 0.35 ? 0.18 : 0.78)})`}
                        className="cursor-ew-resize"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          const pt = toCanvasCoords(e.clientX, e.clientY);
                          setDraggingEdge({
                            id: edge.id,
                            mode: 'toX',
                            startX: pt.x,
                            startY: pt.y,
                            origVal: toOffX,
                            y1,
                            y2,
                            midY,
                            fromBoxCenter: from.x + from.width / 2,
                            toBoxCenter: to.x + to.width / 2,
                          });
                        }}
                      >
                        <rect x={-6} y={-14} width={12} height={28} rx={6} fill={th.accent} stroke="#fff" strokeWidth={1.2} />
                        <line x1={-1.5} y1={-6} x2={-1.5} y2={6} stroke="#fff" strokeWidth={1.2} />
                        <line x1={1.5} y1={-6} x2={1.5} y2={6} stroke="#fff" strokeWidth={1.2} />
                      </g>
                    )}

                    {/* Bottom X-anchor handle (align with Main CB) */}
                    <circle
                      cx={x2}
                      cy={y2}
                      r={5.5}
                      fill={th.accent}
                      stroke="#fff"
                      strokeWidth={1.2}
                      className="cursor-ew-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toCanvasCoords(e.clientX, e.clientY);
                        setDraggingEdge({
                          id: edge.id,
                          mode: 'toX',
                          startX: pt.x,
                          startY: pt.y,
                          origVal: toOffX,
                          y1,
                          y2,
                          midY,
                          fromBoxCenter: from.x + from.width / 2,
                          toBoxCenter: to.x + to.width / 2,
                        });
                      }}
                    />
                  </g>
                )}

                {/* Inline Circuit Breaker Arc Symbol (shown by default, toggleable per edge) */}
                {edge.showInlineCb !== false && (
                <g
                  transform={`translate(${cbX}, ${cbY})`}
                  className={!isTie ? 'cursor-ns-resize' : 'cursor-pointer'}
                  onMouseDown={(e) => {
                    if (isTie) return;
                    e.stopPropagation();
                    onSelectEdge(edge.id);
                    onSelectNode(null);
                    onSelectTitleBlock?.(false);
                    const pt = toCanvasCoords(e.clientX, e.clientY);
                    setDraggingEdge({
                      id: edge.id,
                      mode: 'cb',
                      startX: pt.x,
                      startY: pt.y,
                      origVal: ratio,
                      y1,
                      y2,
                      midY,
                      fromBoxCenter: from.x + from.width / 2,
                      toBoxCenter: to.x + to.width / 2,
                    });
                  }}
                >
                  {isDrawoutAcb && (
                    <>
                      {/* Draw-out cradle arrows */}
                      <polyline points="-10,-11 -7,-14 -4,-11" fill="none" stroke={strokeColor} strokeWidth={1.1} />
                      <polyline points="4,-11 7,-14 10,-11" fill="none" stroke={strokeColor} strokeWidth={1.1} />
                      <polyline points="-10,11 -7,14 -4,11" fill="none" stroke={strokeColor} strokeWidth={1.1} />
                      <polyline points="4,11 7,14 10,11" fill="none" stroke={strokeColor} strokeWidth={1.1} />
                    </>
                  )}
                  {isTie ? (
                    <g>
                      <rect x={-9} y={-4} width={18} height={8} fill={th.bg} />
                      <path d="M -6.8 -1.2 A 7.5 7.5 0 0 1 6.8 -1.2" fill="none" stroke={strokeColor} strokeWidth={1.5} />
                      <circle cx={-8} cy={0} r={2.3} fill={th.boxBg} stroke={strokeColor} strokeWidth={1.3} />
                      <circle cx={8} cy={0} r={2.3} fill={th.boxBg} stroke={strokeColor} strokeWidth={1.3} />
                    </g>
                  ) : (
                    <g>
                      <rect x={-4} y={-9} width={8} height={18} fill={th.bg} />
                      <path d="M 1.2 -6.8 A 7.5 7.5 0 0 1 1.2 6.8" fill="none" stroke={strokeColor} strokeWidth={1.5} />
                      <circle cx={0} cy={-8} r={2.3} fill={th.boxBg} stroke={strokeColor} strokeWidth={1.3} />
                      <circle cx={0} cy={8} r={2.3} fill={th.boxBg} stroke={strokeColor} strokeWidth={1.3} />
                    </g>
                  )}
                  {/* Breaker Rating Text next to arc */}
                  {(() => {
                    const cbInA = calc ? calc.inA : edge.cb.ratingA;
                    const cbIcu = calc ? calc.icuKa : edge.cb.icuKa;
                    const rcdTag = edge.cb.rcdMa ? ` ${edge.cb.rcdMa}mA` : '';
                    const noTag = edge.cb.normalState === 'NO' ? ' (NO)' : '';
                    const tx = isTie ? 0 : 11;
                    const ty1 = isTie ? -14 : -1.5;
                    const ty2 = isTie ? -6 : 6.5;
                    return (
                      <g
                        textAnchor={isTie ? 'middle' : 'start'}
                        className="cursor-pointer"
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTextItem({ kind: 'edge_cb', edgeId: edge.id, title: `CB ${edge.cb.poles}P,${cbInA} AT` });
                        }}
                      >
                        <text x={tx} y={ty1} fill={th.textMain} fontSize={7.2 * (edge.cbFontScale ?? edge.fontScale ?? 1)} fontWeight="700">
                          {edge.cb.poles}P,{cbInA} AT{rcdTag}{noTag}
                        </text>
                        <text x={tx} y={ty2} fill={th.textSub} fontSize={6.8 * (edge.cbFontScale ?? edge.fontScale ?? 1)} fontWeight="600">
                          IC&gt; {cbIcu} KA
                        </text>
                      </g>
                    );
                  })()}
                </g>
                )}

                {/* Feeder Cable & Raceway Callout (oval ring + leader + vertical bar, double-click to edit directly) */}
                {(() => {
                  const lblOffX = edge.labelOffsetX ?? 0;
                  const lblOffY = edge.labelOffsetY ?? 0;
                  const anchorX = cbX;
                  const anchorY = edge.showInlineCb !== false
                    ? (isTie ? cbY + 14 : cbY + 26)
                    : cbY;
                  const lblX = anchorX + 18 + lblOffX;
                  const lblY = anchorY + lblOffY;
                  const isMoved = Math.abs(lblOffX) > 4 || Math.abs(lblOffY) > 4;

                  const rwMap: Record<string, string> = {
                    WW: 'WIREWAY',
                    CY: 'CABLE TRAY',
                    IMC: 'IMC',
                    EMT: 'EMT',
                    HDPE: 'HDPE',
                    FREE_AIR: 'FREE AIR',
                  };
                  const pRuns = edge.cable.parallelRuns;
                  const sMm2 = edge.cable.sizeMm2;
                  const nMm2 = edge.cable.neutralSizeMm2;
                  const gMm2 = edge.cable.groundSizeMm2;
                  const cType = edge.cable.type;
                  const rwTypeLabel = rwMap[edge.cable.racewayType] ?? edge.cable.racewayType;
                  const defaultLines: string[] = [];
                  if (pRuns > 1) {
                    defaultLines.push(`${pRuns} SETS OF`);
                  }
                  if (nMm2 > 0) {
                    defaultLines.push(`(${edge.cable.coresPerRun}x${sMm2}-${cType}`);
                    defaultLines.push(`1x${nMm2}-${cType}/N${gMm2 > 0 ? `,1x${gMm2}/G` : ''})`);
                  } else {
                    defaultLines.push(
                      `(${edge.cable.coresPerRun}x${sMm2}-${cType}${gMm2 > 0 ? ` + G${gMm2}` : ''})`
                    );
                  }
                  if (edge.cable.racewayType !== 'NONE') {
                    defaultLines.push(`IN ${edge.cable.racewaySize} ${rwTypeLabel}`);
                  }
                  if (calc) {
                    defaultLines.push(`${calc.lengthM}m · VD ${calc.vdPercent.toFixed(2)}%`);
                  } else {
                    defaultLines.push(`${edge.cable.lengthM}m`);
                  }

                  const activeText =
                    edge.customCableText !== undefined && edge.customCableText.trim() !== ''
                      ? edge.customCableText
                      : defaultLines.join('\n');
                  const eFs = edge.fontScale ?? 1;
                  const lines = activeText.split('\n');
                  const lineH = 9.5 * eFs;
                  const blockH = Math.max(18 * eFs, lines.length * lineH);
                  const maxLineLen = Math.max(...lines.map((l) => l.length), 10);
                  const estW = maxLineLen * 4.7 * eFs + 12;
                  const isEditingThis = editingEdgeLabelId === edge.id;

                  return (
                    <>
                      {/* Oval ring around wire + leader line to callout bar */}
                      <ellipse
                        cx={anchorX}
                        cy={anchorY}
                        rx={5.5}
                        ry={2.3}
                        fill="none"
                        stroke={strokeColor}
                        strokeWidth={1.1}
                        pointerEvents="none"
                      />
                      <line
                        x1={anchorX + 5.5}
                        y1={anchorY}
                        x2={lblX - 4}
                        y2={lblY}
                        stroke={isMoved ? (isSelected ? th.accent : th.textSub) : strokeColor}
                        strokeWidth={1}
                        strokeDasharray={isMoved ? '3 2' : undefined}
                        pointerEvents="none"
                      />
                      <g
                        transform={`translate(${lblX}, ${lblY})`}
                        className="cursor-move"
                        onMouseDown={(e) => {
                          if (isEditingThis) return;
                          e.stopPropagation();
                          onSelectEdge(edge.id);
                          onSelectNode(null);
                          onSelectTitleBlock?.(false);
                          const pt = toCanvasCoords(e.clientX, e.clientY);
                          setDraggingEdge({
                            id: edge.id,
                            mode: 'label',
                            startX: pt.x,
                            startY: pt.y,
                            origVal: lblOffX,
                            origValY: lblOffY,
                            y1,
                            y2,
                            midY,
                            fromBoxCenter: from.x + from.width / 2,
                            toBoxCenter: to.x + to.width / 2,
                          });
                        }}
                        onClick={(e) => {
                          e.stopPropagation();
                          setSelectedTextItem({ kind: 'edge_cable', edgeId: edge.id, title: `สายไฟ (${edge.fdrNo})` });
                        }}
                        onDoubleClick={(e) => {
                          e.stopPropagation();
                          setEditingEdgeLabelId(edge.id);
                          setEditingEdgeText(activeText);
                        }}
                      >
                        <rect
                          x={-4}
                          y={-blockH / 2 - 2}
                          width={estW + 4}
                          height={blockH + 4}
                          rx={3}
                          fill={th.boxBg}
                          fillOpacity={0.92}
                          stroke={isSelected ? th.accent : 'transparent'}
                          strokeWidth={isSelected ? 1 : 0}
                          strokeDasharray={isSelected ? '3 2' : undefined}
                        />
                        {/* Vertical callout bar */}
                        <line
                          x1={-4}
                          y1={-blockH / 2 + 1}
                          x2={-4}
                          y2={blockH / 2 - 1}
                          stroke={strokeColor}
                          strokeWidth={1.2}
                        />
                        {isEditingThis ? (
                          <foreignObject
                            x={0}
                            y={-blockH / 2 - 4}
                            width={Math.max(170, estW + 24)}
                            height={Math.max(76, blockH + 26)}
                            onMouseDown={(e) => e.stopPropagation()}
                          >
                            <textarea
                              autoFocus
                              value={editingEdgeText}
                              onChange={(e) => setEditingEdgeText(e.target.value)}
                              onBlur={() => {
                                onUpdateEdgeRoute(edge.id, { customCableText: editingEdgeText });
                                setEditingEdgeLabelId(null);
                              }}
                              onKeyDown={(e) => {
                                if (e.key === 'Escape') {
                                  setEditingEdgeLabelId(null);
                                } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                  onUpdateEdgeRoute(edge.id, { customCableText: editingEdgeText });
                                  setEditingEdgeLabelId(null);
                                }
                              }}
                              className="w-full h-full p-1 text-[9px] font-mono leading-tight bg-white text-slate-900 border border-sky-500 rounded shadow outline-none resize"
                            />
                          </foreignObject>
                        ) : (
                          lines.map((lineText, li) => (
                            <text
                              key={li}
                              x={1}
                              y={-blockH / 2 + 7.5 * (edge.fontScale ?? 1) + li * lineH}
                              fill={th.textMain}
                              fontSize={7.6 * (edge.fontScale ?? 1)}
                              fontWeight="600"
                            >
                              {lineText}
                            </text>
                          ))
                        )}
                      </g>
                    </>
                  );
                })()}
              </g>
            );
          })}

          {/* Nodes */}
          {nodes.map((node) => {
            const isSelected = selectedNodeIds.includes(node.id);
            const isSingleSelected = isSelected && selectedNodeIds.length === 1;
            const isConnectSrc = connectSourceId === node.id;
            const busInfo = analysis.buses[node.id];

            const statusBorder =
              node.status === 'existing'
                ? '#64748b'
                : node.status === 'new'
                ? '#dc2626'
                : node.status === 'modify'
                ? '#d97706'
                : undefined;
            const borderColor = isConnectSrc
              ? th.tieWire
              : isSelected
              ? th.accent
              : node.borderColor ?? statusBorder ?? th.border;
            const nodeFill = node.fillColor ?? th.boxBg;
            const nodeDash =
              node.borderStyle === 'dashed'
                ? '6 3'
                : node.borderStyle === 'dotted'
                ? '2 3'
                : node.borderStyle === 'solid'
                ? undefined
                : node.status === 'existing'
                ? '6 3'
                : undefined;
            const statusBadge =
              node.status === 'existing'
                ? { text: 'EXISTING', bg: '#64748b', fg: '#ffffff' }
                : node.status === 'new'
                ? { text: 'NEW', bg: '#dc2626', fg: '#ffffff' }
                : node.status === 'modify'
                ? { text: 'MOD', bg: '#d97706', fg: '#ffffff' }
                : null;

            return (
              <g
                key={node.id}
                transform={`translate(${node.x}, ${node.y})`}
                className="cursor-pointer"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  if (isPolylineMode) {
                    if (!polyDraft) {
                      const anchor = {
                        x: Math.round((node.x + node.width / 2) / 10) * 10,
                        y: Math.round((node.y + node.height) / 10) * 10,
                      };
                      setPolyDraft({
                        sourceNodeId: node.id,
                        anchor,
                        points: [],
                        cursor: anchor,
                      });
                    } else if (polyDraft.sourceNodeId && polyDraft.sourceNodeId !== node.id) {
                      onConnectNodes(polyDraft.sourceNodeId, node.id, polyDraft.points, {
                        fromOffsetX: polyDraft.fromOffsetX,
                        fromBranchId: polyDraft.fromBranchId,
                        branchCb: polyDraft.branchCb,
                      });
                      setPolyDraft(null);
                    } else if (!polyDraft.sourceNodeId) {
                      const endPt = {
                        x: Math.round((node.x + node.width / 2) / 10) * 10,
                        y: Math.round(node.y / 10) * 10,
                      };
                      if (onUpdateMeta) {
                        const nextPoly: FreePolyline = {
                          id: `poly-${Date.now().toString(36)}`,
                          points: [...polyDraft.points, endPt],
                          color: '#dc2626',
                          style: 'dashed',
                          width: 1.8,
                          showCableLabel: true,
                          cableText: '(4x10-IEC01\n1x10-IEC01/N,1x4/G)\nIN 1" IMC\n25m',
                          showCb: false,
                          cbText: '3P,32 AT\nIC> 10 KA',
                        };
                        onUpdateMeta({ polylines: [...(meta.polylines ?? []), nextPoly] });
                      }
                      setPolyDraft(null);
                    }
                    return;
                  }
                  if (isConnectMode) {
                    if (!connectSourceId) {
                      setConnectSourcePort(null);
                      onSelectNode(node.id);
                    } else if (connectSourceId !== node.id) {
                      onConnectNodes(connectSourceId, node.id, undefined, {
                        fromOffsetX: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromOffsetX : undefined,
                        fromBranchId: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromBranchId : undefined,
                        branchCb: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.branchCb : undefined,
                      });
                      setConnectSourcePort(null);
                    }
                    return;
                  }

                  onSelectEdge(null);
                  onSelectTitleBlock?.(false);

                  if (e.shiftKey || e.ctrlKey || e.metaKey) {
                    const exists = selectedNodeIds.includes(node.id);
                    const nextIds = exists
                      ? selectedNodeIds.filter((id) => id !== node.id)
                      : [...selectedNodeIds, node.id];
                    onSelectNodes?.(nextIds);
                    return;
                  }

                  const activeIds = selectedNodeIds.includes(node.id)
                    ? selectedNodeIds
                    : [node.id];
                  if (!selectedNodeIds.includes(node.id)) {
                    onSelectNodes?.([node.id]);
                  }

                  const pt = toCanvasCoords(e.clientX, e.clientY);
                  const initialPositions = new Map<string, { x: number; y: number }>();
                  activeIds.forEach((id) => {
                    const target = nodeMap.get(id);
                    if (target) {
                      initialPositions.set(id, { x: target.x, y: target.y });
                    }
                  });
                  setDraggingNode({
                    id: node.id,
                    offsetX: pt.x - node.x,
                    offsetY: pt.y - node.y,
                    initialPositions,
                  });
                }}
              >
                <rect
                  width={node.width}
                  height={node.height}
                  rx={3}
                  fill={nodeFill}
                  stroke={borderColor}
                  strokeWidth={isSelected || isConnectSrc ? 2.4 : node.status === 'new' ? 2 : 1.3}
                  strokeDasharray={nodeDash}
                />
                {statusBadge && (
                  <g transform="translate(4, -7)">
                    <rect
                      x={0}
                      y={0}
                      width={statusBadge.text.length * 5.2 + 8}
                      height={12}
                      rx={2}
                      fill={node.borderColor ?? statusBadge.bg}
                    />
                    <text
                      x={(statusBadge.text.length * 5.2 + 8) / 2}
                      y={8.5}
                      textAnchor="middle"
                      fill={statusBadge.fg}
                      fontSize={6.8}
                      fontWeight="bold"
                    >
                      {statusBadge.text}
                    </text>
                  </g>
                )}
                {renderNodeSymbol(node)}
                {/* Internal Breaker-to-Border Wire Stubs (rendered above opaque node background) */}
                {edges.map((edge) => {
                  const from = nodeMap.get(edge.fromId);
                  const to = nodeMap.get(edge.toId);
                  if (!from || !to) return null;
                  const ep = resolveEdgeEndpoints(edge, from, to);
                  if (ep.isTie) return null;
                  const isEdgeSel = selectedEdgeId === edge.id;
                  const eCalc = circuitMap.get(edge.id);
                  const eFail = eCalc && !eCalc.checks.overallOk;
                  const eStatusColor =
                    edge.status === 'existing'
                      ? '#64748b'
                      : edge.status === 'new'
                      ? '#dc2626'
                      : edge.status === 'modify'
                      ? '#d97706'
                      : undefined;
                  const eStroke = isEdgeSel
                    ? th.accent
                    : eFail
                    ? th.fail
                    : edge.wireColor ?? eStatusColor ?? th.wire;
                  const eDash =
                    edge.wireStyle === 'dashed'
                      ? '6 4'
                      : edge.wireStyle === 'dotted'
                      ? '2 3'
                      : edge.wireStyle === 'solid'
                      ? undefined
                      : edge.status === 'existing' || edge.cb.normalState === 'NO'
                      ? '6 4'
                      : undefined;
                  const eWidth = isEdgeSel ? 2.4 : edge.status === 'new' ? 2 : 1.5;

                  return (
                    <React.Fragment key={`stub-${edge.id}`}>
                      {edge.fromId === node.id && ep.matchedFromBranch && ep.lcStubStartX !== undefined && ep.lcStubStartY !== undefined && (
                        <line
                          x1={ep.lcStubStartX - node.x}
                          y1={ep.lcStubStartY - node.y}
                          x2={ep.x1 - node.x}
                          y2={ep.y1 - node.y}
                          stroke={eStroke}
                          strokeWidth={eWidth}
                          strokeDasharray={eDash}
                          pointerEvents="none"
                        />
                      )}
                      {edge.fromId === node.id && ep.matchedFromBranch && ep.lcStubStartX === undefined && ep.y1 < node.y + node.height && (
                        <line
                          x1={ep.x1 - node.x}
                          y1={ep.y1 - node.y}
                          x2={ep.x1 - node.x}
                          y2={node.height}
                          stroke={eStroke}
                          strokeWidth={eWidth}
                          strokeDasharray={eDash}
                          pointerEvents="none"
                        />
                      )}
                      {edge.toId === node.id && ep.matchedToMain && ep.y2 > node.y && (
                        <line
                          x1={ep.x2 - node.x}
                          y1={0}
                          x2={ep.x2 - node.x}
                          y2={ep.y2 - node.y}
                          stroke={eStroke}
                          strokeWidth={eWidth}
                          strokeDasharray={eDash}
                          pointerEvents="none"
                        />
                      )}
                    </React.Fragment>
                  );
                })}
                {node.type === 'text_box' ? (() => {
                  const rawNote = node.props.noteText ?? node.sublabel ?? '';
                  const noteLines = rawNote.split('\n');
                  const tFs = node.labelFontScale ?? node.fontScale ?? 1;
                  const lineH = 13 * tFs;
                  const isCenter = node.props.textAlign === 'center';
                  const isEditingThisBox = editingTextBoxId === node.id;
                  return (
                    <g
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        setEditingTextBoxId(node.id);
                        setEditingTextBoxVal(rawNote);
                      }}
                    >
                      {isEditingThisBox ? (
                        <foreignObject
                          x={6}
                          y={6}
                          width={Math.max(80, node.width - 12)}
                          height={Math.max(40, node.height - 12)}
                          onMouseDown={(e) => e.stopPropagation()}
                        >
                          <textarea
                            autoFocus
                            value={editingTextBoxVal}
                            onChange={(e) => setEditingTextBoxVal(e.target.value)}
                            onBlur={() => {
                              onUpdateNode?.(node.id, {
                                props: { ...node.props, noteText: editingTextBoxVal },
                              });
                              setEditingTextBoxId(null);
                            }}
                            onKeyDown={(e) => {
                              if (e.key === 'Escape') {
                                setEditingTextBoxId(null);
                              } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                onUpdateNode?.(node.id, {
                                  props: { ...node.props, noteText: editingTextBoxVal },
                                });
                                setEditingTextBoxId(null);
                              }
                            }}
                            className="w-full h-full p-1 text-[10px] leading-snug bg-white text-slate-900 border border-sky-500 rounded outline-none resize-none"
                          />
                        </foreignObject>
                      ) : (
                        noteLines.map((ln, li) => (
                          <text
                            key={li}
                            x={isCenter ? node.width / 2 : 10}
                            y={18 + li * lineH}
                            textAnchor={isCenter ? 'middle' : 'start'}
                            fill={li === 0 ? th.textMain : th.textSub}
                            fontSize={(li === 0 ? 9.5 : 8.5) * tFs}
                            fontWeight={li === 0 ? '700' : '500'}
                            className="cursor-pointer"
                            onClick={(e) => {
                              e.stopPropagation();
                              setSelectedTextItem({
                                kind: 'node_label',
                                nodeId: node.id,
                                title: 'Text Box',
                              });
                            }}
                          >
                            {ln}
                          </text>
                        ))
                      )}
                    </g>
                  );
                })() : (
                <>
                <text
                  x={node.width / 2}
                  y={
                    ['mdb', 'edp', 'db', 'i_ups', 'o_ups'].includes(node.type)
                      ? node.props.branches?.length
                        ? node.height - 20
                        : (node.props.mainCbs?.length || node.props.mainCb)
                        ? 58
                        : 36
                      : 46
                  }
                  textAnchor="middle"
                  fill={th.textMain}
                  fontSize={10.5 * (node.labelFontScale ?? node.fontScale ?? 1)}
                  fontWeight="700"
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTextItem({ kind: 'node_label', nodeId: node.id, title: node.label });
                  }}
                >
                  {node.label}
                </text>
                <text
                  x={node.width / 2}
                  y={
                    ['mdb', 'edp', 'db', 'i_ups', 'o_ups'].includes(node.type)
                      ? node.props.branches?.length
                        ? node.height - 9
                        : (node.props.mainCbs?.length || node.props.mainCb)
                        ? 70
                        : 49
                      : 59
                  }
                  textAnchor="middle"
                  fill={th.textSub}
                  fontSize={8 * (node.sublabelFontScale ?? node.fontScale ?? 1)}
                  className="cursor-pointer"
                  onClick={(e) => {
                    e.stopPropagation();
                    setSelectedTextItem({ kind: 'node_sublabel', nodeId: node.id, title: `${node.label} (รายละเอียด)` });
                  }}
                >
                  {busInfo
                    ? `${busInfo.totalKw.toFixed(1)} kW · Isc ${busInfo.iscKa.toFixed(1)} kA`
                    : node.sublabel ?? ''}
                </text>
                </>
                )}

                {/* Interactive Breaker & 4-Side Box Connection Ports */}
                {!printScope && node.type !== 'text_box' && (() => {
                  const nMains = node.props.mainCbs ?? (node.props.mainCb ? [node.props.mainCb] : []);
                  const nBranches = node.props.branches ?? [];
                  const nBusY = nMains.length > 0 ? 38 : 14;
                  const showPorts = isConnectMode || isPolylineMode || isSingleSelected || Boolean(wireDrag);

                  const handleGenericPortDown = (
                    e: React.MouseEvent,
                    side: BoxSide,
                    px: number,
                    py: number,
                    offX = 0,
                    offY = 0
                  ) => {
                    e.stopPropagation();
                    const absX = node.x + px;
                    const absY = node.y + py;
                    if (isPolylineMode) {
                      if (!polyDraft) {
                        setPolyDraft({
                          sourceNodeId: node.id,
                          fromSide: side,
                          fromOffsetX: offX,
                          fromOffsetY: offY,
                          anchor: { x: absX, y: absY },
                          points: [],
                          cursor: { x: absX, y: absY },
                        });
                      } else if (polyDraft.sourceNodeId && polyDraft.sourceNodeId !== node.id) {
                        onConnectNodes(polyDraft.sourceNodeId, node.id, polyDraft.points, {
                          fromOffsetX: polyDraft.fromOffsetX,
                          fromOffsetY: polyDraft.fromOffsetY,
                          fromSide: polyDraft.fromSide,
                          fromBranchId: polyDraft.fromBranchId,
                          toSide: side,
                          toOffsetX: offX,
                          toOffsetY: offY,
                          branchCb: polyDraft.branchCb,
                        });
                        setPolyDraft(null);
                      } else if (!polyDraft.sourceNodeId && onUpdateMeta) {
                        const nextPoly: FreePolyline = {
                          id: `poly-${Date.now().toString(36)}`,
                          points: [...polyDraft.points, { x: absX, y: absY }],
                          color: '#dc2626',
                          style: 'dashed',
                          width: 1.8,
                          showCableLabel: true,
                          cableText: '(4x10-IEC01\n1x10-IEC01/N,1x4/G)\nIN 1" IMC\n25m',
                          showCb: false,
                          cbText: '3P,32 AT\nIC> 10 KA',
                        };
                        onUpdateMeta({ polylines: [...(meta.polylines ?? []), nextPoly] });
                        setPolyDraft(null);
                      }
                      return;
                    }
                    if (isConnectMode) {
                      if (!connectSourceId) {
                        setConnectSourcePort({
                          nodeId: node.id,
                          fromSide: side,
                          fromOffsetX: offX,
                          fromOffsetY: offY,
                        });
                        onSelectNode(node.id);
                      } else if (connectSourceId !== node.id) {
                        onConnectNodes(connectSourceId, node.id, undefined, {
                          fromOffsetX: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromOffsetX : undefined,
                          fromOffsetY: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromOffsetY : undefined,
                          fromSide: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromSide : undefined,
                          fromBranchId: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromBranchId : undefined,
                          toSide: side,
                          toOffsetX: offX,
                          toOffsetY: offY,
                          branchCb: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.branchCb : undefined,
                        });
                        setConnectSourcePort(null);
                      }
                      return;
                    }
                    const pt = toCanvasCoords(e.clientX, e.clientY);
                    setWireDrag({
                      fromId: node.id,
                      fromX: absX,
                      fromY: absY,
                      fromSide: side,
                      fromOffsetX: offX,
                      fromOffsetY: offY,
                      cursorX: pt.x,
                      cursorY: pt.y,
                    });
                  };

                  return (
                    <g>
                      {nBranches.length > 0 &&
                        nBranches.map((br, idx) => {
                          const isLc = node.props.busLayout === 'loadcenter';
                          let bx = 0;
                          let by = 0;
                          if (isLc) {
                            const isLeft = idx % 2 === 0;
                            const row = Math.floor(idx / 2);
                            const busTopY = nMains.length > 0 ? 42 : 16;
                            const dir = isLeft ? -1 : 1;
                            const armLen = Math.min(48, node.width / 2 - 62);
                            const endOffset = dir * Math.max(46, armLen);
                            bx = node.width / 2 + endOffset;
                            by = busTopY + 18 + row * 28;
                          } else {
                            const spacing = (node.width - 28) / Math.max(1, nBranches.length);
                            bx = 14 + spacing * idx + spacing / 2;
                            by = nBusY + 42;
                          }
                          const offX = Number((bx - node.width / 2).toFixed(1));
                          const isActiveSrc =
                            connectSourcePort?.nodeId === node.id &&
                            (connectSourcePort?.fromBranchId === br.id || connectSourcePort?.fromOffsetX === offX);
                          return (
                            <circle
                              key={`bport-${br.id}`}
                              cx={bx}
                              cy={by}
                              r={showPorts ? 4.5 : 3.2}
                              fill={isActiveSrc ? '#f59e0b' : '#0ea5e9'}
                              fillOpacity={showPorts ? 0.92 : 0.28}
                              stroke="#fff"
                              strokeWidth={showPorts ? 1.2 : 0.6}
                              className="cursor-crosshair"
                              onMouseDown={(e) => {
                                e.stopPropagation();
                                if (isPolylineMode) {
                                  if (!polyDraft) {
                                    const anchor = isLc
                                      ? { x: idx % 2 === 0 ? node.x : node.x + node.width, y: node.y + by }
                                      : { x: node.x + bx, y: node.y + by };
                                    setPolyDraft({
                                      sourceNodeId: node.id,
                                      fromOffsetX: offX,
                                      fromBranchId: br.id,
                                      branchCb: {
                                        type: br.type,
                                        ratingA: br.ratingA,
                                        poles: br.poles,
                                        icuKa: br.icuKa,
                                      },
                                      anchor,
                                      points: [],
                                      cursor: anchor,
                                    });
                                  } else if (polyDraft.sourceNodeId && polyDraft.sourceNodeId !== node.id) {
                                    onConnectNodes(polyDraft.sourceNodeId, node.id, polyDraft.points, {
                                      fromOffsetX: polyDraft.fromOffsetX,
                                      fromOffsetY: polyDraft.fromOffsetY,
                                      fromSide: polyDraft.fromSide,
                                      fromBranchId: polyDraft.fromBranchId,
                                      branchCb: polyDraft.branchCb,
                                    });
                                    setPolyDraft(null);
                                  }
                                  return;
                                }
                                if (isConnectMode) {
                                  if (!connectSourceId) {
                                    setConnectSourcePort({
                                      nodeId: node.id,
                                      fromOffsetX: offX,
                                      fromBranchId: br.id,
                                      branchCb: {
                                        type: br.type,
                                        ratingA: br.ratingA,
                                        poles: br.poles,
                                        icuKa: br.icuKa,
                                      },
                                    });
                                    onSelectNode(node.id);
                                  }
                                  return;
                                }
                                const pt = toCanvasCoords(e.clientX, e.clientY);
                                setWireDrag({
                                  fromId: node.id,
                                  fromX: node.x + bx,
                                  fromY: node.y + by,
                                  fromOffsetX: offX,
                                  fromBranchId: br.id,
                                  branchCb: {
                                    type: br.type,
                                    ratingA: br.ratingA,
                                    poles: br.poles,
                                    icuKa: br.icuKa,
                                  },
                                  cursorX: pt.x,
                                  cursorY: pt.y,
                                });
                              }}
                            >
                              <title>{`ลากสายจากเบรกเกอร์ #${br.circuitNo} (${br.poles}P,${br.ratingA} AT)`}</title>
                            </circle>
                          );
                        })}

                      {/* 4-Side Box Ports (Top, Bottom, Left, Right) — always available on every box */}
                      <>
                        {nMains.length === 0 && (
                          <circle
                            cx={node.width / 2}
                            cy={0}
                            r={showPorts ? 4.5 : 3.2}
                            fill="#0ea5e9"
                            fillOpacity={showPorts ? 0.92 : 0.35}
                            stroke="#fff"
                            strokeWidth={showPorts ? 1.2 : 0.6}
                            className="cursor-crosshair"
                            onMouseDown={(e) => handleGenericPortDown(e, 'top', node.width / 2, 0)}
                          >
                            <title>จุดต่อสายด้านบน</title>
                          </circle>
                        )}
                        {(nBranches.length === 0 || node.props.busLayout === 'loadcenter') && (
                          <circle
                            cx={node.width / 2}
                            cy={node.height}
                            r={showPorts ? 4.5 : 3.2}
                            fill="#0ea5e9"
                            fillOpacity={showPorts ? 0.92 : 0.35}
                            stroke="#fff"
                            strokeWidth={showPorts ? 1.2 : 0.6}
                            className="cursor-crosshair"
                            onMouseDown={(e) => handleGenericPortDown(e, 'bottom', node.width / 2, node.height)}
                          >
                            <title>จุดต่อสายด้านล่าง</title>
                          </circle>
                        )}
                        <circle
                          cx={0}
                          cy={node.height / 2}
                          r={showPorts ? 4.5 : 3.2}
                          fill="#0ea5e9"
                          fillOpacity={showPorts ? 0.92 : 0.35}
                          stroke="#fff"
                          strokeWidth={showPorts ? 1.2 : 0.6}
                          className="cursor-crosshair"
                          onMouseDown={(e) => handleGenericPortDown(e, 'left', 0, node.height / 2)}
                        >
                          <title>จุดต่อสายด้านซ้าย</title>
                        </circle>
                        <circle
                          cx={node.width}
                          cy={node.height / 2}
                          r={showPorts ? 4.5 : 3.2}
                          fill="#0ea5e9"
                          fillOpacity={showPorts ? 0.92 : 0.35}
                          stroke="#fff"
                          strokeWidth={showPorts ? 1.2 : 0.6}
                          className="cursor-crosshair"
                          onMouseDown={(e) => handleGenericPortDown(e, 'right', node.width, node.height / 2)}
                        >
                          <title>จุดต่อสายด้านขวา</title>
                        </circle>
                      </>

                      {nMains.length > 0 && nMains.map((m, idx) => {
                        const mSpacing = (node.width - 24) / Math.max(1, nMains.length);
                        const mx = 12 + mSpacing * idx + mSpacing / 2;
                        const offX = Number((mx - node.width / 2).toFixed(1));
                        return (
                          <circle
                            key={`mport-${m.id}`}
                            cx={mx}
                            cy={4}
                            r={showPorts ? 4.5 : 3.2}
                            fill="#10b981"
                            fillOpacity={showPorts ? 0.92 : 0.35}
                            stroke="#fff"
                            strokeWidth={showPorts ? 1.2 : 0.6}
                            className="cursor-crosshair"
                            onMouseDown={(e) => {
                              if (isPolylineMode && polyDraft && polyDraft.sourceNodeId && polyDraft.sourceNodeId !== node.id) {
                                e.stopPropagation();
                                onConnectNodes(polyDraft.sourceNodeId, node.id, polyDraft.points, {
                                  fromOffsetX: polyDraft.fromOffsetX,
                                  fromOffsetY: polyDraft.fromOffsetY,
                                  fromSide: polyDraft.fromSide,
                                  fromBranchId: polyDraft.fromBranchId,
                                  toSide: 'top',
                                  toOffsetX: offX,
                                  branchCb: polyDraft.branchCb,
                                });
                                setPolyDraft(null);
                              }
                            }}
                            onClick={(e) => {
                              if (isConnectMode && connectSourceId && connectSourceId !== node.id) {
                                e.stopPropagation();
                                onConnectNodes(connectSourceId, node.id, undefined, {
                                  fromOffsetX: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromOffsetX : undefined,
                                  fromOffsetY: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromOffsetY : undefined,
                                  fromSide: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromSide : undefined,
                                  fromBranchId: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.fromBranchId : undefined,
                                  toSide: 'top',
                                  toOffsetX: offX,
                                  branchCb: connectSourcePort?.nodeId === connectSourceId ? connectSourcePort.branchCb : undefined,
                                });
                                setConnectSourcePort(null);
                              }
                            }}
                          >
                            <title>{`เชื่อมต่อเข้า Main CB (${m.poles}P,${m.ratingA} AT)`}</title>
                          </circle>
                        );
                      })}
                    </g>
                  );
                })()}

                {/* Resize Handles when Node is Selected */}
                {isSingleSelected && (
                  <g>
                    {/* Right edge handle */}
                    <rect
                      x={node.width - 4}
                      y={node.height / 2 - 10}
                      width={8}
                      height={20}
                      rx={2}
                      fill={th.accent}
                      stroke="#fff"
                      strokeWidth={1}
                      className="cursor-ew-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toCanvasCoords(e.clientX, e.clientY);
                        setResizingNode({
                          id: node.id,
                          mode: 'e',
                          startX: pt.x,
                          startY: pt.y,
                          origW: node.width,
                          origH: node.height,
                        });
                      }}
                    />
                    {/* Bottom edge handle */}
                    <rect
                      x={node.width / 2 - 10}
                      y={node.height - 4}
                      width={20}
                      height={8}
                      rx={2}
                      fill={th.accent}
                      stroke="#fff"
                      strokeWidth={1}
                      className="cursor-ns-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toCanvasCoords(e.clientX, e.clientY);
                        setResizingNode({
                          id: node.id,
                          mode: 's',
                          startX: pt.x,
                          startY: pt.y,
                          origW: node.width,
                          origH: node.height,
                        });
                      }}
                    />
                    {/* Bottom-Right corner handle */}
                    <rect
                      x={node.width - 6}
                      y={node.height - 6}
                      width={12}
                      height={12}
                      rx={2}
                      fill={th.accent}
                      stroke="#fff"
                      strokeWidth={1.2}
                      className="cursor-nwse-resize"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        const pt = toCanvasCoords(e.clientX, e.clientY);
                        setResizingNode({
                          id: node.id,
                          mode: 'se',
                          startX: pt.x,
                          startY: pt.y,
                          origW: node.width,
                          origH: node.height,
                        });
                      }}
                    />
                  </g>
                )}
              </g>
            );
          })}

          {/* Standalone Free Polylines */}
          {(meta.polylines ?? []).map((pl) => {
            const isSelPoly = selectedPolylineId === pl.id;
            const d = pl.points
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
              .join(' ');
            const dash =
              pl.style === 'dashed' ? '6 4' : pl.style === 'dotted' ? '2 3' : undefined;
            return (
              <g key={pl.id}>
                <path
                  d={d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={12}
                  className="cursor-pointer"
                  onMouseDown={(e) => {
                    e.stopPropagation();
                    onSelectNode(null);
                    onSelectEdge(null);
                    onSelectTitleBlock?.(false);
                    setSelectedPolylineId(pl.id);
                  }}
                />
                <path
                  d={d}
                  fill="none"
                  stroke={isSelPoly ? th.accent : pl.color ?? th.wire}
                  strokeWidth={isSelPoly ? 2.4 : pl.width ?? 1.6}
                  strokeDasharray={dash}
                  pointerEvents="none"
                />
                {/* Feeder-style CB & Cable/Raceway Callout on Polyline */}
                {pl.points.length >= 2 && (() => {
                  // Find midpoint of the longest vertical (or first) segment for anchor
                  let bestIdx = 0;
                  let bestScore = -1;
                  for (let i = 0; i < pl.points.length - 1; i++) {
                    const a = pl.points[i];
                    const b = pl.points[i + 1];
                    const len = Math.hypot(b.x - a.x, b.y - a.y);
                    const isVert = Math.abs(b.x - a.x) <= Math.abs(b.y - a.y);
                    const score = len + (isVert ? 1000 : 0);
                    if (score > bestScore) {
                      bestScore = score;
                      bestIdx = i;
                    }
                  }
                  const pA = pl.points[bestIdx];
                  const pB = pl.points[bestIdx + 1];
                  const midX = (pA.x + pB.x) / 2;
                  const midY = (pA.y + pB.y) / 2;
                  const plColor = isSelPoly ? th.accent : pl.color ?? th.wire;
                  const pFs = pl.fontScale ?? 1;
                  const anchorY = pl.showCb ? midY + 26 : midY;
                  const lblX = midX + 18 + (pl.labelOffsetX ?? 0);
                  const lblY = anchorY + (pl.labelOffsetY ?? 0);
                  const cableStr = pl.cableText ?? '(4x10-IEC01\n1x10-IEC01/N,1x4/G)\nIN 1" IMC\n25m';
                  const lines = cableStr.split('\n');
                  const lineH = 9.5 * pFs;
                  const blockH = Math.max(18 * pFs, lines.length * lineH);
                  const maxLen = Math.max(...lines.map((l) => l.length), 10);
                  const estW = maxLen * 4.7 * pFs + 12;
                  const isEditingThis = editingPolyLabelId === pl.id;

                  return (
                    <g>
                      {pl.showCb && (
                        <g transform={`translate(${midX}, ${midY})`}>
                          <rect x={-4} y={-9} width={8} height={18} fill={th.bg} />
                          <path d="M 1.2 -6.8 A 7.5 7.5 0 0 1 1.2 6.8" fill="none" stroke={plColor} strokeWidth={1.5} />
                          <circle cx={0} cy={-8} r={2.3} fill={th.boxBg} stroke={plColor} strokeWidth={1.3} />
                          <circle cx={0} cy={8} r={2.3} fill={th.boxBg} stroke={plColor} strokeWidth={1.3} />
                          {(pl.cbText ?? '3P,32 AT\nIC> 10 KA').split('\n').map((ct, ci) => (
                            <text
                              key={ci}
                              x={11}
                              y={ci === 0 ? -1.5 : 6.5}
                              fill={ci === 0 ? th.textMain : th.textSub}
                              fontSize={(ci === 0 ? 7.2 : 6.8) * pFs}
                              fontWeight={ci === 0 ? '700' : '600'}
                            >
                              {ct}
                            </text>
                          ))}
                        </g>
                      )}
                      {pl.showCableLabel !== false && (
                        <>
                          <ellipse cx={midX} cy={anchorY} rx={5.5} ry={2.3} fill="none" stroke={plColor} strokeWidth={1.1} pointerEvents="none" />
                          <line x1={midX + 5.5} y1={anchorY} x2={lblX - 4} y2={lblY} stroke={plColor} strokeWidth={1} pointerEvents="none" />
                          <g
                            transform={`translate(${lblX}, ${lblY})`}
                            className="cursor-move"
                            onMouseDown={(e) => {
                              if (isEditingThis) return;
                              e.stopPropagation();
                              const pt = toCanvasCoords(e.clientX, e.clientY);
                              setDraggingPolyLabel({
                                id: pl.id,
                                startX: pt.x,
                                startY: pt.y,
                                origX: pl.labelOffsetX ?? 0,
                                origY: pl.labelOffsetY ?? 0,
                              });
                            }}
                            onDoubleClick={(e) => {
                              e.stopPropagation();
                              setEditingPolyLabelId(pl.id);
                              setEditingPolyText(cableStr);
                            }}
                          >
                            <rect
                              x={-4}
                              y={-blockH / 2 - 2}
                              width={estW + 4}
                              height={blockH + 4}
                              rx={3}
                              fill={th.boxBg}
                              fillOpacity={0.92}
                              stroke={isSelPoly ? th.accent : 'transparent'}
                              strokeWidth={isSelPoly ? 1 : 0}
                              strokeDasharray={isSelPoly ? '3 2' : undefined}
                            />
                            <line x1={-4} y1={-blockH / 2 + 1} x2={-4} y2={blockH / 2 - 1} stroke={plColor} strokeWidth={1.2} />
                            {isEditingThis ? (
                              <foreignObject
                                x={0}
                                y={-blockH / 2 - 4}
                                width={Math.max(170, estW + 24)}
                                height={Math.max(76, blockH + 26)}
                                onMouseDown={(e) => e.stopPropagation()}
                              >
                                <textarea
                                  autoFocus
                                  value={editingPolyText}
                                  onChange={(e) => setEditingPolyText(e.target.value)}
                                  onBlur={() => {
                                    onUpdateMeta?.({
                                      polylines: (meta.polylines ?? []).map((p) =>
                                        p.id === pl.id ? { ...p, cableText: editingPolyText } : p
                                      ),
                                    });
                                    setEditingPolyLabelId(null);
                                  }}
                                  onKeyDown={(e) => {
                                    if (e.key === 'Escape') {
                                      setEditingPolyLabelId(null);
                                    } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
                                      onUpdateMeta?.({
                                        polylines: (meta.polylines ?? []).map((p) =>
                                          p.id === pl.id ? { ...p, cableText: editingPolyText } : p
                                        ),
                                      });
                                      setEditingPolyLabelId(null);
                                    }
                                  }}
                                  className="w-full h-full p-1 text-[9px] font-mono leading-tight bg-white text-slate-900 border border-sky-500 rounded shadow outline-none resize"
                                />
                              </foreignObject>
                            ) : (
                              lines.map((lt, li) => (
                                <text
                                  key={li}
                                  x={1}
                                  y={-blockH / 2 + 7.5 * pFs + li * lineH}
                                  fill={th.textMain}
                                  fontSize={7.6 * pFs}
                                  fontWeight="600"
                                >
                                  {lt}
                                </text>
                              ))
                            )}
                          </g>
                        </>
                      )}
                    </g>
                  );
                })()}
                {isSelPoly &&
                  pl.points.slice(0, -1).map((a, idx) => {
                    const b = pl.points[idx + 1];
                    const mx = Math.round((a.x + b.x) / 2 / 10) * 10;
                    const my = Math.round((a.y + b.y) / 2 / 10) * 10;
                    return (
                      <circle
                        key={`pmid-${idx}`}
                        cx={mx}
                        cy={my}
                        r={4}
                        fill="#fff"
                        stroke={th.accent}
                        strokeWidth={1.3}
                        className="cursor-pointer"
                        onMouseDown={(e) => {
                          e.stopPropagation();
                          if (!onUpdateMeta) return;
                          const nextPts = [...pl.points];
                          nextPts.splice(idx + 1, 0, { x: mx, y: my });
                          onUpdateMeta({
                            polylines: (meta.polylines ?? []).map((p) =>
                              p.id === pl.id ? { ...p, points: nextPts } : p
                            ),
                          });
                          setDraggingPolyVertex({ kind: 'free', id: pl.id, index: idx + 1 });
                        }}
                      >
                        <title>ลากเพื่อเพิ่มจุดหักมุม</title>
                      </circle>
                    );
                  })}
                {isSelPoly &&
                  pl.points.map((pt, idx) => (
                    <rect
                      key={idx}
                      x={pt.x - 5}
                      y={pt.y - 5}
                      width={10}
                      height={10}
                      rx={2}
                      fill={th.accent}
                      stroke="#fff"
                      strokeWidth={1.2}
                      className="cursor-move"
                      onMouseDown={(e) => {
                        e.stopPropagation();
                        setDraggingPolyVertex({ kind: 'free', id: pl.id, index: idx });
                      }}
                      onDoubleClick={(e) => {
                        e.stopPropagation();
                        if (!onUpdateMeta || pl.points.length <= 2) return;
                        onUpdateMeta({
                          polylines: (meta.polylines ?? []).map((p) =>
                            p.id === pl.id
                              ? { ...p, points: p.points.filter((_, i) => i !== idx) }
                              : p
                          ),
                        });
                      }}
                    />
                  ))}
              </g>
            );
          })}

          {/* Live AutoCAD Polyline Rubber-Band Preview */}
          {/* Live Drag-to-Connect Wire Preview */}
          {wireDrag && (() => {
            const midY = (wireDrag.fromY + wireDrag.cursorY) / 2;
            const d = `M ${wireDrag.fromX} ${wireDrag.fromY} L ${wireDrag.fromX} ${midY} L ${wireDrag.cursorX} ${midY} L ${wireDrag.cursorX} ${wireDrag.cursorY}`;
            return (
              <g pointerEvents="none">
                <path d={d} fill="none" stroke="#0ea5e9" strokeWidth={2} strokeDasharray="5 3" />
                <circle cx={wireDrag.cursorX} cy={wireDrag.cursorY} r={4} fill="#0ea5e9" />
              </g>
            );
          })()}

          {/* Live Freestyle Cable Preview */}
          {freehandPoints && freehandPoints.length > 1 && (
            <path
              d={freehandPoints.map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`).join(' ')}
              fill="none"
              stroke="#dc2626"
              strokeWidth={2}
              strokeDasharray="6 4"
              pointerEvents="none"
            />
          )}

          {polyDraft && (() => {
            const basePts = polyDraft.sourceNodeId
              ? [polyDraft.anchor, ...polyDraft.points]
              : polyDraft.points;
            const previewPts = polyDraft.cursor ? [...basePts, polyDraft.cursor] : basePts;
            if (previewPts.length === 0) return null;
            const d = previewPts
              .map((p, idx) => `${idx === 0 ? 'M' : 'L'} ${p.x} ${p.y}`)
              .join(' ');
            return (
              <g pointerEvents="none">
                <path
                  d={d}
                  fill="none"
                  stroke={th.accent}
                  strokeWidth={2}
                  strokeDasharray="6 3"
                />
                {basePts.map((pt, idx) => (
                  <rect
                    key={idx}
                    x={pt.x - 4}
                    y={pt.y - 4}
                    width={8}
                    height={8}
                    fill={th.accent}
                    stroke="#fff"
                    strokeWidth={1}
                  />
                ))}
                {polyDraft.cursor && (
                  <circle
                    cx={polyDraft.cursor.x}
                    cy={polyDraft.cursor.y}
                    r={4}
                    fill="none"
                    stroke={th.accent}
                    strokeWidth={1.5}
                  />
                )}
              </g>
            );
          })()}

          {/* Marquee Multi-Selection Box */}
          {marquee && (
            <rect
              x={Math.min(marquee.startX, marquee.currX)}
              y={Math.min(marquee.startY, marquee.currY)}
              width={Math.abs(marquee.currX - marquee.startX)}
              height={Math.abs(marquee.currY - marquee.startY)}
              fill="rgba(56, 189, 248, 0.14)"
              stroke={th.accent}
              strokeWidth={1.5}
              strokeDasharray="5 3"
              pointerEvents="none"
            />
          )}

          {/* Bottom SYMBOLS & NOTES Strip (hidden when printing diagram_only) */}
          {printScope !== 'diagram_only' && (
          <g transform={`translate(${sheetMargin}, ${bottomStripY})`}>
            <defs>
              <clipPath id="bottom-strip-clip">
                <rect x={0} y={0} width={bottomStripW} height={80} />
              </clipPath>
            </defs>
            <rect width={bottomStripW} height={80} fill={th.boxBg} stroke={th.border} strokeWidth={1.2} />
            <g clipPath="url(#bottom-strip-clip)">
              <line x1={Math.min(540, bottomStripW * 0.46)} y1={0} x2={Math.min(540, bottomStripW * 0.46)} y2={80} stroke={th.border} />
            <text x={12} y={15} fill={th.textMain} fontSize={9} fontWeight="bold">
              SYMBOLS :- (สัญลักษณ์มาตรฐาน AIS / วสท. 2564)
            </text>

            {/* Row 1 vector symbols */}
            <g transform="translate(14, 24)">
              <rect x={0} y={0} width={14} height={10} fill={th.boxBg} stroke={th.wire} strokeWidth={1.1} />
              <line x1={0} y1={10} x2={14} y2={0} stroke={th.wire} strokeWidth={1} />
              <text x={18} y={8} fill={th.textSub} fontSize={7.8}>= SURGE ARRESTER (SA)</text>
            </g>
            <g transform="translate(168, 24)">
              <rect x={0} y={0} width={14} height={10} fill={th.boxBg} stroke={th.wire} strokeWidth={1.1} />
              <line x1={2} y1={5} x2={12} y2={5} stroke={th.wire} strokeWidth={1} />
              <text x={18} y={8} fill={th.textSub} fontSize={7.8}>= LIGHTNING ARRESTER (LA)</text>
            </g>
            <g transform="translate(348, 24)">
              <rect x={0} y={0} width={12} height={10} fill={th.boxBg} stroke={th.wire} strokeWidth={1.1} />
              <text x={6} y={7.5} textAnchor="middle" fill={th.wire} fontSize={7} fontWeight="bold">T</text>
              <text x={16} y={8} fill={th.textSub} fontSize={7.8}>= THERMAL RELAY W/ SENSOR</text>
            </g>

            {/* Row 2 vector symbols */}
            <g transform="translate(14, 42)">
              <rect x={0} y={0} width={16} height={9} fill={th.boxBg} stroke={th.wire} strokeWidth={1.1} />
              <line x1={-3} y1={4.5} x2={19} y2={4.5} stroke={th.wire} strokeWidth={1} />
              <text x={22} y={7.5} fill={th.textSub} fontSize={7.8}>= HRC FUSE W/ AUX</text>
            </g>
            <g transform="translate(168, 42)">
              <rect x={0} y={0} width={14} height={10} fill={th.boxBg} stroke={th.wire} strokeWidth={1.1} />
              <text x={7} y={7.5} textAnchor="middle" fill={th.wire} fontSize={6.5} fontWeight="bold">US</text>
              <text x={18} y={7.5} fill={th.textSub} fontSize={7.8}>= ULTRA SONIC SENSOR</text>
            </g>
            <g transform="translate(348, 42)">
              <rect x={0} y={0} width={18} height={10} fill={th.boxBg} stroke={th.wire} strokeWidth={1} />
              <text x={9} y={7.5} textAnchor="middle" fill={th.wire} fontSize={5.5} fontWeight="bold">CB-ST</text>
              <text x={22} y={7.5} fill={th.textSub} fontSize={7.8}>= AUX CONTACT TO BAS</text>
            </g>

            {/* Row 3 vector symbols */}
            <g transform="translate(14, 60)">
              <circle cx={6} cy={5} r={5} fill={th.boxBg} stroke={th.wire} strokeWidth={1} />
              <text x={6} y={7.5} textAnchor="middle" fill={th.wire} fontSize={6.5} fontWeight="bold">1</text>
              <text x={15} y={8} fill={th.textSub} fontSize={7.8}>= LA 50kA (10/350μs)</text>
            </g>
            <g transform="translate(168, 60)">
              <circle cx={6} cy={5} r={5} fill={th.boxBg} stroke={th.wire} strokeWidth={1} />
              <text x={6} y={7.5} textAnchor="middle" fill={th.wire} fontSize={6.5} fontWeight="bold">3</text>
              <text x={15} y={8} fill={th.textSub} fontSize={7.8}>= SA 40kA (8/20μs) 4P</text>
            </g>
            <g transform="translate(348, 60)">
              <circle cx={5} cy={5} r={4.5} fill={th.boxBg} stroke={th.wire} strokeWidth={0.9} />
              <line x1={2} y1={2} x2={8} y2={8} stroke={th.wire} strokeWidth={0.9} />
              <line x1={8} y1={2} x2={2} y2={8} stroke={th.wire} strokeWidth={0.9} />
              <text x={14} y={8} fill={th.textSub} fontSize={7.8}>= PILOT LAMP (R/Y/B)</text>
            </g>

            <text x={Math.min(540, bottomStripW * 0.46) + 12} y={15} fill={th.textMain} fontSize={9} fontWeight="bold">
              NOTE :- (ข้อกำหนดการติดตั้งระบบไฟฟ้า Data Center)
            </text>
            <text x={Math.min(540, bottomStripW * 0.46) + 12} y={32} fill={th.textSub} fontSize={8.2}>
              1. ระบบไฟฟ้า 3 เฟส 4 สาย 230/400V, 50Hz · คำนวณตามมาตรฐาน วสท. 2564 และ IEC 60909
            </text>
            <text x={Math.min(540, bottomStripW * 0.46) + 12} y={48} fill={th.textSub} fontSize={8.2}>
              2. ตู้ MDB/EDP ออกแบบ Form 3A/3B Type Test IP31 · อุปกรณ์ตัดตอนหลักเป็นชนิด Draw-out ACB
            </text>
            <text x={Math.min(540, bottomStripW * 0.46) + 12} y={64} fill={th.textSub} fontSize={8.2}>
              3. สายวงจรสำคัญและระบบดับเพลิง/ฉุกเฉิน ใช้สายทนไฟ CV-FD หรือเดินในท่อ IMC / Wireway ปิดฝา
            </text>
            </g>
          </g>
          )}

          {/* Right Vertical Title Block (hidden when printing diagram_only) */}
          {printScope !== 'diagram_only' && (
          <g
            transform={`translate(${titleX}, ${titleY})`}
            className="cursor-pointer"
            onMouseDown={(e) => {
              e.stopPropagation();
              onSelectNode(null);
              onSelectEdge(null);
              onSelectTitleBlock?.(true);
            }}
          >
            <defs>
              <clipPath id="title-block-clip">
                <rect x={0} y={0} width={titleW} height={titleH} />
              </clipPath>
            </defs>
            <rect
              width={titleW}
              height={titleH}
              fill={th.boxBg}
              stroke={selectedTitleBlock ? th.accent : th.border}
              strokeWidth={selectedTitleBlock ? 2.2 : 1.4}
            />
            <g clipPath="url(#title-block-clip)">
              {/* Owner */}
              <text x={12} y={24} fill={th.textSub} fontSize={8.5 * titleFontScale} fontWeight="bold">OWNERS :</text>
              <text x={12} y={42} fill={th.textMain} fontSize={9.5 * titleFontScale} fontWeight="bold">
                {meta.customer.slice(0, Math.max(16, Math.floor(titleW / 6.8)))}
              </text>
              <line x1={0} y1={64} x2={titleW} y2={64} stroke={th.border} />

              {/* Project */}
              <text x={12} y={84} fill={th.textSub} fontSize={8.5 * titleFontScale} fontWeight="bold">PROJECT NAME :</text>
              <text x={12} y={104} fill={th.textMain} fontSize={10 * titleFontScale} fontWeight="bold">
                {meta.projectName.slice(0, Math.max(15, Math.floor(titleW / 7.2)))}
              </text>
              <text x={12} y={120} fill={th.textSub} fontSize={8.5 * titleFontScale}>{meta.location}</text>
              <line x1={0} y1={140} x2={titleW} y2={140} stroke={th.border} />

              {/* Designer */}
              <text x={12} y={162} fill={th.textSub} fontSize={8.5 * titleFontScale} fontWeight="bold">ELECTRICAL ENGINEER :</text>
              <text x={12} y={182} fill={th.textMain} fontSize={9.5 * titleFontScale}>{meta.designer}</text>
              <text x={12} y={200} fill={th.textSub} fontSize={8.5 * titleFontScale}>
                Utility: {meta.utility} {meta.hvVoltageKv} kV
              </text>
              <line x1={0} y1={224} x2={titleW} y2={224} stroke={th.border} />

              {/* Compliance Status */}
              <text x={12} y={246} fill={th.textSub} fontSize={8.5 * titleFontScale} fontWeight="bold">DESIGN CHECK (วสท. 2564):</text>
              <g transform="translate(12, 262)">
                {analysis.summary.overallPass ? (
                  <g>
                    <CheckCircle2 width={14} height={14} color={th.ok} />
                    <text x={18} y={11} fill={th.ok} fontSize={10 * titleFontScale} fontWeight="bold">
                      PASS ({analysis.summary.passedCircuits}/{analysis.summary.totalCircuits})
                    </text>
                  </g>
                ) : (
                  <g>
                    <AlertTriangle width={14} height={14} color={th.fail} />
                    <text x={18} y={11} fill={th.fail} fontSize={10 * titleFontScale} fontWeight="bold">
                      FAIL ({analysis.summary.failedCircuits} circuits)
                    </text>
                  </g>
                )}
              </g>
              <text x={12} y={294} fill={th.textSub} fontSize={8.5 * titleFontScale}>
                Max ΣVD: {analysis.summary.maxCumVdPercent.toFixed(2)}% (≤ 5%)
              </text>
              <text x={12} y={310} fill={th.textSub} fontSize={8.5 * titleFontScale}>
                Total Load: {analysis.summary.totalLoadKva.toFixed(1)} kVA
              </text>
              <line x1={0} y1={Math.max(340, titleH - 254)} x2={titleW} y2={Math.max(340, titleH - 254)} stroke={th.border} />

              {/* Drawing Title */}
              <text x={12} y={Math.max(362, titleH - 232)} fill={th.textSub} fontSize={8.5 * titleFontScale} fontWeight="bold">DRAWING TITLE :</text>
              <text x={12} y={Math.max(382, titleH - 212)} fill={th.textMain} fontSize={10 * titleFontScale} fontWeight="bold">
                SINGLE LINE DIAGRAM
              </text>
              <text x={12} y={Math.max(398, titleH - 196)} fill={th.textSub} fontSize={8.5 * titleFontScale}>
                POWER DISTRIBUTION SYSTEM
              </text>
              <line x1={0} y1={Math.max(425, titleH - 169)} x2={titleW} y2={Math.max(425, titleH - 169)} stroke={th.border} />

              {/* Drawing No */}
              <text x={12} y={Math.max(446, titleH - 148)} fill={th.textSub} fontSize={8.5 * titleFontScale} fontWeight="bold">DRAWING NO. :</text>
              <text x={12} y={Math.max(466, titleH - 128)} fill={th.accent} fontSize={12 * titleFontScale} fontWeight="bold">
                {meta.docNo}
              </text>
              <line x1={0} y1={Math.max(485, titleH - 109)} x2={titleW} y2={Math.max(485, titleH - 109)} stroke={th.border} />

              {/* Rev / Date / Scale */}
              <text x={12} y={Math.max(506, titleH - 88)} fill={th.textSub} fontSize={8.5 * titleFontScale}>REV : {meta.rev}</text>
              <text x={Math.round(titleW * 0.5)} y={Math.max(506, titleH - 88)} fill={th.textSub} fontSize={8.5 * titleFontScale}>SCALE : NTS</text>
              <text x={12} y={Math.max(526, titleH - 68)} fill={th.textSub} fontSize={8.5 * titleFontScale}>DATE : {meta.date}</text>
            </g>

            {/* Left-edge Resize Handle for Title Box Width */}
            {!printScope && selectedTitleBlock && (
              <rect
                x={-5}
                y={titleH / 2 - 22}
                width={10}
                height={44}
                rx={3}
                fill={th.accent}
                stroke="#fff"
                strokeWidth={1.2}
                className="cursor-ew-resize"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  const pt = toCanvasCoords(e.clientX, e.clientY);
                  setResizingTitle({
                    mode: 'titleW',
                    startX: pt.x,
                    startY: pt.y,
                    origFrameW: frameW,
                    origFrameH: frameH,
                    origTitleW: titleW,
                  });
                }}
              />
            )}
          </g>
          )}

          {/* Outer Frame Resize Handles when Title Box / Frame is selected */}
          {!printScope && selectedTitleBlock && (
            <g>
              <rect
                x={frameW - 5}
                y={frameH / 2 - 22}
                width={10}
                height={44}
                rx={3}
                fill={th.accent}
                stroke="#fff"
                strokeWidth={1.2}
                className="cursor-ew-resize"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  const pt = toCanvasCoords(e.clientX, e.clientY);
                  setResizingTitle({
                    mode: 'frameW',
                    startX: pt.x,
                    startY: pt.y,
                    origFrameW: frameW,
                    origFrameH: frameH,
                    origTitleW: titleW,
                  });
                }}
              />
              <rect
                x={frameW / 2 - 22}
                y={frameH - 5}
                width={44}
                height={10}
                rx={3}
                fill={th.accent}
                stroke="#fff"
                strokeWidth={1.2}
                className="cursor-ns-resize"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  const pt = toCanvasCoords(e.clientX, e.clientY);
                  setResizingTitle({
                    mode: 'frameH',
                    startX: pt.x,
                    startY: pt.y,
                    origFrameW: frameW,
                    origFrameH: frameH,
                    origTitleW: titleW,
                  });
                }}
              />
              <rect
                x={frameW - 7}
                y={frameH - 7}
                width={14}
                height={14}
                rx={3}
                fill={th.accent}
                stroke="#fff"
                strokeWidth={1.2}
                className="cursor-nwse-resize"
                onMouseDown={(e) => {
                  e.stopPropagation();
                  const pt = toCanvasCoords(e.clientX, e.clientY);
                  setResizingTitle({
                    mode: 'frameSE',
                    startX: pt.x,
                    startY: pt.y,
                    origFrameW: frameW,
                    origFrameH: frameH,
                    origTitleW: titleW,
                  });
                }}
              />
            </g>
          )}
        </g>
      </svg>
    </div>
  );
};
