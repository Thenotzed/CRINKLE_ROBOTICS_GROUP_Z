export type SpringState<K extends string> = {
  p: Record<K, number>;
  v: Record<K, number>;
};

export type SpringOptions<K extends string> = {
  response?: number;
  damping?: number;
  velocity?: Partial<Record<K, number>> | null;
};

export type SpringController<K extends string> = {
  to: (
    target: Partial<Record<K, number>>,
    o?: SpringOptions<K>,
    done?: () => void
  ) => void;
  stop: () => void;
};

export function prefersReducedMotion(): boolean {
  if (typeof window === "undefined") return false;
  return window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Critically damped by default, velocity-aware, interruptible spring engine */
export function createSpring<K extends string>(
  obj: SpringState<K>,
  onFrame: () => void
): SpringController<K> {
  let raf = 0;

  return {
    to(target, o = {}, done) {
      cancelAnimationFrame(raf);
      const response = o.response || 0.4;
      const damping = o.damping ?? 1;

      if (o.velocity) {
        for (const k in o.velocity) {
          const val = o.velocity[k];
          if (typeof val === "number") obj.v[k] = val;
        }
      }

      if (prefersReducedMotion()) {
        for (const k in target) {
          const val = target[k];
          if (typeof val === "number") {
            obj.p[k] = val;
            obj.v[k] = 0;
          }
        }
        onFrame();
        done?.();
        return;
      }

      const K = ((2 * Math.PI) / response) ** 2;
      const C = (4 * Math.PI * damping) / response;
      let last = performance.now();

      const step = (now: number) => {
        const dt = Math.min(0.034, (now - last) / 1000);
        last = now;
        let rest = true;

        for (const k in target) {
          const tgt = target[k];
          if (typeof tgt !== "number") continue;
          for (let i = 0; i < 4; i++) {
            const h = dt / 4;
            const a = -K * (obj.p[k] - tgt) - C * obj.v[k];
            obj.v[k] += a * h;
            obj.p[k] += obj.v[k] * h;
          }
          const tol = Math.max(1, Math.abs(tgt)) * 1e-3;
          if (
            Math.abs(obj.v[k]) > tol * 6 ||
            Math.abs(obj.p[k] - tgt) > tol
          ) {
            rest = false;
          }
        }

        if (rest) {
          for (const k in target) {
            const tgt = target[k];
            if (typeof tgt === "number") {
              obj.p[k] = tgt;
              obj.v[k] = 0;
            }
          }
        }

        onFrame();
        if (rest) {
          done?.();
          return;
        }
        raf = requestAnimationFrame(step);
      };

      raf = requestAnimationFrame(step);
    },

    stop() {
      cancelAnimationFrame(raf);
    },
  };
}

export const project = (v: number, d = 0.998) => (v / 1000) * (d / (1 - d));

export const rubber = (o: number, dim: number, c = 0.55) =>
  (o * dim * c) / (dim + c * Math.abs(o));

export function velo(h: Array<[number, number]>): number {
  if (h.length < 2) return 0;
  const a = h[0];
  const b = h[h.length - 1];
  const dt = (b[0] - a[0]) / 1000;
  return dt > 0 ? (b[1] - a[1]) / dt : 0;
}
