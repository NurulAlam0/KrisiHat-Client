"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { publicApiRequest } from "@/lib/api-client";
import {
  extractHomeBatches,
  HOME_BATCHES_PATH,
  readBatchTotal,
} from "./batch-display";
import type { HomeBatch } from "./types";

export type HomeBatchesState =
  | { readonly status: "loading" }
  | { readonly status: "error" }
  | {
      readonly status: "success";
      readonly batches: readonly HomeBatch[];
      readonly total: number;
    };

interface HomeBatchesContextValue {
  readonly state: HomeBatchesState;
  readonly retry: () => void;
}

const HomeBatchesContext = createContext<HomeBatchesContextValue | null>(null);

function isAbortError(error: unknown): boolean {
  return error instanceof DOMException && error.name === "AbortError";
}

/**
 * Fetches the homepage harvest batches once from the public
 * `GET /api/batches?limit=6` endpoint so the hero snapshot and the harvest
 * grid share one request and one honest loading/error/empty state.
 */
export function HomeBatchesProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<HomeBatchesState>({ status: "loading" });
  const [requestKey, setRequestKey] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      try {
        const payload = await publicApiRequest<unknown>(HOME_BATCHES_PATH, {
          signal: controller.signal,
        });
        if (!active) return;
        const batches = extractHomeBatches(payload);
        if (batches === null) {
          setState({ status: "error" });
          return;
        }
        const total = readBatchTotal(payload, batches.length) ?? batches.length;
        setState({ status: "success", batches, total });
      } catch (error) {
        if (!active || isAbortError(error)) return;
        setState({ status: "error" });
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [requestKey]);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setRequestKey((key) => key + 1);
  }, []);

  const value = useMemo<HomeBatchesContextValue>(
    () => ({ state, retry }),
    [state, retry],
  );

  return (
    <HomeBatchesContext.Provider value={value}>
      {children}
    </HomeBatchesContext.Provider>
  );
}

export function useHomeBatches(): HomeBatchesContextValue {
  const context = useContext(HomeBatchesContext);
  if (context === null) {
    throw new Error("useHomeBatches must be used within HomeBatchesProvider.");
  }
  return context;
}
