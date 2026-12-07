import { getApps, initializeApp } from 'firebase/app'
import { getAuth } from 'firebase/auth'
import { collection, doc, getFirestore, onSnapshot, setDoc } from 'firebase/firestore'
import { getFamilyId, getFirebaseConfig, firebaseMode } from '../lib/env'
import { maySaveStudy } from './access'
import { emptyStudy, type StudyState } from './engine'

const KEY = 'turtlebay.study.v1'
export const SAM_EMAIL = 'sambrookhouser@gmail.com'

function app() {
  return getApps().find((entry) => entry.name === '[DEFAULT]') ?? initializeApp(getFirebaseConfig())
}

function asStudy(value: unknown): StudyState | null {
  if (!value || typeof value !== 'object') return null
  const row = value as Partial<StudyState>
  if (typeof row.email !== 'string' || !row.subjects || typeof row.subjects !== 'object') return null
  return {
    email: row.email,
    name: typeof row.name === 'string' ? row.name : 'Sam',
    updatedAt: typeof row.updatedAt === 'number' ? row.updatedAt : 0,
    subjects: row.subjects,
  }
}

export function readLocalStudy(): StudyState[] {
  try {
    const raw = localStorage.getItem(KEY)
    if (!raw) return []
    const parsed = JSON.parse(raw) as unknown
    if (!Array.isArray(parsed)) return []
    return parsed.map(asStudy).filter((row): row is StudyState => Boolean(row))
  } catch {
    return []
  }
}

export function writeLocalStudy(state: StudyState): void {
  const next = readLocalStudy().filter((row) => row.email !== state.email)
  next.push(state)
  localStorage.setItem(KEY, JSON.stringify(next))
}

export function localStudyFor(email: string, name: string): StudyState {
  return readLocalStudy().find((row) => row.email === email) ?? emptyStudy(email, name)
}

export async function persistStudy(state: StudyState): Promise<'remote' | 'local' | 'skipped'> {
  const actor = firebaseMode() ? getAuth(app()).currentUser?.email : state.email
  if (!maySaveStudy(state.email, actor)) return 'skipped'
  const saved = { ...state, email: state.email.trim().toLowerCase() }
  writeLocalStudy(saved)
  if (!firebaseMode()) return 'local'
  const user = getAuth(app()).currentUser
  if (!user) return 'local'
  await setDoc(doc(getFirestore(app()), 'families', getFamilyId(), 'study', user.uid), saved)
  return 'remote'
}

export function watchStudy(onData: (rows: StudyState[]) => void, onError: (message: string) => void): () => void {
  if (!firebaseMode()) {
    onData(readLocalStudy())
    return () => {}
  }
  const user = getAuth(app()).currentUser
  const email = user?.email?.toLowerCase() ?? ''
  if (user && email === SAM_EMAIL) {
    return onSnapshot(
      doc(getFirestore(app()), 'families', getFamilyId(), 'study', user.uid),
      (snap) => {
        const row = snap.exists() ? asStudy(snap.data()) : null
        onData(row ? [row] : [])
      },
      () => onError('Could not load study progress. Firestore rules may still need a deploy.'),
    )
  }
  const rows = collection(getFirestore(app()), 'families', getFamilyId(), 'study')
  return onSnapshot(
    rows,
    (snap) => {
      const list: StudyState[] = []
      snap.forEach((child) => {
        const row = asStudy(child.data())
        if (row) list.push(row)
      })
      onData(list)
    },
    () => onError('Could not load study progress. Firestore rules may still need a deploy.'),
  )
}
