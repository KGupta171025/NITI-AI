import { create } from "zustand";
import { SCHEMES_DATABASE } from "@/lib/schemesData";
import { SchemeDetail } from "@niti-ai/types";

export interface LiveSchemeBulletin {
  id: string;
  title: string;
  summary: string;
  source: string;
  url: string;
  fetchedAt: string;
}

interface SchemesState {
  schemes: SchemeDetail[];
  bulletins: LiveSchemeBulletin[];
  lastSyncedAt: string | null;
  isSyncing: boolean;
  syncError: string | null;
  setSchemes: (schemes: SchemeDetail[]) => void;
  mergeSchemes: (incoming: SchemeDetail[]) => number;
  setBulletins: (bulletins: LiveSchemeBulletin[]) => void;
  setSyncing: (isSyncing: boolean) => void;
  setLastSyncedAt: (iso: string) => void;
  setSyncError: (err: string | null) => void;
}

const STORAGE_KEY = "niti_live_schemes_cache_v2";

function loadCachedState(): {
  schemes: SchemeDetail[];
  bulletins: LiveSchemeBulletin[];
  lastSyncedAt: string | null;
} {
  if (typeof window === "undefined") {
    return { schemes: SCHEMES_DATABASE, bulletins: [], lastSyncedAt: null };
  }
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      return { schemes: SCHEMES_DATABASE, bulletins: [], lastSyncedAt: null };
    }
    const parsed = JSON.parse(raw) as {
      schemes?: SchemeDetail[];
      bulletins?: LiveSchemeBulletin[];
      lastSyncedAt?: string | null;
    };
    if (Array.isArray(parsed.schemes) && parsed.schemes.length >= SCHEMES_DATABASE.length) {
      return {
        schemes: parsed.schemes,
        bulletins: Array.isArray(parsed.bulletins) ? parsed.bulletins : [],
        lastSyncedAt: parsed.lastSyncedAt || null,
      };
    }
  } catch {
    // ignore corrupt localStorage
  }
  return { schemes: SCHEMES_DATABASE, bulletins: [], lastSyncedAt: null };
}

function persistState(schemes: SchemeDetail[], bulletins: LiveSchemeBulletin[], lastSyncedAt: string | null) {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ schemes, bulletins, lastSyncedAt })
    );
  } catch {
    // ignore quota errors
  }
}

const initial = loadCachedState();

export const useSchemesStore = create<SchemesState>((set, get) => ({
  schemes: initial.schemes,
  bulletins: initial.bulletins,
  lastSyncedAt: initial.lastSyncedAt,
  isSyncing: false,
  syncError: null,

  setSchemes: (schemes) => {
    const { bulletins, lastSyncedAt } = get();
    persistState(schemes, bulletins, lastSyncedAt);
    set({ schemes });
  },

  mergeSchemes: (incoming) => {
    const current = get().schemes;
    const byId = new Map<string, SchemeDetail>();
    for (const s of current) {
      byId.set(s.id, s);
    }

    let addedOrUpdated = 0;
    for (const item of incoming) {
      const existing = byId.get(item.id);
      if (!existing || existing.version !== item.version || existing.lastVerifiedAt !== item.lastVerifiedAt) {
        addedOrUpdated++;
      }
      byId.set(item.id, { ...existing, ...item, isRealtimeVerified: true });
    }

    const merged = Array.from(byId.values());
    const { bulletins, lastSyncedAt } = get();
    persistState(merged, bulletins, lastSyncedAt);
    set({ schemes: merged });
    return addedOrUpdated;
  },

  setBulletins: (bulletins) => {
    const { schemes, lastSyncedAt } = get();
    persistState(schemes, bulletins, lastSyncedAt);
    set({ bulletins });
  },

  setSyncing: (isSyncing) => set({ isSyncing }),

  setLastSyncedAt: (iso) => {
    const { schemes, bulletins } = get();
    persistState(schemes, bulletins, iso);
    set({ lastSyncedAt: iso, syncError: null });
  },

  setSyncError: (syncError) => set({ syncError }),
}));
