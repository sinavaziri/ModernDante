// A reader's place across the whole Divine Comedy: which cantos they have read,
// how far they got in each one, and where to pick up when they return.
//
// Everything lives locally first in this browser's storage (matching theme and notes),
// with deterministic merge and change subscriptions designed so cross-device sync
// (Phase 2: Supabase) plugs in without changing any UI component.

import { useSyncExternalStore } from 'react';
import { getAllCanticas, getCanticaInfo, getNextCanto, toRoman, type Cantica } from '@/lib/canticas';

export type CantoStatus = 'in_progress' | 'completed';

export interface CurrentPlace {
  cantica: Cantica;
  canto: number;
  /** 1-based poem line number */
  line: number;
  /** Audio position in seconds, when saved from narration */
  audioTime?: number;
  /** Total lines in the canto, for showing approximate progress */
  totalLines?: number;
  updatedAt: number;
}

export interface CantoProgress {
  status: CantoStatus;
  /** 1-based poem line number reached */
  lastLine: number;
  /** Saved audio position in seconds, if mid-narration */
  audioTime?: number;
  completedAt?: number;
  updatedAt: number;
}

export interface JourneyProgress {
  version: 1;
  current: CurrentPlace | null;
  /** Keyed by `${cantica}/${canto}`, e.g. "inferno/1" */
  cantos: Record<string, CantoProgress>;
}

export interface ResumeTarget {
  cantica: Cantica;
  canto: number;
  line: number;
  audioTime?: number;
  totalLines?: number;
  /** True when the reader finished their last canto and this points to the next one */
  isNextAfterCompleted: boolean;
  /** True when the reader completed Paradiso XXXIII (the final canto) */
  isJourneyComplete: boolean;
}

export interface CanticaStats {
  completed: number;
  total: number;
  /** The best canto to open for this cantica: active in-progress, first unread, or 1 */
  targetCanto: number;
  /** Whether targetCanto is currently mid-read (so we can pass ?resume=1) */
  isTargetInProgress: boolean;
}

export interface JourneyStats {
  completed: number;
  total: number;
  percent: number;
}

export interface JourneyMutation {
  /** Key of the canto that changed, e.g. "inferno/5" */
  cantoKey: string;
  /** True for discrete actions (completion/toggle) that should sync promptly */
  immediate: boolean;
}

const STORAGE_KEY = 'journey:progress';
const CHANGE_EVENT = 'journey-progress-change';
const LEGACY_AUDIO_PREFIX = 'narration:position:';
const TOTAL_CANTOS = 100;

export const EMPTY_JOURNEY: JourneyProgress = Object.freeze({
  version: 1,
  current: null,
  cantos: Object.freeze({}),
});

let cached: JourneyProgress | null = null;
let initialized = false;
const mutationListeners = new Set<(mutation: JourneyMutation) => void>();

export function cantoKey(cantica: Cantica, canto: number): string {
  return `${cantica}/${canto}`;
}

export function formatCantoRef(cantica: Cantica, canto: number): string {
  const name = getCanticaInfo(cantica)?.displayName ?? cantica;
  return `${name}, Canto ${toRoman(canto)}`;
}

export function formatShortCantoRef(cantica: Cantica, canto: number): string {
  const name = getCanticaInfo(cantica)?.displayName ?? cantica;
  return `${name} ${toRoman(canto)}`;
}

function isValidCantica(value: unknown): value is Cantica {
  return value === 'inferno' || value === 'purgatorio' || value === 'paradiso';
}

function isValidCantoNumber(cantica: Cantica, canto: unknown): canto is number {
  if (typeof canto !== 'number' || !Number.isInteger(canto)) return false;
  const info = getCanticaInfo(cantica);
  return !!info && canto >= 1 && canto <= info.totalCantos;
}

