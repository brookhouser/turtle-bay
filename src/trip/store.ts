import { getApps } from 'firebase/app'
import {
  collection,
  doc,
  getDoc,
  getFirestore,
  onSnapshot,
  runTransaction,
  setDoc,
  writeBatch,
  type Firestore,
} from 'firebase/firestore'
import { firebaseMode, getFamilyId } from '../lib/env'
import { seedState } from './seed'
import type { BingoCell, CheckItem, PersonKey, TripComment, TripIdea, TripMeta, TripState, TripStop } from './types'

const LOCAL_KEY = 'brookhouser-road-trip-2027'
const TRIP_ID = 'road2027'

export class EditConflict extends Error {
  constructor() {
    super('Someone else saved this first. The latest version is on screen.')
  }
}

function db(): Firestore {
  const app = getApps().find((item) => item.name === '[DEFAULT]')
  if (!app) throw new Error('Firebase is not ready.')
  return getFirestore(app)
}

function tripRef() {
  return doc(db(), 'families', getFamilyId(), 'trips', TRIP_ID)
}

function col(name: string) {
  return collection(db(), 'families', getFamilyId(), 'trips', TRIP_ID, name)
}

function readLocal(): TripState | null {
  const raw = localStorage.getItem(LOCAL_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw) as TripState
  } catch {
    return null
  }
}

function writeLocal(state: TripState) {
  localStorage.setItem(LOCAL_KEY, JSON.stringify(state))
  window.dispatchEvent(new Event('brookhouser-trip'))
}

export function loadDemoTrip(): TripState {
  const existing = readLocal()
  if (existing?.meta?.seeded) return existing
  const seeded = seedState()
  writeLocal(seeded)
  return seeded
}

export function saveDemoTrip(state: TripState) {
  writeLocal(state)
}

export function watchDemoTrip(onData: (state: TripState) => void): () => void {
  const sync = () => onData(loadDemoTrip())
  window.addEventListener('storage', sync)
  window.addEventListener('brookhouser-trip', sync)
  sync()
  return () => {
    window.removeEventListener('storage', sync)
    window.removeEventListener('brookhouser-trip', sync)
  }
}

async function readRemote(): Promise<TripState | null> {
  const metaSnap = await getDoc(tripRef())
  if (!metaSnap.exists()) return null
  const { getDocs } = await import('firebase/firestore')
  const [stops, ideas, comments, checks, bingo] = await Promise.all([
    getDocs(col('stops')),
    getDocs(col('ideas')),
    getDocs(col('comments')),
    getDocs(col('checks')),
    getDocs(col('bingo')),
  ])
  return {
    meta: metaSnap.data() as TripMeta,
    stops: stops.docs.map((item) => item.data() as TripStop),
    ideas: ideas.docs.map((item) => item.data() as TripIdea),
    comments: comments.docs.map((item) => item.data() as TripComment),
    checks: checks.docs.map((item) => item.data() as CheckItem),
    bingo: bingo.docs.map((item) => item.data() as BingoCell),
  }
}

export async function importRemoteTrip(state: TripState, person: PersonKey): Promise<void> {
  const existing = await readRemote()
  const batch = writeBatch(db())
  const stamp = Date.now()
  for (const stop of existing?.stops ?? []) batch.delete(doc(col('stops'), stop.id))
  for (const idea of existing?.ideas ?? []) batch.delete(doc(col('ideas'), idea.id))
  for (const comment of existing?.comments ?? []) batch.delete(doc(col('comments'), comment.id))
  for (const item of existing?.checks ?? []) batch.delete(doc(col('checks'), item.id))
  for (const item of existing?.bingo ?? []) batch.delete(doc(col('bingo'), item.id))
  batch.set(tripRef(), { ...state.meta, seeded: true, updatedAt: stamp, updatedBy: person })
  for (const stop of state.stops) batch.set(doc(col('stops'), stop.id), { ...stop, updatedAt: stamp, updatedBy: person })
  for (const idea of state.ideas) batch.set(doc(col('ideas'), idea.id), { ...idea, updatedAt: stamp, updatedBy: person })
  for (const comment of state.comments) batch.set(doc(col('comments'), comment.id), comment)
  for (const item of state.checks) batch.set(doc(col('checks'), item.id), { ...item, updatedAt: stamp, updatedBy: person })
  for (const item of state.bingo) batch.set(doc(col('bingo'), item.id), { ...item, updatedAt: stamp, updatedBy: person })
  await batch.commit()
}

