'use client';

import { useSyncExternalStore } from 'react';
import type { AttendanceEntry } from './attendance';

export type { AttendanceEntry, AttendanceStatus } from './attendance';

export type Health = 'green' | 'amber' | 'red';
export type Role = 'owner' | 'manager' | 'team';
export type Priority = 'P1' | 'P2' | 'P3';

export interface Payment {
  id: string;
  amount: number;
  date: string;
  note?: string;
}

export interface Expense {
  id: string;
  amount: number;
  date: string;
  category: string;
  note?: string;
}

export interface Activity {
  id: string;
  clientId: string;
  text: string;
  at: string;
}

export interface CycleRecord {
  month: string; // YYYY-MM
  posted: number;
  promised: number;
}

export interface Client {
  id: string;
  name: string;
  status: 'Onboarding' | 'Active' | 'Paused' | 'Churned';
  package: string;
  videosPromised: number;
  videosPosted: number;
  lastActivityAt: string;
  health: Health;
  owner: string;
  industry: string;
  city: string;
  notes: string;
  onboardedOn: string;
  logo?: string;
  monthlyFee?: number;
  contactName?: string;
  phone?: string;
  instagram?: string;
  cycleMonth?: string;
  /** Day of the month (1–28) this client's delivery cycle starts. Pendency is counted from here, not from the 1st. */
  cycleStartDay?: number;
  history?: CycleRecord[];
  /** Videos still owed from earlier cycles. Posting clears these before it counts toward the current cycle. */
  backlog?: number;
  payments?: Payment[];
  expenses?: Expense[];
  activity?: Activity[];
}

export interface Task {
  id: string;
  clientId?: string;
  title: string;
  assignee: string;
  priority: Priority;
  due: string;
  status: 'todo' | 'in-progress' | 'waiting' | 'done';
  createdAt: string;
  doneAt?: string;
  sourceRequestId?: string;
}

export interface RequestItem {
  id: string;
  clientId: string;
  body: string;
  channel: 'call' | 'whatsapp' | 'meeting' | 'other';
  receivedAt: string;
  loggedBy: string;
  status: 'new' | 'triaged' | 'in-progress' | 'done';
  priority?: Priority;
  assignee?: string;
  due?: string;
  linkedTaskId?: string;
  linkedContentId?: string;
}

export const STAGES = ['idea', 'planned', 'shot', 'editing', 'ready', 'approved', 'scheduled', 'posted'] as const;
export type Stage = (typeof STAGES)[number];

export interface ContentItem {
  id: string;
  clientId: string;
  title: string;
  stage: Stage;
  assignee: string;
  due?: string;
  createdAt: string;
  postedAt?: string;
  /** When the item last changed stage. Used to spot work that is stuck. */
  stageAt?: string;
  /** YYYY-MM-DD the footage was shot. */
  shotOn?: string;
  /** YYYY-MM-DD the video went live. */
  postedOn?: string;
  stageLog?: { stage: Stage; at: string }[];
  /** This posted video cleared a pending video from an earlier cycle instead of counting toward the current one. */
  clearedBacklog?: boolean;
  sourceRequestId?: string;
}

export type MemberRole = 'Owner' | 'Manager' | 'Editor' | 'Shooter' | 'Designer';

export interface Member {
  id: string;
  name: string;
  role: MemberRole;
  focus: string;
  phone?: string;
  /**
   * SHA-256 hex of `orbit-ops:member:{id}:{password}`.
   * When missing, login falls back to the legacy role password
   * (Manager 8423095693, Team 246810 / settings.teamPinHash).
   * Owner always uses the Owner money PIN, not this field.
   */
  passwordHash?: string;
}

export interface Settings {
  companyName: string;
  ownerPin?: string;
  /** True when a PIN exists on the server. The PIN itself is never sent to the browser. */
  ownerPinSet?: boolean;
  /** SHA-256 hex of the Team role PIN (`orbit-ops:team:…`). When missing, the default Team PIN hash is used. */
  teamPinHash?: string;
  /** True when a custom Team PIN has been set (local or synced). */
  teamPinSet?: boolean;
  currency: string;
}

export interface AppData {
  version: 3;
  clients: Client[];
  tasks: Task[];
  requests: RequestItem[];
  content: ContentItem[];
  team: Member[];
  attendance: AttendanceEntry[];
  settings: Settings;
}