function sanitizeProgress(raw: unknown): JourneyProgress {
  if (!raw || typeof raw !== 'object') return EMPTY_JOURNEY;
  const obj = raw as Record<string, unknown>;

  const cantos: Record<string, CantoProgress> = {};
  if (obj.cantos && typeof obj.cantos === 'object') {
    for (const [key, entry] of Object.entries(obj.cantos as Record<string, unknown>)) {
      if (!entry || typeof entry !== 'object') continue;
      const [canticaPart, cantoPart] = key.split('/');
      const cantoNum = Number(cantoPart);
      if (!isValidCantica(canticaPart) || !isValidCantoNumber(canticaPart, cantoNum)) continue;

      const e = entry as Record<string, unknown>;
      const status: CantoStatus = e.status === 'completed' ? 'completed' : 'in_progress';
      const lastLine = typeof e.lastLine === 'number' && Number.isFinite(e.lastLine) && e.lastLine >= 1 ? Math.floor(e.lastLine) : 1;
      const updatedAt = typeof e.updatedAt === 'number' && Number.isFinite(e.updatedAt) ? e.updatedAt : 0;
      const audioTime = typeof e.audioTime === 'number' && Number.isFinite(e.audioTime) && e.audioTime > 0 ? e.audioTime : undefined;
      const completedAt = typeof e.completedAt === 'number' && Number.isFinite(e.completedAt) ? e.completedAt : undefined;

      cantos[cantoKey(canticaPart, cantoNum)] = {
        status,
        lastLine,
        ...(audioTime !== undefined && { audioTime }),
        ...(completedAt !== undefined && { completedAt }),
        updatedAt,
      };
    }
  }

  let current: CurrentPlace | null = null;
  if (obj.current && typeof obj.current === 'object') {
    const c = obj.current as Record<string, unknown>;
    if (isValidCantica(c.cantica) && isValidCantoNumber(c.cantica, c.canto)) {
      const line = typeof c.line === 'number' && Number.isFinite(c.line) && c.line >= 1 ? Math.floor(c.line) : 1;
      const updatedAt = typeof c.updatedAt === 'number' && Number.isFinite(c.updatedAt) ? c.updatedAt : 0;
      const audioTime = typeof c.audioTime === 'number' && Number.isFinite(c.audioTime) && c.audioTime > 0 ? c.audioTime : undefined;
      const totalLines = typeof c.totalLines === 'number' && Number.isFinite(c.totalLines) && c.totalLines >= 1 ? Math.floor(c.totalLines) : undefined;
      current = {
        cantica: c.cantica,
        canto: c.canto,
        line,
        ...(audioTime !== undefined && { audioTime }),
        ...(totalLines !== undefined && { totalLines }),
        updatedAt,
      };
    }
  }

  if (!current && Object.keys(cantos).length === 0) return EMPTY_JOURNEY;
  return { version: 1, current, cantos };
}

/**
 * One-time import of existing per-canto audio timestamps from listening-progress.ts
 * so returning listeners immediately see their progress when upgrading.
 */
function importLegacyAudioPositions(): JourneyProgress {
  if (typeof window === 'undefined') return EMPTY_JOURNEY;
  try {
    const cantos: Record<string, CantoProgress> = {};
    let latest: CurrentPlace | null = null;
    const now = Date.now();

    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key || !key.startsWith(LEGACY_AUDIO_PREFIX)) continue;
      const rest = key.slice(LEGACY_AUDIO_PREFIX.length);
      const [canticaPart, cantoPart] = rest.split(':');
      const cantoNum = Number(cantoPart);
      if (!isValidCantica(canticaPart) || !isValidCantoNumber(canticaPart, cantoNum)) continue;
      const seconds = Number(localStorage.getItem(key));
      if (!Number.isFinite(seconds) || seconds <= 0) continue;

      cantos[cantoKey(canticaPart, cantoNum)] = {
        status: 'in_progress',
        lastLine: 1,
        audioTime: seconds,
        updatedAt: now,
      };
      // Pick the furthest canto in poem order as the imported current place
      if (
        !latest ||
        cantoOrder(canticaPart, cantoNum) > cantoOrder(latest.cantica, latest.canto)
      ) {
        latest = {
          cantica: canticaPart,
          canto: cantoNum,
          line: 1,
          audioTime: seconds,
          updatedAt: now,
        };
      }
    }

    if (!latest) return EMPTY_JOURNEY;
    return { version: 1, current: latest, cantos };
  } catch {
    return EMPTY_JOURNEY;
  }
}

/** Sequential 1..100 index of a canto in the poem */
export function cantoOrder(cantica: Cantica, canto: number): number {
  if (cantica === 'inferno') return canto;
  if (cantica === 'purgatorio') return 34 + canto;
  return 67 + canto;
}

function loadFromStorage(): JourneyProgress {
  if (typeof window === 'undefined') return EMPTY_JOURNEY;
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const imported = importLegacyAudioPositions();
      if (imported !== EMPTY_JOURNEY) {
        try {
          localStorage.setItem(STORAGE_KEY, JSON.stringify(imported));
        } catch {
          // Ignore storage write failure
        }
      }
      return imported;
    }
    return sanitizeProgress(JSON.parse(raw));
  } catch {
    return EMPTY_JOURNEY;
  }
}

