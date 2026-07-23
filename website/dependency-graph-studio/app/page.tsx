"use client";

import {
  Background,
  Controls,
  Handle,
  MarkerType,
  MiniMap,
  Position,
  ReactFlow,
  type Edge,
  type Node,
  type NodeProps,
} from "@xyflow/react";
import "@xyflow/react/dist/style.css";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  auditBreakdown,
  edgeFocusState,
  nodeFocusState,
  shortestPath,
  topologicalRanks,
  type AuditBreakdown,
} from "./graph-model.mjs";

type CoarseNode = {
  id: string;
  name: string;
  name_zh: string;
  kind: string;
  statement: string;
  role: string;
  book_anchors: string[];
  dependency_basis: string;
};
type GraphEdge = { from: string; to: string; reason?: string };
type CoarseGraph = { nodes: CoarseNode[]; edges: GraphEdge[] };
type Module = {
  id: string;
  name: string;
  name_zh: string;
  coarse: string[];
  book_units: string[];
  book_sections: string[];
  purpose: string;
};
type ModuleGraph = { modules: Module[]; edges: { from: string; to: string; reason: string }[] };
type AuditFinding = { topic: string; status: string; note?: string };
type Audit = { module: string; audit_status: string; mathlib_commit: string; findings: AuditFinding[]; summary?: string };
type FineGraph = { source_nodes: unknown[]; support_nodes: unknown[]; edges: unknown[] };
type Snapshot = {
  coarse: CoarseGraph;
  medium: ModuleGraph;
  mapping: { mappings: { module: string }[] };
  audits: Audit[];
  fine: Record<string, FineGraph>;
};
type View = "overview" | "modules" | "mathlib";
type FocusMode = "both" | "incoming" | "outgoing" | "path";
type StatusKey = "exact" | "sourceAvailable" | "foundations" | "partial" | "auditedGap" | "projectLocal" | "unaudited";
type FocusState = "normal" | "selected" | "prerequisite" | "dependent" | "path" | "unrelated";

type BlueprintNodeData = {
  itemId: string;
  title: string;
  english: string;
  anchor: string;
  status: StatusKey;
  statusLabel: string;
  breakdown: AuditBreakdown;
  incoming: number;
  outgoing: number;
  focus: FocusState;
  onActivate: (id: string) => void;
};
type BlueprintFlowNode = Node<BlueprintNodeData, "blueprint">;
type LaneData = { title: string; subtitle: string; lane: number };
type LaneFlowNode = Node<LaneData, "lane">;

const laneNames = ["基础几何", "Ricci 流", "Perelman 理论与极限", "手术", "有限时间消灭", "拓扑与主定理"];
const laneSubtitles = ["Ch. 1–2", "Ch. 3–5", "Ch. 6–11", "Ch. 12–17", "Ch. 18–19", "Introduction · Appendix"];
const statusOrder: StatusKey[] = ["exact", "sourceAvailable", "foundations", "partial", "auditedGap", "projectLocal", "unaudited"];
const statusMeta: Record<StatusKey, { label: string; color: string; short: string }> = {
  exact: { label: "已编译对应", short: "已编译", color: "#227657" },
  sourceAvailable: { label: "源码已有", short: "源码已有", color: "#14806a" },
  foundations: { label: "基础可用", short: "基础可用", color: "#478d82" },
  partial: { label: "部分覆盖", short: "部分覆盖", color: "#ad741d" },
  auditedGap: { label: "审计后缺失", short: "审计缺失", color: "#b94335" },
  projectLocal: { label: "项目已有", short: "项目已有", color: "#765594" },
  unaudited: { label: "尚未审计", short: "未审计", color: "#78838a" },
};
const emptyBreakdown = (): AuditBreakdown => ({ exact: 0, sourceAvailable: 0, foundations: 0, partial: 0, auditedGap: 0, projectLocal: 0, unaudited: 0 });
const sumBreakdowns = (items: AuditBreakdown[]) => items.reduce((total, item) => {
  for (const key of statusOrder) total[key] += item[key];
  return total;
}, emptyBreakdown());

function aggregateStatus(breakdown: AuditBreakdown): StatusKey {
  const total = statusOrder.reduce((sum, key) => sum + breakdown[key], 0);
  if (!total || breakdown.unaudited === total) return "unaudited";
  if (breakdown.exact === total) return "exact";
  if (breakdown.projectLocal === total) return "projectLocal";
  if (breakdown.auditedGap === total) return "auditedGap";
  if (breakdown.sourceAvailable + breakdown.foundations === total) return "sourceAvailable";
  return "partial";
}