const KEY = 'orbit-ops-data-v2';
const LEGACY_KEYS: string[] = [];
const LEGACY_TEAM_KEY = 'orbit-ops-team';

export const uid = () => `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 7)}`;
export const today = () => new Date().toISOString().slice(0, 10);
export const currentMonth = () => today().slice(0, 7);
const daysAgo = (n: number) => new Date(Date.now() - n * 86400000).toISOString();

const seedTeam = (): Member[] => [
  { id: 'm1', name: 'Vikram', role: 'Owner', focus: 'Strategy, clients, revenue' },
  { id: 'm2', name: 'Ram Soni', role: 'Manager', focus: 'Automotive clients' },
  { id: 'm3', name: 'Tanvi', role: 'Manager', focus: 'Beauty, education, design' },
  { id: 'm4', name: 'Shahil', role: 'Manager', focus: 'Automotive, events' },
  { id: 'm5', name: 'Vikas Rathore', role: 'Manager', focus: 'Electricals' },
  { id: 'm6', name: 'Prathmes', role: 'Editor', focus: 'Editing, reels' },
];

const seed = (): AppData => ({
  version: 3,
  clients: [
    { id: '1', name: 'Mahindra Dhruvtara', status: 'Active', package: '12 videos / month', videosPromised: 12, videosPosted: 7, lastActivityAt: daysAgo(2), health: 'amber', owner: 'Ram Soni', industry: 'Automotive', city: 'Orai', notes: 'Highest-rated dealership. 4.9 stars from 4000+ reviews.', onboardedOn: '2024-06-15', monthlyFee: 25000 },
    { id: '2', name: 'Royal Enfield Dhruv Tara', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 6, lastActivityAt: daysAgo(3), health: 'green', owner: 'Shahil', industry: 'Automotive', city: 'Orai', notes: 'Launch coverage and delivery videos.', onboardedOn: '2024-08-01', monthlyFee: 18000 },
    { id: '3', name: 'Sattya Suzuki', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 4, lastActivityAt: daysAgo(4), health: 'green', owner: 'Ram Soni', industry: 'Automotive', city: 'Orai', notes: 'Access 125 campaign and scooter launches.', onboardedOn: '2024-09-10', monthlyFee: 15000 },
    { id: '4', name: 'Hindustan Motors', status: 'Onboarding', package: '8 videos / month', videosPromised: 8, videosPosted: 0, lastActivityAt: daysAgo(0), health: 'green', owner: 'Ram Soni', industry: 'Automotive', city: 'Konch', notes: 'E-rickshaw dealer. First shoot scheduled.', onboardedOn: '2026-10-28', monthlyFee: 12000 },
    { id: '5', name: 'Sparkle Makeover', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 5, lastActivityAt: daysAgo(1), health: 'green', owner: 'Tanvi', industry: 'Beauty', city: 'Orai', notes: 'Largest beauty account in Orai. 18k+ Instagram followers.', onboardedOn: '2024-03-10', monthlyFee: 20000 },
    { id: '6', name: 'Blush & Blu', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 3, lastActivityAt: daysAgo(6), health: 'amber', owner: 'Tanvi', industry: 'Beauty', city: 'Orai', notes: 'Bridal makeup, hair, nails. ~3000 followers.', onboardedOn: '2025-01-15', monthlyFee: 15000 },
    { id: '7', name: 'Kidzee Orai', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 3, lastActivityAt: daysAgo(4), health: 'amber', owner: 'Tanvi', industry: 'Education', city: 'Orai', notes: 'Admissions campaign seasonal.', onboardedOn: '2025-02-14', monthlyFee: 12000 },
    { id: '8', name: 'Jagannath Modular', status: 'Active', package: '12 videos / month', videosPromised: 12, videosPosted: 5, lastActivityAt: daysAgo(3), health: 'green', owner: 'Shahil', industry: 'Interiors', city: 'Orai', notes: 'Modular kitchen, wardrobe, doors. High-value enquiries.', onboardedOn: '2024-11-20', monthlyFee: 22000 },
    { id: '9', name: 'Havells Galaxy', status: 'Active', package: '12 videos / month', videosPromised: 12, videosPosted: 4, lastActivityAt: daysAgo(5), health: 'red', owner: 'Vikas Rathore', industry: 'Electricals', city: 'Orai', notes: 'Purwar Electricals. Building Google reviews.', onboardedOn: '2025-01-20', monthlyFee: 18000 },
    { id: '10', name: 'The Taj Band', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 2, lastActivityAt: daysAgo(8), health: 'red', owner: 'Shahil', industry: 'Events', city: 'Orai', notes: 'Wedding band. Seasonal bookings.', onboardedOn: '2025-04-05', monthlyFee: 10000 },
    { id: '11', name: 'SHIDS Design', status: 'Active', package: '8 videos / month', videosPromised: 8, videosPosted: 4, lastActivityAt: daysAgo(2), health: 'green', owner: 'Tanvi', industry: 'Design', city: 'Orai', notes: 'Design studio. Meta management.', onboardedOn: '2025-03-01', monthlyFee: 15000 },
  ],
  tasks: [],
  requests: [],
  content: [],
  team: seedTeam(),
  attendance: [],
  settings: { companyName: 'Orbit Ops', currency: 'INR' },
});