function persist(next: JourneyProgress, mutation?: JourneyMutation) {
  cached = next;
  initialized = true;
  if (typeof window === 'undefined') return;
  try {
    if (!next.current && Object.keys(next.cantos).length === 0) {
      localStorage.removeItem(STORAGE_KEY);
    } else {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    }
  } catch {
    // Storage is unavailable; progress still lives in memory for this visit
  }
  window.dispatchEvent(new Event(CHANGE_EVENT));
  if (mutation) {
    for (const listener of mutationListeners) {
      listener(mutation);
    }
  }
}

/**
 * Subscribe only to local user-driven mutations (not remote pulls).
 * Used by the cloud sync adapter to track dirty cantos without feedback loops.
 */
export function subscribeToLocalMutations(onMutation: (mutation: JourneyMutation) => void): () => void {
  mutationListeners.add(onMutation);
  return () => {
    mutationListeners.delete(onMutation);
  };
}

export function getJourneyProgress(): JourneyProgress {
  if (typeof window === 'undefined') return EMPTY_JOURNEY;
  if (!initialized) {
    cached = loadFromStorage();
    initialized = true;
  }
  return cached ?? EMPTY_JOURNEY;
}

export function subscribeToJourney(onChange: () => void): () => void {
  if (typeof window === 'undefined') return () => {};
  const fromOtherTab = (e: StorageEvent) => {
    if (e.key !== STORAGE_KEY && e.key !== null) return;
    initialized = false;
    cached = null;
    onChange();
  };
  window.addEventListener(CHANGE_EVENT, onChange);
  window.addEventListener('storage', fromOtherTab);
  return () => {
    window.removeEventListener(CHANGE_EVENT, onChange);
    window.removeEventListener('storage', fromOtherTab);
  };
}

/** Reactive hook for components; SSR-safe with zero hydration mismatch */
export function useJourneyProgress(): JourneyProgress {
  return useSyncExternalStore(subscribeToJourney, getJourneyProgress, () => EMPTY_JOURNEY);
}

/**
 * Deterministic merge of local and remote journey state (used when signing in or syncing).
 * - Completed cantos always win over in_progress (union of completed cantos).
 * - Per-canto position fields take the newer updatedAt.
 * - Current place takes whichever device was active more recently.
 */
export function mergeJourneyProgress(local: JourneyProgress, remote: JourneyProgress): JourneyProgress {
  const keys = new Set([...Object.keys(local.cantos), ...Object.keys(remote.cantos)]);
  const cantos: Record<string, CantoProgress> = {};

  for (const key of keys) {
    const a = local.cantos[key];
    const b = remote.cantos[key];
    if (!a) {
      cantos[key] = b;
      continue;
    }
    if (!b) {
      cantos[key] = a;
      continue;
    }
    const newer = a.updatedAt >= b.updatedAt ? a : b;
    const isCompleted = a.status === 'completed' || b.status === 'completed';
    const completedAt = isCompleted
      ? Math.min(a.completedAt ?? Infinity, b.completedAt ?? Infinity)
      : undefined;

    cantos[key] = {
      status: isCompleted ? 'completed' : 'in_progress',
      lastLine: newer.lastLine,
      ...(newer.audioTime !== undefined && { audioTime: newer.audioTime }),
      ...(completedAt !== undefined && Number.isFinite(completedAt) && { completedAt }),
      updatedAt: newer.updatedAt,
    };
  }

  let current: CurrentPlace | null = null;
  if (local.current && remote.current) {
    current = local.current.updatedAt >= remote.current.updatedAt ? local.current : remote.current;
  } else {
    current = local.current ?? remote.current;
  }

  if (!current && Object.keys(cantos).length === 0) return EMPTY_JOURNEY;
  return { version: 1, current, cantos };
}

/**
 * Merge local and remote state during steady-state cloud pulls while signed in.
 * Newer updatedAt wins per canto and for current place, so explicit unmarking
 * propagates across devices while still preserving offline local edits.
 */
export function mergeSyncedPull(local: JourneyProgress, remote: JourneyProgress): JourneyProgress {
  const keys = new Set([...Object.keys(local.cantos), ...Object.keys(remote.cantos)]);
  const cantos: Record<string, CantoProgress> = {};

  for (const key of keys) {
    const a = local.cantos[key];
    const b = remote.cantos[key];
    if (!a) {
      cantos[key] = b;
    } else if (!b) {
      cantos[key] = a;
    } else {
      cantos[key] = b.updatedAt >= a.updatedAt ? b : a;
    }
  }

  let current: CurrentPlace | null = null;
  if (local.current && remote.current) {
    current = remote.current.updatedAt >= local.current.updatedAt ? remote.current : local.current;
  } else {
    current = remote.current ?? local.current;
  }

  if (!current && Object.keys(cantos).length === 0) return EMPTY_JOURNEY;
  return { version: 1, current, cantos };
}

