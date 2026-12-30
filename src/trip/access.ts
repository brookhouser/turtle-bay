import { isWallyBay } from '../family/accounts'
import type { KidProfile, SessionData } from '../types'
import type { PersonKey } from './types'

export function tripPerson(session: SessionData | null, kid: KidProfile | null): PersonKey | null {
  if (!session) return null
  if (session.role === 'parent') {
    if (session.email === 'brookhouser@gmail.com') return 'kevin'
    if (session.email === 'bbrookhouser@gmail.com') return 'beth'
    return null
  }
  if (!kid) return null
  if (kid.googleEmail === 'sambrookhouser@gmail.com' || kid.nickname.trim().toLowerCase() === 'sam') return 'sam'
  if (isWallyBay(kid)) return 'wally'
  return null
}