// Server render and first client paint share this so hydration matches.
const EMPTY: AppData = { version: 3, clients: [], tasks: [], requests: [], content: [], team: [], attendance: [], settings: { companyName: 'Orbit Ops', currency: 'INR' } };

// ---------- Health & cycle ----------

export const daysSince = (iso: string) => Math.floor((Date.now() - new Date(iso).getTime()) / 86400000);

/** 1–28. Day 29–31 would skip February, so the cycle day never goes past 28. */
export function clampCycleDay(n: number) {
  if (!Number.isFinite(n)) return 1;
  return Math.min(28, Math.max(1, Math.round(n)));
}

/** The day this client's month begins. Falls back to the onboarded day, then the 1st. */
export function cycleStartDayOf(c: Pick<Client, 'cycleStartDay' | 'onboardedOn'>): number {
  if (c.cycleStartDay) return clampCycleDay(c.cycleStartDay);
  const fromOnboard = Number((c.onboardedOn || '').slice(8, 10));
  return clampCycleDay(fromOnboard || 1);
}

export type CycleWindow = {
  /** YYYY-MM-DD the current cycle opened. */
  key: string;
  start: Date;
  end: Date;
  /** 1-based day inside the cycle. */
  day: number;
  length: number;
  fraction: number;
};

function localDate(y: number, m: number, d: number) {
  return `${y}-${String(m + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
}

/** The client's current delivery window, opening on `startDay` rather than the 1st. */
export function clientCycle(startDay: number, now = new Date()): CycleWindow {
  const day = clampCycleDay(startDay);
  const y = now.getFullYear();
  const m = now.getMonth();
  const start = now.getDate() >= day ? new Date(y, m, day) : new Date(y, m - 1, day);
  const next = new Date(start.getFullYear(), start.getMonth() + 1, day);
  const end = new Date(next.getFullYear(), next.getMonth(), next.getDate() - 1);
  const length = Math.round((next.getTime() - start.getTime()) / 86400000);
  const elapsed = Math.floor((new Date(y, m, now.getDate()).getTime() - new Date(start.getFullYear(), start.getMonth(), start.getDate()).getTime()) / 86400000) + 1;
  const dayIndex = Math.min(Math.max(elapsed, 1), length);
  return {
    key: localDate(start.getFullYear(), start.getMonth(), start.getDate()),
    start,
    end,
    day: dayIndex,
    length,
    fraction: dayIndex / length,
  };
}

export function formatDay(d: Date) {
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' });
}

export type Pendency = {
  cycle: CycleWindow;
  /** Videos that should already be posted if delivery were even across this cycle. */
  expected: number;
  /** Positive when behind that pace, negative when ahead. */
  gap: number;
  /** Videos still owed before the cycle ends. */
  remaining: number;
  daysLeft: number;
};

export function pendency(c: Pick<Client, 'cycleStartDay' | 'onboardedOn' | 'videosPromised' | 'videosPosted'>, now = new Date()): Pendency {
  const cycle = clientCycle(cycleStartDayOf(c), now);
  const expected = Math.round(c.videosPromised * cycle.fraction);
  return {
    cycle,
    expected,
    gap: expected - c.videosPosted,
    remaining: Math.max(0, c.videosPromised - c.videosPosted),
    daysLeft: Math.max(0, cycle.length - cycle.day),
  };
}

/** Videos that should be posted by today if delivery were evenly paced across the client's cycle. */
export function expectedByNow(c: Pick<Client, 'cycleStartDay' | 'onboardedOn' | 'videosPromised' | 'videosPosted'>, now = new Date()) {
  return pendency(c, now).expected;
}

export function computeHealth(c: Client, now = new Date()): Health {
  if (c.status === 'Churned') return 'green';
  const quiet = daysSince(c.lastActivityAt);
  if (c.status === 'Paused' || c.status === 'Onboarding') return quiet >= 10 ? 'amber' : 'green';
  const { cycle, gap } = pendency(c, now);
  // Videos still owed from an earlier month are never "on track".
  const owed = backlogOf(c);
  if (owed >= Math.max(3, c.videosPromised * 0.25)) return 'red';
  if (owed > 0) return 'amber';
  if (quiet >= 7) return 'red';
  if (cycle.day > 7 && gap >= Math.max(3, c.videosPromised * 0.3)) return 'red';
  if (quiet >= 4 || gap >= 2) return 'amber';
  return 'green';
}

export const healthLabel = (h: Health) => (h === 'red' ? 'At risk' : h === 'amber' ? 'Watch' : 'On track');

/** Shortfall of the most recent closed cycle, for clients saved before backlog was tracked. */
function initialBacklog(c: Client): number {
  const h = c.history?.[0];
  if (!h || (c.status !== 'Active' && c.status !== 'Onboarding')) return 0;
  const start = h.month.length === 7 ? `${h.month}-01` : h.month;
  if (daysSince(start) > 70) return 0;
  return Math.max(0, h.promised - h.posted);
}

function rolloverCycles(data: AppData): boolean {
  let changed = false;
  for (const c of data.clients) {
    if (c.backlog === undefined) { c.backlog = initialBacklog(c); changed = true; }
    const cycle = clientCycle(cycleStartDayOf(c));
    const stored = c.cycleMonth;
    // Missing, or the old calendar key (YYYY-MM): adopt the current cycle and keep the count.
    if (!stored || /^\d{4}-\d{2}$/.test(stored)) {
      c.cycleMonth = cycle.key;
      changed = true;
      continue;
    }
    if (stored === cycle.key) continue;
    // A stored start earlier than this cycle means that cycle has closed.
    // A later start means the day was edited; keep the videos already posted.
    if (stored < cycle.key) {
      if (c.status !== 'Churned') {
        const short = c.status === 'Active' || c.status === 'Onboarding' ? Math.max(0, c.videosPromised - c.videosPosted) : 0;
        c.backlog = (c.backlog || 0) + short;
        c.history = [{ month: stored, posted: c.videosPosted, promised: c.videosPromised }, ...(c.history || [])].slice(0, 24);
        c.activity = [{ id: uid(), clientId: c.id, text: `New cycle started · ${formatDay(cycle.start)} (last cycle ${c.videosPosted}/${c.videosPromised}${short ? `, ${short} carried over as pending` : ''})`, at: new Date().toISOString() }, ...(c.activity || [])];
      }
      c.videosPosted = 0;
    }
    c.cycleMonth = cycle.key;
    changed = true;
  }
  return changed;
}

export function monthLabel(ym: string) {
  const [y, m, d] = ym.split('-').map(Number);
  if (d) return new Date(y, m - 1, d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
  return new Date(y, m - 1, 1).toLocaleDateString('en-IN', { month: 'short', year: 'numeric' });
}

// ---------- Persistence ----------

import { KEY as STORE_KEY, state } from './store-cache';

if (STORE_KEY !== KEY) throw new Error('store key mismatch');

function migrate(raw: unknown): AppData {
  const s = seed();
  const d = (raw && typeof raw === 'object' ? raw : {}) as Partial<AppData>;
  // A stored document always wins, even when a list is empty. Falling back to
  // the seed on a missing key only — an empty array is real user data.
  const list = <T,>(value: unknown, fallback: T[]): T[] => (Array.isArray(value) ? value as T[] : fallback);
  const data: AppData = {
    version: 3,
    clients: list<Client>(d.clients, s.clients).map(c => ({ ...c, cycleStartDay: cycleStartDayOf(c) })),
    tasks: list<Task>(d.tasks, []).map(t => ({ ...t })),
    requests: list<RequestItem>(d.requests, []).map(r => ({ ...r })),
    content: list<ContentItem>(d.content, []).map(c => ({ ...c })),
    team: list<Member>(d.team, s.team).map(m => ({ ...m })),
    attendance: list<AttendanceEntry>(d.attendance, []).map(a => ({ ...a })),
    settings: { ...s.settings, ...(d.settings || {}) },
  };
  if (!data.settings.companyName || data.settings.companyName === 'Orbit Media by Orbitcore') {
    data.settings.companyName = 'Orbit Ops';
  }
  if (!Array.isArray(d.team)) {
    try {
      const legacy = localStorage.getItem(LEGACY_TEAM_KEY);
      if (legacy) {
        const members = JSON.parse(legacy) as Member[];
        if (Array.isArray(members) && members.length) data.team = members;
      }
    } catch {}
  }
  return data;
}

function read(): AppData {
  if (typeof window === 'undefined') return EMPTY;
  const seen = state.revision;
  let data: AppData;
  try {
    let raw = localStorage.getItem(KEY);
    if (!raw) {
      for (const legacy of LEGACY_KEYS) {
        const old = localStorage.getItem(legacy);
        if (old) { raw = old; break; }
      }
    }
    if (!state.originChecked) {
      state.preexisting = !!raw;
      state.originChecked = true;
    }
    data = raw ? migrate(JSON.parse(raw)) : seed();
  } catch {
    data = seed();
  }
  const rolled = rolloverCycles(data);
  let healthChanged = false;
  for (const c of data.clients) {
    const h = computeHealth(c);
    if (h !== c.health) { c.health = h; healthChanged = true; }
  }
  // A save that landed while we were normalising is newer than the snapshot this
  // read started from, so keep it and discard our derived copy.
  if (seen !== state.revision) return state.cache ?? data;
  if (rolled || healthChanged || !localStorage.getItem(KEY)) localStorage.setItem(KEY, JSON.stringify(data));
  state.epoch = state.revision;
  return data;
}

function emit() {
  for (const l of state.listeners) l();
}

export function loadData(): AppData {
  if (typeof window === 'undefined') return EMPTY;
  // A write through this page bumps the revision, so a cache that predates it is
  // rebuilt. Writes from another tab arrive through the `storage` listener.
  if (state.hydrated && state.epoch !== state.revision) state.cache = read();
  return state.cache ?? EMPTY;
}

/** First read for this document. Safe to call more than once. */
export function hydrate() {
  if (typeof window === 'undefined') return;
  state.hydrated = true;
  state.cache = null;
  state.cache = read();
  emit();
}

export function saveData(data: AppData) {
  state.cache = { ...data };
  localStorage.setItem(KEY, JSON.stringify(state.cache));
  state.epoch = state.revision;
  emit();
  if (!state.applyingRemote) state.onSave?.(state.cache);
}

/** Replace the local cache with a server copy without echoing it back. */
state.applyRemote = (data: AppData) => {
  state.applyingRemote = true;
  try { saveData(migrate(data)); } finally { state.applyingRemote = false; }
};

export type MutationKind = 'work' | 'money' | 'owner-settings' | 'bootstrap' | 'attendance-self';

function roleAllowsMutation(kind: MutationKind): boolean {
  if (kind === 'bootstrap') return true;
  if (typeof window === 'undefined') return true;
  let unlocked = false;
  let role: Role = 'team';
  try {
    unlocked = sessionStorage.getItem('orbit-ops-role-unlocked') === '1';
    const r = sessionStorage.getItem('orbit-ops-role');
    if (r === 'owner' || r === 'manager' || r === 'team') role = r;
  } catch { return false; }
  if (!unlocked) return false;
  if (kind === 'money' || kind === 'owner-settings') return role === 'owner';
  // Team's only write path: self check-in / check-out for today.
  if (kind === 'attendance-self') return role === 'owner' || role === 'manager' || role === 'team';
  return role === 'owner' || role === 'manager';
}

/**
 * Mutate a fresh copy of the data and persist it.
 * Team is read-only except `attendance-self`. Money / Owner settings require Owner.
 * Work edits need Owner or Manager. Pass `bootstrap` only for first-time Owner PIN setup.
 */
export function update(fn: (d: AppData) => void, kind: MutationKind = 'work') {
  if (!roleAllowsMutation(kind)) return loadData();
  const data: AppData = JSON.parse(JSON.stringify(loadData()));
  fn(data);
  if (!Array.isArray(data.attendance)) data.attendance = [];
  saveData(data);
  return data;
}

export function replaceAll(data: unknown) {
  saveData(migrate(data));
}

export function resetToSeed() {
  localStorage.removeItem(KEY);
  state.cache = read();
  emit();
}

export function exportJSON(): string {
  return JSON.stringify({ exportedAt: new Date().toISOString(), app: 'orbit-ops', ...loadData() }, null, 2);
}

function subscribe(cb: () => void) {
  state.listeners.add(cb);
  const onStorage = (e: StorageEvent) => {
    if (e.key === KEY) { state.cache = null; cb(); }
  };
  window.addEventListener('storage', onStorage);
  // bfcache restores keep the module cache but can show storage changed by
  // another page, so re-read whenever the page is shown again.
  const onShow = (e: PageTransitionEvent) => { if (e.persisted) { state.cache = null; cb(); } };
  window.addEventListener('pageshow', onShow);
  return () => {
    state.listeners.delete(cb);
    window.removeEventListener('storage', onStorage);
    window.removeEventListener('pageshow', onShow);
  };
}

/** Subscribe a component to the whole dataset. Re-renders on any save, including from other tabs. */
export function useStore(): AppData {
  return useSyncExternalStore(subscribe, loadData, () => EMPTY);
}

// ---------- Domain helpers ----------

export function logActivity(data: AppData, clientId: string, text: string) {
  const c = data.clients.find(x => x.id === clientId);
  if (!c) return;
  c.activity = [{ id: uid(), clientId, text, at: new Date().toISOString() }, ...(c.activity || [])].slice(0, 100);
}

export function touch(data: AppData, clientId: string) {
  const c = data.clients.find(x => x.id === clientId);
  if (!c) return;
  c.lastActivityAt = new Date().toISOString();
  c.health = computeHealth(c);
}

/** Legacy convenience: mark a client active now and persist. */
export function touchClient(clientId: string) {
  update(d => touch(d, clientId));
}

export const sum = (xs: { amount: number }[] | undefined) => (xs || []).reduce((s, x) => s + x.amount, 0);

export const inr = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`;

export const fmtDate = (iso: string | undefined, opts: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'short' }) =>
  iso ? new Date(iso.length === 10 ? iso + 'T00:00:00' : iso).toLocaleDateString('en-IN', opts) : '—';

