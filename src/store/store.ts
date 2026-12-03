import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import type {
  AcqChannel, AlimtalkTemplate, Campaign, ConnectedContent, Experiment, HistoryItem, ImportLog, Journey, Metric, Patient,
  Segment, Settings, TrackLink,
} from '../data/types';
import * as S from '../data/seed';

export interface Collections {
  experiments: Experiment[]; metrics: Metric[]; campaigns: Campaign[]; journeys: Journey[];
  templates: AlimtalkTemplate[]; contents: ConnectedContent[]; segments: Segment[];
  channels: AcqChannel[]; links: TrackLink[]; imports: ImportLog[]; extraPatients: Patient[];
}
type Key = keyof Collections;
type Item<K extends Key> = Collections[K][number];

const initial = (): Collections & { settings: Settings; patientOverrides: Record<string, Partial<Patient>> } => ({
  experiments: S.seedExperiments, metrics: S.seedMetrics, campaigns: S.seedCampaigns, journeys: S.seedJourneys,
  templates: S.seedTemplates, contents: S.seedContents, segments: S.seedSegments,
  channels: S.seedChannels, links: S.seedLinks, imports: [], extraPatients: [],
  settings: S.seedSettings, patientOverrides: {},
});

interface State extends Collections {
  settings: Settings;
  patientOverrides: Record<string, Partial<Patient>>;
  aiOpen: boolean;
  setAiOpen: (v: boolean) => void;
  upsert: <K extends Key>(k: K, item: Item<K>) => void;
  patch: <K extends Key>(k: K, id: string, p: Partial<Item<K>>, log?: string) => void;
  remove: <K extends Key>(k: K, id: string) => void;
  overridePatient: (id: string, p: Partial<Patient>) => void;
  setSettings: (p: Partial<Settings>) => void;
  reset: () => void;
}

export const useStore = create<State>()(
  persist(
    (set) => ({
      ...initial(),
      aiOpen: false,
      setAiOpen: (aiOpen) => set({ aiOpen }),
      upsert: (k, item) => set((s) => {
        const list = s[k] as { id: string }[];
        const it = item as unknown as { id: string };
        const exists = list.some((x) => x.id === it.id);
        return { [k]: exists ? list.map((x) => (x.id === it.id ? it : x)) : [it, ...list] } as Partial<State>;
      }),
      patch: (k, id, p, log) => set((s) => ({
        [k]: (s[k] as unknown as Record<string, unknown>[]).map((x) => {
          if (x.id !== id) return x;
          const next: Record<string, unknown> = { ...x, ...p, updatedAt: Date.now() };
          if (log && Array.isArray(x.history)) next.history = [{ at: Date.now(), who: S.ME, action: log } as HistoryItem, ...(x.history as HistoryItem[])];
          return next;
        }),
      }) as Partial<State>),
      remove: (k, id) => set((s) => ({ [k]: (s[k] as { id: string }[]).filter((x) => x.id !== id) }) as Partial<State>),
      overridePatient: (id, p) => set((s) => ({ patientOverrides: { ...s.patientOverrides, [id]: { ...s.patientOverrides[id], ...p } } })),
      setSettings: (p) => set((s) => ({ settings: { ...s.settings, ...p } })),
      reset: () => set({ ...initial() }),
    }),
    { name: 'nudge-medi-v2', partialize: ({ aiOpen, ...rest }) => rest },
  ),
);

export const ME = S.ME;
export const logItem = (action: string): HistoryItem => ({ at: Date.now(), who: S.ME, action });
