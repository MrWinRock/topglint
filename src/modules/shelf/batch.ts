import type { ShelfItem } from "../../ipc/shelf";

type Reference = Pick<ShelfItem, "id" | "path">;

/** A missing member cancels the whole drag. Keep the selection for retry. */
export function dragPaths(batch: Reference[], available: Reference[]) {
  const paths = new Set<string>();
  for (const { id, path } of batch) {
    if (!available.some(item => item.id === id && item.path === path)) return null;
    paths.add(path);
  }
  return [...paths];
}