export const isOverdue = (due: string | undefined, status?: string) => !!due && status !== 'done' && due < today();

export function clientName(data: AppData, id: string | undefined) {
  return data.clients.find(c => c.id === id)?.name;
}

// ---------- Pipeline, workload and dues ----------

/** Days an unfinished item may sit in one stage before it counts as stuck. */
export const STUCK_AFTER_DAYS = 3;

export function stageDays(i: ContentItem) {
  return daysSince(i.stageAt || i.createdAt);
}

export function stuckContent(data: AppData) {
  const ids = new Set(data.clients.filter(c => c.status !== 'Churned').map(c => c.id));
  return data.content
    .filter(i => i.stage !== 'posted' && ids.has(i.clientId) && stageDays(i) >= STUCK_AFTER_DAYS)
    .sort((a, b) => stageDays(b) - stageDays(a));
}

export function memberLoad(data: AppData, name: string) {
  const day = today();
  const tasks = data.tasks.filter(t => t.assignee === name && t.status !== 'done');
  const content = data.content.filter(c => c.assignee === name && c.stage !== 'posted');
  const overdue = tasks.filter(t => t.due && t.due < day).length + content.filter(c => c.due && c.due < day).length;
  return { open: tasks.length + content.length, overdue };
}

/** Fee owed for the client's current cycle minus what has been paid since it opened. */
export function dueNow(c: Client, now = new Date()) {
  const fee = c.monthlyFee || 0;
  const cycle = clientCycle(cycleStartDayOf(c), now);
  const paid = (c.payments || []).filter(p => p.date >= cycle.key).reduce((s, p) => s + p.amount, 0);
  return { fee, paid, due: Math.max(0, fee - paid), daysIn: cycle.day };
}

