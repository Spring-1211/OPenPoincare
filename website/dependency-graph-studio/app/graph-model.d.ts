export type DependencyEdge = { from: string; to: string };
export type AuditBreakdown = {
  exact: number;
  sourceAvailable: number;
  foundations: number;
  partial: number;
  auditedGap: number;
  projectLocal: number;
  unaudited: number;
};

export function auditBreakdown(findings?: { status: string }[]): AuditBreakdown;
export function nodeFocusState(id: string, selected: string | null, edges: DependencyEdge[]): "normal" | "selected" | "prerequisite" | "dependent" | "unrelated";
export function edgeFocusState(edge: DependencyEdge, selected: string | null): "normal" | "incoming" | "outgoing" | "unrelated";
export function shortestPath(start: string, target: string, edges: DependencyEdge[]): string[];
export function topologicalRanks(nodeIds: string[], edges: DependencyEdge[]): Record<string, number>;