export function watchRemoteTrip(onData: (state: TripState) => void, onError: (message: string) => void): () => void {
  let current: TripState | null = null
  const publish = () => {
    if (current) onData(current)
  }
  const unsubs = [
    onSnapshot(tripRef(), (snap) => {
      if (!snap.exists()) {
        current = null
        return
      }
      current = {
        meta: snap.data() as TripMeta,
        stops: current?.stops ?? [],
        ideas: current?.ideas ?? [],
        comments: current?.comments ?? [],
        checks: current?.checks ?? [],
        bingo: current?.bingo ?? [],
      }
      publish()
    }, () => onError('Could not load the trip. The preview needs the trip rules deployed.')),
    onSnapshot(col('stops'), (snap) => {
      if (!current) return
      current = { ...current, stops: snap.docs.map((item) => item.data() as TripStop) }
      publish()
    }, () => onError('Could not load the stops.')),
    onSnapshot(col('ideas'), (snap) => {
      if (!current) return
      current = { ...current, ideas: snap.docs.map((item) => item.data() as TripIdea) }
      publish()
    }),
    onSnapshot(col('comments'), (snap) => {
      if (!current) return
      current = { ...current, comments: snap.docs.map((item) => item.data() as TripComment) }
      publish()
    }),
    onSnapshot(col('checks'), (snap) => {
      if (!current) return
      current = { ...current, checks: snap.docs.map((item) => item.data() as CheckItem) }
      publish()
    }),
    onSnapshot(col('bingo'), (snap) => {
      if (!current) return
      current = { ...current, bingo: snap.docs.map((item) => item.data() as BingoCell) }
      publish()
    }),
  ]
  return () => unsubs.forEach((stop) => stop())
}

export async function saveRemoteDoc(kind: 'stops' | 'ideas' | 'comments' | 'checks' | 'bingo', id: string, data: Record<string, unknown>, expectedUpdatedAt?: number) {
  const ref = doc(col(kind), id)
  await runTransaction(db(), async (tx) => {
    const snap = await tx.get(ref)
    if (expectedUpdatedAt != null && snap.exists() && snap.data().updatedAt !== expectedUpdatedAt) throw new EditConflict()
    tx.set(ref, data)
  })
}

export async function saveRemoteMeta(meta: TripMeta, expectedUpdatedAt: number) {
  await runTransaction(db(), async (tx) => {
    const snap = await tx.get(tripRef())
    if (snap.exists() && snap.data().updatedAt !== expectedUpdatedAt) throw new EditConflict()
    tx.set(tripRef(), meta)
  })
}

export async function deleteRemoteDoc(kind: 'stops' | 'ideas' | 'comments' | 'checks', id: string) {
  const { deleteDoc } = await import('firebase/firestore')
  await deleteDoc(doc(col(kind), id))
}

export async function replaceRemoteStops(stops: TripStop[], person: PersonKey) {
  const batch = writeBatch(db())
  const existing = await readRemote()
  const keep = new Set(stops.map((stop) => stop.id))
  for (const stop of existing?.stops ?? []) {
    if (!keep.has(stop.id)) batch.delete(doc(col('stops'), stop.id))
  }
  const stamp = Date.now()
  for (const stop of stops) batch.set(doc(col('stops'), stop.id), { ...stop, updatedAt: stamp, updatedBy: person })
  await batch.commit()
}

const ACCESS_KEY = 'brookhouser-trip-access'

function accessRef() {
  return doc(db(), 'families', getFamilyId(), 'tripAccess', TRIP_ID)
}

export function loadDemoAccess(): string[] {
  try {
    const raw = localStorage.getItem(ACCESS_KEY)
    const parsed = raw ? JSON.parse(raw) as unknown : []
    return Array.isArray(parsed) ? parsed.filter((item) => typeof item === 'string') : []
  } catch {
    return []
  }
}

export function saveDemoAccess(kidUids: string[]) {
  localStorage.setItem(ACCESS_KEY, JSON.stringify(kidUids))
}

export function watchTripAccess(onData: (kidUids: string[]) => void, onError: (message: string) => void): () => void {
  if (!firebaseMode()) {
    onData(loadDemoAccess())
    return () => {}
  }
  return onSnapshot(accessRef(), (snap) => {
    const uids = snap.exists() && Array.isArray(snap.data().kidUids) ? snap.data().kidUids.filter((item: unknown) => typeof item === 'string') : []
    onData(uids)
  }, () => onError('Could not load the trip approval list.'))
}

export async function saveTripAccess(kidUids: string[]) {
  if (!firebaseMode()) {
    saveDemoAccess(kidUids)
    return
  }
  await setDoc(accessRef(), { kidUids })
}

export function tripUsesFirebase(): boolean {
  return firebaseMode()
}

export { readRemote }