/** Plain-text WhatsApp link. Indian 10-digit numbers get the 91 prefix. */
export function whatsappLink(phone: string | undefined, text: string) {
  const digits = (phone || '').replace(/\D/g, '');
  const num = digits.length === 10 ? `91${digits}` : digits;
  return `https://wa.me/${num}?text=${encodeURIComponent(text)}`;
}

// ---------- Backup reminder (this browser only) ----------

const BACKUP_KEY = 'orbit-ops-last-backup';
export const BACKUP_EVERY_DAYS = 7;

export function markBackedUp() {
  try { localStorage.setItem(BACKUP_KEY, new Date().toISOString()); } catch {}
}

/** Days since the last downloaded backup, or null if there never was one. */
export function daysSinceBackup(): number | null {
  try {
    const v = localStorage.getItem(BACKUP_KEY);
    return v ? daysSince(v) : null;
  } catch { return null; }
}

// ---------- Delivery backlog ----------

export const backlogOf = (c: Pick<Client, 'backlog'>) => Math.max(0, c.backlog || 0);

/** Count one posted video. Pending work from earlier cycles is cleared first. */
export function countPosted(c: Client, item?: ContentItem): 'backlog' | 'cycle' {
  if (backlogOf(c) > 0) {
    c.backlog = backlogOf(c) - 1;
    if (item) item.clearedBacklog = true;
    return 'backlog';
  }
  c.videosPosted += 1;
  if (item) item.clearedBacklog = false;
  return 'cycle';
}