/** Replace local state with a merged/remote snapshot without triggering a local mutation */
export function applyRemoteJourney(remote: JourneyProgress, mode: 'sign_in' | 'pull' = 'sign_in'): JourneyProgress {
  const clean = sanitizeProgress(remote);
  const current = getJourneyProgress();
  const merged = mode === 'pull' ? mergeSyncedPull(current, clean) : mergeJourneyProgress(current, clean);
  persist(merged);
  return merged;
}

export interface RecordPositionInput {
  cantica: Cantica;
  canto: number;
  /** 1-based line number */
  line: number;
  totalLines?: number;
  /** Audio position in seconds, if updated from narration */
  audioTime?: number;
  /** Whether to update the global "current place" pointer (default true) */
  updateCurrent?: boolean;
}

/** Record where the reader or listener currently is in a canto */
export function recordReadingPosition({
  cantica,
  canto,
  line,
  totalLines,
  audioTime,
  updateCurrent = true,
}: RecordPositionInput) {
  const prev = getJourneyProgress();
  const key = cantoKey(cantica, canto);
  const existing = prev.cantos[key];
  const clampedLine = Math.max(1, Math.floor(line));
  const cleanAudio = audioTime !== undefined && Number.isFinite(audioTime) && audioTime > 0
    ? Number(audioTime.toFixed(1))
    : undefined;
  const now = Date.now();

  // Avoid noisy writes when nothing meaningful changed
  if (
    existing &&
    existing.lastLine === clampedLine &&
    existing.audioTime === (cleanAudio ?? existing.audioTime) &&
    (!updateCurrent || (prev.current?.cantica === cantica && prev.current?.canto === canto && prev.current?.line === clampedLine))
  ) {
    return;
  }

  const nextEntry: CantoProgress = {
    status: existing?.status === 'completed' ? 'completed' : 'in_progress',
    lastLine: clampedLine,
    ...(cleanAudio !== undefined
      ? { audioTime: cleanAudio }
      : existing?.audioTime !== undefined
        ? { audioTime: existing.audioTime }
        : {}),
    ...(existing?.completedAt !== undefined && { completedAt: existing.completedAt }),
    updatedAt: now,
  };

  const nextCurrent: CurrentPlace | null = updateCurrent
    ? {
        cantica,
        canto,
        line: clampedLine,
        ...(cleanAudio !== undefined
          ? { audioTime: cleanAudio }
          : existing?.audioTime !== undefined && audioTime === undefined
            ? { audioTime: existing.audioTime }
            : {}),
        ...(totalLines !== undefined && { totalLines }),
        updatedAt: now,
      }
    : prev.current;

  persist(
    {
      version: 1,
      current: nextCurrent,
      cantos: { ...prev.cantos, [key]: nextEntry },
    },
    { cantoKey: key, immediate: false }
  );
}

/** Mark a canto as completed (idempotent if already completed) */
export function markCantoCompleted(cantica: Cantica, canto: number, totalLines?: number) {
  const prev = getJourneyProgress();
  const key = cantoKey(cantica, canto);
  const existing = prev.cantos[key];
  const now = Date.now();
  const finalLine = Math.max(existing?.lastLine ?? 1, totalLines ?? 1);

  if (existing?.status === 'completed' && prev.current?.cantica === cantica && prev.current?.canto === canto) {
    return;
  }

  const nextEntry: CantoProgress = {
    status: 'completed',
    lastLine: finalLine,
    completedAt: existing?.completedAt ?? now,
    updatedAt: now,
  };

  persist(
    {
      version: 1,
      current: {
        cantica,
        canto,
        line: finalLine,
        ...(totalLines !== undefined && { totalLines }),
        updatedAt: now,
      },
      cantos: { ...prev.cantos, [key]: nextEntry },
    },
    { cantoKey: key, immediate: true }
  );
}

