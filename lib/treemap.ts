/** Squarified treemap (Bruls, Huizing & van Wijk): rectangles whose areas are proportional to values. */
export type Rect = { x: number; y: number; w: number; h: number };

export function squarify<T extends { value: number }>(items: T[], box: Rect): (T & Rect)[] {
  const total = items.reduce((a, i) => a + Math.max(0, i.value), 0);
  if (!total) return [];
  const scale = (box.w * box.h) / total;
  const queue = [...items].filter((i) => i.value > 0).sort((a, b) => b.value - a.value).map((i) => ({ item: i, area: i.value * scale }));
  const out: (T & Rect)[] = [];
  let { x, y, w, h } = box;

  const worst = (row: { area: number }[], side: number) => {
    const s = row.reduce((a, r) => a + r.area, 0);
    const max = Math.max(...row.map((r) => r.area));
    const min = Math.min(...row.map((r) => r.area));
    return Math.max((side * side * max) / (s * s), (s * s) / (side * side * min));
  };

  while (queue.length) {
    const side = Math.min(w, h);
    const row = [queue.shift()!];
    while (queue.length && worst([...row, queue[0]], side) <= worst(row, side)) row.push(queue.shift()!);
    const s = row.reduce((a, r) => a + r.area, 0);
    if (w >= h) {
      // lay the row as a column on the left
      const cw = s / h;
      let cy = y;
      for (const r of row) {
        const rh = r.area / cw;
        out.push({ ...r.item, x, y: cy, w: cw, h: rh });
        cy += rh;
      }
      x += cw;
      w -= cw;
    } else {
      const rh = s / w;
      let cx = x;
      for (const r of row) {
        const rw = r.area / rh;
        out.push({ ...r.item, x: cx, y, w: rw, h: rh });
        cx += rw;
      }
      y += rh;
      h -= rh;
    }
  }
  return out;
}
