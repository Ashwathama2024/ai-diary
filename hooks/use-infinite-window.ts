import { useCallback, useEffect, useMemo, useState } from "react";

type InfiniteWindow<T> = {
  /** The currently-revealed slice of items. */
  visible: T[];
  /** True while more items remain beyond the window. */
  hasMore: boolean;
  /** Grow the window by one page — wire to FlatList onEndReached. */
  onEndReached: () => void;
  /** Collapse back to the first page. */
  reset: () => void;
};

/**
 * Client-side windowing for in-memory lists (notes/tasks live in AsyncStorage).
 * Reveals `pageSize` items at a time for smooth "infinite scroll" rendering and
 * resets whenever `resetKey` changes (filter / search / sort).
 */
export function useInfiniteWindow<T>(
  items: T[],
  pageSize = 20,
  resetKey?: unknown,
): InfiniteWindow<T> {
  const [count, setCount] = useState(pageSize);

  useEffect(() => {
    setCount(pageSize);
  }, [resetKey, pageSize]);

  const visible = useMemo(() => items.slice(0, count), [items, count]);
  const hasMore = count < items.length;

  const onEndReached = useCallback(() => {
    setCount((c) => (c < items.length ? c + pageSize : c));
  }, [items.length, pageSize]);

  const reset = useCallback(() => setCount(pageSize), [pageSize]);

  return { visible, hasMore, onEndReached, reset };
}
