import { familyAccount } from '../family/roster'

export function maySaveStudy(stateEmail: string, actorEmail: string | null | undefined): boolean {
  const account = familyAccount(stateEmail)
  const actor = actorEmail?.trim().toLowerCase() ?? ''
  if (!account || !actor) return false
  if (account.role === 'kid' && account.key !== 'sam') return false
  return actor === account.email
}