const laneFor = (id: string) => {
  const n = Number(id.slice(1));
  if (n <= 3) return 0;
  if (n <= 7) return 1;
  if (n <= 15) return 2;
  if (n <= 24) return 3;
  if (n <= 30 || n === 34) return 4;
  return 5;
};

function StatusStrip({ breakdown }: { breakdown: AuditBreakdown }) {
  const total = statusOrder.reduce((sum, key) => sum + breakdown[key], 0) || 1;
  return <span className="status-strip" aria-hidden="true">{statusOrder.map((key) => breakdown[key] > 0 && <i key={key} style={{ width: `${(breakdown[key] / total) * 100}%`, background: statusMeta[key].color }} />)}</span>;
}

function BlueprintCard({ data }: NodeProps<BlueprintFlowNode>) {
  const meta = statusMeta[data.status];
  return (
    <article className={`blueprint-card focus-${data.focus}`} style={{ "--status-color": meta.color } as React.CSSProperties} role="button" tabIndex={0} onKeyDown={(event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); data.onActivate(data.itemId); } }} aria-label={`${data.itemId} ${data.title}，${meta.label}，${data.incoming} 个直接前提，${data.outgoing} 个直接后继`}>
      <Handle type="target" position={Position.Left} />
      <div className="card-meta"><span className="status-dot" /><strong>{data.itemId}</strong><span className="status-label">{data.statusLabel}</span></div>
      <h3>{data.title}</h3>
      <p>{data.english}</p>
      <small>{data.anchor}</small>
      <div className="card-relations"><span>前提 {data.incoming}</span><span>后继 {data.outgoing}</span></div>
      <StatusStrip breakdown={data.breakdown} />
      <Handle type="source" position={Position.Right} />
    </article>
  );
}

function LaneNode({ data }: NodeProps<LaneFlowNode>) {
  return <section className={`lane-node lane-${data.lane}`}><h3>{data.title}</h3><p>{data.subtitle}</p></section>;
}

const nodeTypes = { blueprint: BlueprintCard, lane: LaneNode };

function Stat({ value, label }: { value: string | number; label: string }) {
  return <div className="stat"><strong>{value}</strong><span>{label}</span></div>;
}

