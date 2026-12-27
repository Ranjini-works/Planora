/** Lays out overlapping timed items into side-by-side columns so none is hidden behind another. */
export interface Span {
  key: string;
  start: number; // minutes from midnight
  end: number;
}

export interface Placed {
  key: string;
  column: number;
  columns: number;
}

export function layoutDay(items: ReadonlyArray<Span>): Map<string, Placed> {
  const sorted = [...items].sort((a, b) => a.start - b.start || b.end - a.end);
  const result = new Map<string, Placed>();
  let cluster: { span: Span; column: number }[] = [];
  let clusterEnd = -1;
  let columnEnds: number[] = [];

  const flush = () => {
    const cols = columnEnds.length || 1;
    for (const c of cluster) result.set(c.span.key, { key: c.span.key, column: c.column, columns: cols });
    cluster = [];
    columnEnds = [];
  };

  for (const span of sorted) {
    const end = Math.max(span.end, span.start + 15); // very short items still need room
    if (cluster.length && span.start >= clusterEnd) flush();
    let column = columnEnds.findIndex((e) => e <= span.start);
    if (column === -1) {
      column = columnEnds.length;
      columnEnds.push(end);
    } else {
      columnEnds[column] = end;
    }
    cluster.push({ span, column });
    clusterEnd = Math.max(clusterEnd, end);
  }
  if (cluster.length) flush();
  return result;
}