/** Explicitly toggle a canto's completed status from a user click */
export function toggleCantoCompleted(cantica: Cantica, canto: number, totalLines?: number) {
  const prev = getJourneyProgress();
  const key = cantoKey(cantica, canto);
  const existing = prev.cantos[key];

  if (existing?.status === 'completed') {
    const now = Date.now();
    const nextEntry: CantoProgress = {
      status: 'in_progress',
      lastLine: 1,
      updatedAt: now,
    };
    persist(
      {
        version: 1,
        current: prev.current?.cantica === cantica && prev.current?.canto === canto
          ? { cantica, canto, line: 1, ...(totalLines !== undefined && { totalLines }), updatedAt: now }
          : prev.current,
        cantos: { ...prev.cantos, [key]: nextEntry },
      },
      { cantoKey: key, immediate: true }
    );
  } else {
    markCantoCompleted(cantica, canto, totalLines);
  }
}

export function getCantoProgress(progress: JourneyProgress, cantica: Cantica, canto: number): CantoProgress | null {
  return progress.cantos[cantoKey(cantica, canto)] ?? null;
}

/**
 * Where "Continue reading" should take the user:
 * - If their last canto is still in progress, resume that exact canto & line.
 * - If they finished their last canto, offer the next canto in the poem.
 */
export function getResumeTarget(progress: JourneyProgress): ResumeTarget | null {
  if (!progress.current) {
    // Fall back to the first unread canto if they have completed cantos without a current pointer
    const stats = getJourneyStats(progress);
    if (stats.completed === 0) return null;
    for (const c of getAllCanticas()) {
      for (let n = 1; n <= c.totalCantos; n++) {
        if (progress.cantos[cantoKey(c.name, n)]?.status !== 'completed') {
          return {
            cantica: c.name,
            canto: n,
            line: 1,
            isNextAfterCompleted: true,
            isJourneyComplete: false,
          };
        }
      }
    }
    return {
      cantica: 'paradiso',
      canto: 33,
      line: 1,
      isNextAfterCompleted: false,
      isJourneyComplete: true,
    };
  }

  const { cantica, canto, line, audioTime, totalLines } = progress.current;
  const entry = progress.cantos[cantoKey(cantica, canto)];

  if (entry?.status === 'completed') {
    const next = getNextCanto(cantica, canto);
    if (next) {
      const nextEntry = progress.cantos[cantoKey(next.cantica, next.number)];
      return {
        cantica: next.cantica,
        canto: next.number,
        line: nextEntry && nextEntry.status === 'in_progress' ? nextEntry.lastLine : 1,
        audioTime: nextEntry?.audioTime,
        isNextAfterCompleted: true,
        isJourneyComplete: false,
      };
    }
    return {
      cantica,
      canto,
      line: 1,
      isNextAfterCompleted: false,
      isJourneyComplete: true,
    };
  }

  return {
    cantica,
    canto,
    line,
    audioTime,
    totalLines,
    isNextAfterCompleted: false,
    isJourneyComplete: false,
  };
}

export function resumeHref(target: ResumeTarget): string {
  const base = `/${target.cantica}/${target.canto}`;
  return !target.isNextAfterCompleted && target.line > 1 ? `${base}?resume=1` : base;
}

export function getCanticaStats(progress: JourneyProgress, cantica: Cantica): CanticaStats {
  const info = getCanticaInfo(cantica);
  const total = info?.totalCantos ?? 33;
  let completed = 0;
  let firstUnread: number | null = null;
  let latestInProgress: { canto: number; updatedAt: number } | null = null;

  for (let n = 1; n <= total; n++) {
    const entry = progress.cantos[cantoKey(cantica, n)];
    if (entry?.status === 'completed') {
      completed++;
    } else {
      if (firstUnread === null) firstUnread = n;
      if (entry?.status === 'in_progress') {
        if (!latestInProgress || entry.updatedAt > latestInProgress.updatedAt) {
          latestInProgress = { canto: n, updatedAt: entry.updatedAt };
        }
      }
    }
  }

  // If the user's global current place is in this cantica and in progress, prefer it
  if (
    progress.current?.cantica === cantica &&
    progress.cantos[cantoKey(cantica, progress.current.canto)]?.status === 'in_progress'
  ) {
    return {
      completed,
      total,
      targetCanto: progress.current.canto,
      isTargetInProgress: true,
    };
  }

  if (latestInProgress) {
    return {
      completed,
      total,
      targetCanto: latestInProgress.canto,
      isTargetInProgress: true,
    };
  }

  return {
    completed,
    total,
    targetCanto: firstUnread ?? 1,
    isTargetInProgress: false,
  };
}

export function getJourneyStats(progress: JourneyProgress): JourneyStats {
  let completed = 0;
  for (const entry of Object.values(progress.cantos)) {
    if (entry.status === 'completed') completed++;
  }
  return {
    completed,
    total: TOTAL_CANTOS,
    percent: Math.round((completed / TOTAL_CANTOS) * 100),
  };
}
