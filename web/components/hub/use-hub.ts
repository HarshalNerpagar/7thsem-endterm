"use client";

import { useSyncExternalStore } from "react";

import { emptyHub, emptyLegacy, type HubState, type LegacyProgress } from "@/lib/progress/keys";
import { useHydrated, useProgress } from "@/lib/progress/store";

const EMPTY_HUB = emptyHub();
const EMPTY_LEGACY = emptyLegacy();

/** Progress for one subject. Empty until storage is read, so prerendered markup matches. */
export function useHub(subject: string): { hydrated: boolean; hub: HubState; legacy: LegacyProgress } {
  const hydrated = useHydrated();
  const hub = useProgress((s) => s.hubs[subject]);
  const legacy = useProgress((s) => s.legacy);
  return hydrated ? { hydrated, hub: hub ?? EMPTY_HUB, legacy } : { hydrated, hub: EMPTY_HUB, legacy: EMPTY_LEGACY };
}

const noop = () => () => {};

/** False on the server and during hydration, true after mount. */
export function useMounted(): boolean {
  return useSyncExternalStore(noop, () => true, () => false);
}
