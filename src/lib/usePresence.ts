"use client";

import { useEffect, useState } from "react";

/**
 * Keeps the last non-null value mounted for `exitMs` after it is cleared,
 * so overlays can play an exit animation instead of vanishing.
 *
 * - `item`: the value to render (current value, or the held one while exiting)
 * - `exiting`: true while the held value is animating out
 */
export function usePresence<T>(
  value: T | null | undefined | false,
  exitMs = 220
): { item: T | null; exiting: boolean } {
  const current = value ? (value as T) : null;
  const [held, setHeld] = useState<T | null>(current);

  // Adopt new values during render (React-recommended derived-state pattern)
  if (current !== null && current !== held) {
    setHeld(current);
  }

  const exiting = current === null && held !== null;

  useEffect(() => {
    if (!exiting) return;
    const t = window.setTimeout(() => setHeld(null), exitMs);
    return () => window.clearTimeout(t);
  }, [exiting, exitMs]);

  return { item: current ?? held, exiting };
}