export default function Home() {
  const [data, setData] = useState<Snapshot | null>(null);
  const [view, setView] = useState<View>("overview");
  const [selected, setSelected] = useState<string | null>(null);
  const [focusMode, setFocusMode] = useState<FocusMode>("both");
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    Promise.all([
      fetch("/snapshots/coarse_graph.json").then((r) => r.json()),
      fetch("/snapshots/medium_modules.json").then((r) => r.json()),
      fetch("/snapshots/fine_statement_module_map.json").then((r) => r.json()),
      fetch("/snapshots/mathlib/M01.json").then((r) => r.json()),
      fetch("/snapshots/mathlib/M02.json").then((r) => r.json()),
      fetch("/snapshots/fine/M01.json").then((r) => r.json()),
      fetch("/snapshots/fine/M02.json").then((r) => r.json()),
    ])
      .then(([coarse, medium, mapping, m01, m02, fineM01, fineM02]) => setData({ coarse, medium, mapping, audits: [m01, m02], fine: { M01: fineM01, M02: fineM02 } }))
      .catch(() => setError("无法读取研究数据快照。请先执行 npm run data:import。"));
  }, []);

  const moduleStatementCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const row of data?.mapping.mappings ?? []) counts.set(row.module, (counts.get(row.module) ?? 0) + 1);
    return counts;
  }, [data]);

  const moduleBreakdowns = useMemo(() => {
    const result = new Map<string, AuditBreakdown>();
    if (!data) return result;
    const auditMap = new Map(data.audits.map((audit) => [audit.module, audit]));
    for (const workModule of data.medium.modules) {
      const audit = auditMap.get(workModule.id);
      const breakdown = audit ? auditBreakdown(audit.findings) : { ...emptyBreakdown(), unaudited: Math.max(moduleStatementCounts.get(workModule.id) ?? 1, 1) };
      result.set(workModule.id, breakdown);
    }
    return result;
  }, [data, moduleStatementCounts]);

  const graphSource = useMemo(() => {
    if (!data || view === "mathlib") return null;
    if (view === "overview") return { items: data.coarse.nodes, edges: data.coarse.edges, target: "C00" };
    return { items: data.medium.modules, edges: data.medium.edges, target: "M33" };
  }, [data, view]);

  const selectedPath = useMemo(() => selected && graphSource ? shortestPath(selected, graphSource.target, graphSource.edges) : [], [graphSource, selected]);

  const getBreakdown = useCallback((id: string) => {
    if (!data) return { ...emptyBreakdown(), unaudited: 1 };
    if (view === "modules") return moduleBreakdowns.get(id) ?? { ...emptyBreakdown(), unaudited: 1 };
    const related = data.medium.modules.filter((module) => module.coarse.includes(id));
    return related.length ? sumBreakdowns(related.map((module) => moduleBreakdowns.get(module.id) ?? { ...emptyBreakdown(), unaudited: 1 })) : { ...emptyBreakdown(), unaudited: 1 };
  }, [data, moduleBreakdowns, view]);

  const effectiveNodeFocus = useCallback((id: string, edges: GraphEdge[]): FocusState => {
    if (!selected) return "normal";
    if (id === selected) return "selected";
    if (focusMode === "path") return selectedPath.includes(id) ? "path" : "unrelated";
    const state = nodeFocusState(id, selected, edges);
    if (focusMode === "incoming" && state === "dependent") return "unrelated";
    if (focusMode === "outgoing" && state === "prerequisite") return "unrelated";
    return state;
  }, [focusMode, selected, selectedPath]);

  const graph = useMemo(() => {
    if (!data || !graphSource) return { nodes: [] as Node[], edges: [] as Edge[] };
    const depEdges = graphSource.edges;
    const incomingCount = (id: string) => depEdges.filter((edge) => edge.to === id).length;
    const outgoingCount = (id: string) => depEdges.filter((edge) => edge.from === id).length;
    let nodes: Array<BlueprintFlowNode | LaneFlowNode> = [];

    if (view === "overview") {
      const coarseItems = data.coarse.nodes;
      const ranks = topologicalRanks(coarseItems.map((item) => item.id), depEdges);
      const rows = new Map<number, number>();
      nodes = coarseItems.map((item) => {
        const rank = ranks[item.id];
        const row = rows.get(rank) ?? 0;
        rows.set(rank, row + 1);
        const breakdown = getBreakdown(item.id);
        const status = aggregateStatus(breakdown);
        return {
          id: item.id,
          type: "blueprint",
          position: { x: 38 + rank * 292, y: 70 + row * 158 },
          data: {
            itemId: item.id, title: item.name_zh, english: item.name,
            anchor: item.book_anchors[0] ?? item.kind.replaceAll("_", " "),
            status, statusLabel: statusMeta[status].short, breakdown,
            incoming: incomingCount(item.id), outgoing: outgoingCount(item.id),
            focus: effectiveNodeFocus(item.id, depEdges),
            onActivate: (id) => { setSelected(id); setFocusMode("both"); },
          },
        };
      });
    } else {
      const buckets = Array.from({ length: laneNames.length }, () => 0);
      const laneHeight = 1180;
      const laneNodes: LaneFlowNode[] = laneNames.map((title, lane) => ({
        id: `_lane-${lane}`, type: "lane", position: { x: lane * 282, y: 0 },
        data: { title, subtitle: laneSubtitles[lane], lane },
        selectable: false, draggable: false, connectable: false, focusable: false,
        style: { width: 270, height: laneHeight, zIndex: -1 },
      }));
      const moduleNodes: BlueprintFlowNode[] = data.medium.modules.map((item) => {
        const lane = laneFor(item.id);
        const row = buckets[lane]++;
        const breakdown = getBreakdown(item.id);
        const status = aggregateStatus(breakdown);
        return {
          id: item.id, type: "blueprint", position: { x: lane * 282 + 17, y: 94 + row * 132 },
          data: {
            itemId: item.id, title: item.name_zh, english: item.name,
            anchor: item.book_sections.join(" · "), status, statusLabel: statusMeta[status].short,
            breakdown, incoming: incomingCount(item.id), outgoing: outgoingCount(item.id),
            focus: effectiveNodeFocus(item.id, depEdges),
            onActivate: (id) => { setSelected(id); setFocusMode("both"); },
          },
        };
      });
      nodes = [...laneNodes, ...moduleNodes];
    }

    const pathPairs = new Set(selectedPath.slice(0, -1).map((id, index) => `${id}->${selectedPath[index + 1]}`));
    const edges: Edge[] = depEdges.map((edge, index) => {
      let state = edgeFocusState(edge, selected);
      if (focusMode === "path") state = pathPairs.has(`${edge.from}->${edge.to}`) ? "outgoing" : "unrelated";
      if (focusMode === "incoming" && state === "outgoing") state = "unrelated";
      if (focusMode === "outgoing" && state === "incoming") state = "unrelated";
      const palette = state === "incoming" ? { color: "#255d82", width: 2.4, opacity: 1 } : state === "outgoing" ? { color: "#ae6330", width: 2.4, opacity: 1 } : state === "unrelated" && selected ? { color: "#bcb9b0", width: 1, opacity: 0.11 } : { color: "#aaa79e", width: 1.1, opacity: 0.62 };
      return {
        id: `edge-${index}`, source: edge.from, target: edge.to, type: "smoothstep",
        style: { stroke: palette.color, strokeWidth: palette.width, opacity: palette.opacity },
        markerEnd: { type: MarkerType.ArrowClosed, color: palette.color, width: 14, height: 14 },
        zIndex: state === "incoming" || state === "outgoing" ? 4 : 0,
      };
    });
    return { nodes, edges };
  }, [data, effectiveNodeFocus, focusMode, getBreakdown, graphSource, selected, selectedPath, view]);

  const selectedDetails = useMemo(() => {
    if (!data || !graphSource || !selected) return null;
    const incomingEdges = graphSource.edges.filter((edge) => edge.to === selected);
    const outgoingEdges = graphSource.edges.filter((edge) => edge.from === selected);
    if (view === "overview") {
      const item = data.coarse.nodes.find((node) => node.id === selected);
      if (!item) return null;
      return { title: `${item.id} · ${item.name_zh}`, subtitle: item.name, text: item.role, statement: item.statement, anchors: item.book_anchors, incomingEdges, outgoingEdges, fine: undefined };
    }
    const item = data.medium.modules.find((module) => module.id === selected);
    if (!item) return null;
    return { title: `${item.id} · ${item.name_zh}`, subtitle: item.name, text: item.purpose, statement: `${moduleStatementCounts.get(item.id) ?? 0} 条已映射的原书编号陈述`, anchors: [...item.book_units, ...item.book_sections], incomingEdges, outgoingEdges, fine: data.fine[item.id] };
  }, [data, graphSource, moduleStatementCounts, selected, view]);

  const graphItemName = (id: string) => {
    if (!data) return id;
    return view === "overview" ? data.coarse.nodes.find((item) => item.id === id)?.name_zh ?? id : data.medium.modules.find((item) => item.id === id)?.name_zh ?? id;
  };

  if (error) return <main className="shell"><p className="error">{error}</p></main>;
  if (!data) return <main className="shell"><div className="loading">正在载入 Morgan–Tian Blueprint 数据…</div></main>;

  const auditFindings = data.audits.flatMap((audit) => audit.findings.map((finding) => ({ ...finding, module: audit.module })));
  const mobileSelected = selected ?? graphSource?.target ?? "";
  const mobileIncoming = graphSource?.edges.filter((edge) => edge.to === mobileSelected) ?? [];
  const mobileOutgoing = graphSource?.edges.filter((edge) => edge.from === mobileSelected) ?? [];

  return (
    <main className="shell">
      <header className="topbar">
        <a className="brand" href="#top"><span>MT</span> Poincaré Blueprint</a>
        <nav aria-label="主导航">
          <button className={view === "overview" ? "active" : ""} onClick={() => { setView("overview"); setSelected(null); setFocusMode("both"); }}>证明总览</button>
          <button className={view === "modules" ? "active" : ""} onClick={() => { setView("modules"); setSelected(null); setFocusMode("both"); }}>模块图</button>
          <button className={view === "mathlib" ? "active" : ""} onClick={() => { setView("mathlib"); setSelected(null); }}>Mathlib 覆盖</button>
        </nav>
        <span className="source">Morgan–Tian · 2007 · research snapshot</span>
      </header>

      <section className="intro" id="top">
        <p className="eyebrow">DEPENDENCY GRAPH STUDIO · EVIDENCE-AWARE</p>
        <h1>庞加莱猜想的形式化依赖地图</h1>
        <p>从 Morgan–Tian 的证明主干进入可并行开发的数学模块。箭头始终表示“前提 → 依赖它的结论”；节点颜色只表示 Mathlib 支持证据，数学领域由泳道表达。</p>
        <div className="stats"><Stat value="17" label="粗粒度证明节点" /><Stat value="35" label="中粒度工作模块" /><Stat value="683" label="原书编号陈述已映射" /><Stat value="0" label="已验证的有向环" /></div>
      </section>

      {view === "mathlib" ? (
        <section className="coverage" aria-labelledby="coverage-title">
          <div className="section-heading"><div><p className="eyebrow">FORMALIZATION READINESS</p><h2 id="coverage-title">Mathlib 覆盖：证据，而非猜测</h2></div><p>M01、M02 已在固定 commit 做源码审计，但尚未通过项目中的 Lean import 编译，因此不标为“已编译对应”。其它模块统一保持“尚未审计”。</p></div>
          <StatusLegend />
          <div className="audit-grid">
            {data.audits.map((audit) => <article className="audit-card" key={audit.module}><p className="audit-id">{audit.module} · pinned {audit.mathlib_commit.slice(0, 8)}</p><h3>{audit.module === "M01" ? "光滑与黎曼结构" : "比较几何、体积与单射半径"}</h3><p>{audit.audit_status.replaceAll("_", " ")}</p><ul>{audit.findings.map((finding) => <li key={finding.topic}><span className={`audit-status status-${aggregateStatus(auditBreakdown([finding]))}`}>{statusMeta[aggregateStatus(auditBreakdown([finding]))].short}</span><strong>{finding.topic}</strong><small>{finding.note}</small></li>)}</ul></article>)}
          </div>
          <p className="coverage-note">审计条目 {auditFindings.length} 项。源码审计不能替代 Lean 编译；状态升级必须留下可复现证据。</p>
        </section>
      ) : (
        <section className="graph-section" aria-labelledby="graph-title">
          <div className="section-heading"><div><p className="eyebrow">{view === "overview" ? "COARSE PROOF SPINE" : "MEDIUM-GRAIN MODULE MAP"}</p><h2 id="graph-title">{view === "overview" ? "从基础前提走向主定理" : "35 个数学模块与跨模块接口"}</h2></div><p>{view === "overview" ? "主定理位于最右端。点击任意节点，立即区分直接前提、直接后继以及通向主定理的最短路径。" : "每一列是一类数学职责；卡片颜色表示 Mathlib 证据状态。纵向滚动查看模块，横向追踪证明推进。"}</p></div>
          <StatusLegend />
          <div className="focus-toolbar" aria-label="关系聚焦控制">
            <span>{selected ? `当前：${selected}` : "点击节点开始局部追踪"}</span>
            <button className={!selected ? "active" : ""} onClick={() => setSelected(null)}>完整图</button>
            <button disabled={!selected} className={focusMode === "both" && selected ? "active" : ""} onClick={() => setFocusMode("both")}>直接前后关系</button>
            <button disabled={!selected} className={focusMode === "incoming" ? "active incoming" : ""} onClick={() => setFocusMode("incoming")}>只看前提</button>
            <button disabled={!selected} className={focusMode === "outgoing" ? "active outgoing" : ""} onClick={() => setFocusMode("outgoing")}>只看后继</button>
            <button disabled={!selected || selectedPath.length < 2} className={focusMode === "path" ? "active path" : ""} onClick={() => setFocusMode("path")}>到主定理</button>
          </div>
          <div className="workspace">
            <div className="flow-wrap">
              <ReactFlow
                nodes={graph.nodes}
                edges={graph.edges}
                nodeTypes={nodeTypes}
                onNodeClick={(_, node) => { if (!node.id.startsWith("_lane")) { setSelected(node.id); setFocusMode("both"); } }}
                onPaneClick={() => setSelected(null)}
                nodesDraggable={false}
                nodesConnectable={false}
                defaultViewport={view === "overview" ? { x: 24, y: 62, zoom: 0.78 } : { x: 18, y: 18, zoom: 0.86 }}
                minZoom={0.36}
                maxZoom={1.35}
                proOptions={{ hideAttribution: true }}
              >
                <Background color="#e4e0d7" gap={24} size={1} />
                <MiniMap pannable zoomable nodeColor={(node) => node.id.startsWith("_lane") ? "#eeeae1" : statusMeta[(node.data as BlueprintNodeData).status]?.color ?? "#78838a"} />
                <Controls showInteractive={false} />
              </ReactFlow>
            </div>
            <aside className="detail" aria-live="polite">
              {selectedDetails ? <>
                <p className="eyebrow">SELECTED NODE</p><h3>{selectedDetails.title}</h3><p className="english">{selectedDetails.subtitle}</p><p>{selectedDetails.text}</p><blockquote>{selectedDetails.statement}</blockquote>
                <div className="path-summary"><strong>通向主目标</strong><span>{selectedPath.length > 1 ? `${selectedPath.length - 1} 层 · ${selectedPath.join(" → ")}` : selected === graphSource?.target ? "当前节点就是目标" : "当前架构中没有可达路径"}</span></div>
                <RelationList title="直接前提" tone="incoming" edges={selectedDetails.incomingEdges} neighborKey="from" onSelect={setSelected} nameFor={graphItemName} />
                <RelationList title="直接后继" tone="outgoing" edges={selectedDetails.outgoingEdges} neighborKey="to" onSelect={setSelected} nameFor={graphItemName} />
                {view === "modules" && <div className="fine-status"><h4>细粒度依赖资料</h4>{selectedDetails.fine ? <p><strong>已导入审计图。</strong><br />{selectedDetails.fine.source_nodes.length} 个原书节点 · {selectedDetails.fine.support_nodes.length} 个支撑节点 · {selectedDetails.fine.edges.length} 条依赖边。</p> : <p><strong>尚未绘制局部定理依赖边。</strong><br />保留原书陈述映射与模块边界，不把“没有细图”误作不存在依赖。</p>}</div>}
                <h4>原书锚点</h4><ul>{selectedDetails.anchors.map((anchor) => <li key={anchor}>{anchor}</li>)}</ul>
              </> : <div className="detail-empty"><p className="eyebrow">FOCUS MODE</p><h3>选择任意节点</h3><p>相关前提以蓝色显示，后继以铜色显示；无关节点自动淡化。右侧会列出依赖理由、原书锚点与通向主定理的路径。</p></div>}
            </aside>
          </div>
          <div className="mobile-focus">
            <label htmlFor="mobile-node-select">选择节点</label>
            <select id="mobile-node-select" value={mobileSelected} onChange={(event) => setSelected(event.target.value)}>{graphSource?.items.map((item) => <option key={item.id} value={item.id}>{item.id} · {"name_zh" in item ? item.name_zh : item.id}</option>)}</select>
            <article className="mobile-current"><span>当前节点</span><h3>{mobileSelected} · {graphItemName(mobileSelected)}</h3><p>{mobileIncoming.length} 个直接前提 · {mobileOutgoing.length} 个直接后继</p></article>
            <div className="mobile-relations"><RelationList title="直接前提" tone="incoming" edges={mobileIncoming} neighborKey="from" onSelect={setSelected} nameFor={graphItemName} /><RelationList title="直接后继" tone="outgoing" edges={mobileOutgoing} neighborKey="to" onSelect={setSelected} nameFor={graphItemName} /></div>
          </div>
        </section>
      )}
      <footer>数据快照只读导入 · 依赖方向 prerequisite → dependent · 颜色表示 Mathlib 证据，不表示数学模块</footer>
    </main>
  );
}

function StatusLegend() {
  const visible: StatusKey[] = ["exact", "sourceAvailable", "foundations", "partial", "auditedGap", "projectLocal", "unaudited"];
  return <div className="status-legend" aria-label="Mathlib 状态图例">{visible.map((key) => <span key={key}><i style={{ background: statusMeta[key].color }} />{statusMeta[key].label}</span>)}</div>;
}

function RelationList({ title, tone, edges, neighborKey, onSelect, nameFor }: { title: string; tone: "incoming" | "outgoing"; edges: GraphEdge[]; neighborKey: "from" | "to"; onSelect: (id: string) => void; nameFor: (id: string) => string }) {
  return <section className={`relation-list relation-${tone}`}><h4>{title}<span>{edges.length}</span></h4>{edges.length ? <ul>{edges.map((edge) => { const id = edge[neighborKey]; return <li key={`${edge.from}-${edge.to}`}><button onClick={() => onSelect(id)}><strong>{id} · {nameFor(id)}</strong><small>{edge.reason ?? "直接架构依赖"}</small></button></li>; })}</ul> : <p>无直接关系</p>}</section>;
}