export function uncountPosted(c: Client, item?: ContentItem) {
  if (item?.clearedBacklog) { c.backlog = backlogOf(c) + 1; item.clearedBacklog = false; }
  else c.videosPosted = Math.max(0, c.videosPosted - 1);
}

// ---------- Shoot-to-post tracking ----------

const dayKey = (iso: string) => iso.slice(0, 10);

export function daysBetween(from: string, to: string) {
  return Math.round((Date.parse(dayKey(to)) - Date.parse(dayKey(from))) / 86400000);
}

/** Date this video went live, falling back to the timestamp saved by older versions. */
export const postedDate = (i: ContentItem) => i.postedOn || (i.postedAt ? dayKey(i.postedAt) : undefined);

/** Days from shoot to post, when both dates are known. */
export function turnaroundDays(i: ContentItem) {
  const posted = postedDate(i);
  return i.shotOn && posted ? Math.max(0, daysBetween(i.shotOn, posted)) : undefined;
}

/** Days a shot video has been waiting to go live. */
export function waitingDays(i: ContentItem) {
  return i.shotOn && i.stage !== 'posted' ? Math.max(0, daysBetween(i.shotOn, today())) : undefined;
}

export function lastShootOn(data: AppData, clientId: string) {
  return data.content.filter(i => i.clientId === clientId && i.shotOn).map(i => i.shotOn as string).sort().pop();
}

