import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'

const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')

describe('trip firestore rules', () => {
  it('opens only the Brookhouser road trip path, and only to the family checks', () => {
    expect(rules).toContain('match /families/{familyId}/trips/{tripId}')
    expect(rules).toContain("familyId == 'turtlebay' && tripId == 'road2027' && canPlanTrip()")
    expect(rules).toContain('function canPlanTrip()')
    expect(rules).toContain('isParent() || isSamGoogle() || isWallyGoogle() || isFamilyKidBay()')
    expect(rules).toContain('wilsonbrookhouser@gmail.com')
    expect(rules).toContain('sambrookhouser@gmail.com')
  })

  it('does not let a signed-in stranger read the trip', () => {
    const tripBlock = rules.slice(rules.indexOf('match /families/{familyId}/trips/{tripId}'))
    expect(tripBlock).not.toContain('allow read, write: if signedIn()')
    expect(tripBlock).not.toContain('allow read: if true')
  })
})