export function lastPostedOn(data: AppData, clientId: string) {
  return data.content.filter(i => i.clientId === clientId).map(postedDate).filter(Boolean).sort().pop() as string | undefined;
}

/**
 * Move a content item to a stage, keeping the client's delivery count, the stage
 * history and the shoot / posted dates in step. Returns how a posted video was counted.
 */
export function moveContentStage(d: AppData, id: string, stage: Stage, dates: { shotOn?: string; postedOn?: string } = {}): 'backlog' | 'cycle' | undefined {
  const item = d.content.find(x => x.id === id);
  const c = item && d.clients.find(x => x.id === item.clientId);
  if (!item || !c || item.stage === stage) return undefined;
  const now = new Date().toISOString();
  const wasPosted = item.stage === 'posted';
  const shotIdx = STAGES.indexOf('shot');
  item.stage = stage;
  item.stageAt = now;
  item.stageLog = [...(item.stageLog || []), { stage, at: now }].slice(-30);
  if (STAGES.indexOf(stage) >= shotIdx) item.shotOn = dates.shotOn || item.shotOn || today();
  else item.shotOn = undefined;
  let counted: 'backlog' | 'cycle' | undefined;
  if (stage === 'posted' && !wasPosted) {
    item.postedAt = now;
    item.postedOn = dates.postedOn || today();
    counted = countPosted(c, item);
    logActivity(d, c.id, `Posted: ${item.title}${counted === 'backlog' ? ' · cleared a pending video' : ''}`);
  } else if (wasPosted && stage !== 'posted') {
    uncountPosted(c, item);
    item.postedAt = undefined;
    item.postedOn = undefined;
    logActivity(d, c.id, `Moved back from posted: ${item.title}`);
  }
  touch(d, c.id);
  return counted;
}

export function setContentDates(d: AppData, id: string, dates: { shotOn?: string; postedOn?: string }) {
  const item = d.content.find(x => x.id === id);
  if (!item) return;
  item.shotOn = dates.shotOn || undefined;
  if (item.stage === 'posted') item.postedOn = dates.postedOn || item.postedOn;
  logActivity(d, item.clientId, `Dates updated: ${item.title}`);
}

// ---------- Priority ----------

export type PriorityLevel = 'urgent' | 'high' | 'normal';
export interface ClientPriority { score: number; level: PriorityLevel; reasons: string[]; backlog: number }

/**
 * Who needs work first today. Videos still owed from an earlier month outrank
 * everything else, because that month is already over.
 */
export function clientPriority(data: AppData, c: Client, now = new Date()): ClientPriority {
  const reasons: string[] = [];
  if (c.status === 'Churned' || c.status === 'Paused') return { score: 0, level: 'normal', reasons, backlog: 0 };
  const backlog = backlogOf(c);
  let score = 0;
  if (backlog > 0) {
    score += 1000 + backlog * 10;
    reasons.push(`${backlog} video${backlog > 1 ? 's' : ''} pending from last month`);
  }
  if (c.status === 'Active') {
    const p = pendency(c, now);
    if (p.cycle.day > 7 && p.gap >= Math.max(3, c.videosPromised * 0.3)) { score += 300; reasons.push(`${p.gap} behind this month's pace`); }
    else if (p.gap >= 2) { score += 100; reasons.push(`${p.gap} behind pace`); }
    if (p.remaining > 0 && p.daysLeft <= 5) { score += 200; reasons.push(`${p.remaining} still owed, ${p.daysLeft} day${p.daysLeft === 1 ? '' : 's'} left in the month`); }
  }
  const day = today();
  const overdue = data.tasks.filter(t => t.clientId === c.id && t.status !== 'done' && t.due && t.due < day).length;
  if (overdue) { score += 60 * overdue; reasons.push(`${overdue} overdue task${overdue > 1 ? 's' : ''}`); }
  const waiting = data.content.filter(i => i.clientId === c.id && (waitingDays(i) ?? 0) >= STUCK_AFTER_DAYS).length;
  if (waiting) { score += 40 * waiting; reasons.push(`${waiting} shot video${waiting > 1 ? 's' : ''} waiting to be posted`); }
  const fresh = data.requests.filter(r => r.clientId === c.id && r.status === 'new').length;
  if (fresh) { score += 30 * fresh; reasons.push(`${fresh} new request${fresh > 1 ? 's' : ''}`); }
  const quiet = daysSince(c.lastActivityAt);
  if (quiet >= 7) { score += 150; reasons.push(`No activity for ${quiet} days`); }
  else if (quiet >= 4) { score += 50; reasons.push(`Quiet for ${quiet} days`); }
  const level: PriorityLevel = backlog > 0 || score >= 300 ? 'urgent' : score >= 100 ? 'high' : 'normal';
  return { score, level, reasons, backlog };
}

const PRIORITY_RANK: Record<Priority, number> = { P1: 0, P2: 1, P3: 2 };
export const priorityRank = (p: Priority) => PRIORITY_RANK[p];

/** A task's priority after taking its client's situation into account. */
export function effectivePriority(data: AppData, t: Task): { priority: Priority; escalated: boolean; reason?: string } {
  const own = { priority: t.priority, escalated: false };
  if (t.status === 'done' || !t.clientId) return own;
  const c = data.clients.find(x => x.id === t.clientId);
  if (!c) return own;
  const cp = clientPriority(data, c);
  if (cp.backlog > 0) return { priority: 'P1', escalated: t.priority !== 'P1', reason: 'Last month\u2019s videos are still pending' };
  if (cp.level === 'urgent') return { priority: 'P1', escalated: t.priority !== 'P1', reason: 'Client is falling behind' };
  if (cp.level === 'high' && t.priority === 'P3') return { priority: 'P2', escalated: true, reason: 'Client needs attention' };
  return own;
}
