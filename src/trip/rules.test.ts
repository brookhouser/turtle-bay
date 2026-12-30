import { readFileSync } from 'node:fs'
import { afterAll, beforeAll, beforeEach, describe, it } from 'vitest'

const emulated = Boolean(process.env.FIRESTORE_EMULATOR_HOST)
import {
  assertFails,
  assertSucceeds,
  initializeTestEnvironment,
  type RulesTestEnvironment,
} from '@firebase/rules-unit-testing'
import { doc, getDoc, setDoc } from 'firebase/firestore'

const rules = readFileSync(new URL('../../firestore.rules', import.meta.url), 'utf8')
const tripPath = 'families/turtlebay/trips/road2027'
const accessPath = 'families/turtlebay/tripAccess/road2027'

let env: RulesTestEnvironment

function google(email: string) {
  return {
    email,
    email_verified: true,
    firebase: { sign_in_provider: 'google.com' as const, identities: { 'google.com': [email] } },
  }
}

function password(email: string) {
  return {
    email,
    email_verified: false,
    firebase: { sign_in_provider: 'password' as const, identities: { email: [email] } },
  }
}

beforeAll(async () => {
  if (!emulated) return
  env = await initializeTestEnvironment({
    projectId: 'turtle-bay-rules',
    firestore: { rules, host: '127.0.0.1', port: 8080 },
  })
})

beforeEach(async () => {
  if (!emulated) return
  await env.clearFirestore()
  await env.withSecurityRulesDisabled(async (context) => {
    const db = context.firestore()
    await setDoc(doc(db, tripPath), { title: 'Sample', seeded: true })
    await setDoc(doc(db, accessPath), { kidUids: ['wally-bay'] })
    await setDoc(doc(db, 'families/turtlebay/kids/wally-bay'), { nickname: 'Bay', googleEmail: '' })
  })
})

afterAll(async () => {
  if (emulated) await env.cleanup()
})

describe.skipIf(!emulated)('trip access rules', () => {
  it('lets parents and approved kids read and write the trip', async () => {
    const kevin = env.authenticatedContext('kevin', google('brookhouser@gmail.com')).firestore()
    const beth = env.authenticatedContext('beth', google('bbrookhouser@gmail.com')).firestore()
    const sam = env.authenticatedContext('sam', google('sambrookhouser@gmail.com')).firestore()
    const wallyGoogle = env.authenticatedContext('wally-google', google('wilsonbrookhouser@gmail.com')).firestore()
    const wallyBay = env.authenticatedContext('wally-bay', password('bay@kid.turtlebay.app')).firestore()
    await assertSucceeds(getDoc(doc(kevin, tripPath)))
    await assertSucceeds(setDoc(doc(beth, tripPath), { title: 'Sample', seeded: true }))
    await assertSucceeds(getDoc(doc(sam, tripPath)))
    await assertSucceeds(getDoc(doc(wallyGoogle, tripPath)))
    await assertSucceeds(setDoc(doc(wallyBay, `${tripPath}/stops/sample`), { name: 'Sample stop' }))
  })

  it('denies a self-created kid doc that claims a family nickname or email', async () => {
    await env.withSecurityRulesDisabled(async (context) => {
      await setDoc(doc(context.firestore(), 'families/turtlebay/kids/stranger'), {
        nickname: 'wally',
        googleEmail: 'wilsonbrookhouser@gmail.com',
        turtle: { name: 'Jeff' },
      })
    })
    const stranger = env.authenticatedContext('stranger', password('wally@kid.turtlebay.app')).firestore()
    await assertFails(getDoc(doc(stranger, tripPath)))
    await assertFails(setDoc(doc(stranger, `${tripPath}/stops/nope`), { name: 'Nope' }))
  })

  it('denies strangers and signed-out readers', async () => {
    const stranger = env.authenticatedContext('other', google('stranger@example.com')).firestore()
    const anon = env.unauthenticatedContext().firestore()
    await assertFails(getDoc(doc(stranger, tripPath)))
    await assertFails(getDoc(doc(anon, tripPath)))
  })

  it('does not let a kid approve their own bay', async () => {
    const kid = env.authenticatedContext('new-kid', password('new@kid.turtlebay.app')).firestore()
    await assertFails(setDoc(doc(kid, accessPath), { kidUids: ['new-kid'] }))
    const parent = env.authenticatedContext('kevin', google('brookhouser@gmail.com')).firestore()
    await assertSucceeds(setDoc(doc(parent, accessPath), { kidUids: ['wally-bay', 'new-kid'] }))
    await assertSucceeds(getDoc(doc(kid, tripPath)))
  })

  it('still lets a kid write only their own bay, and keeps study closed to password bays', async () => {
    const kid = env.authenticatedContext('wally-bay', password('bay@kid.turtlebay.app')).firestore()
    await assertSucceeds(setDoc(doc(kid, 'families/turtlebay/kids/wally-bay'), { nickname: 'Bay', googleEmail: '' }))
    await assertFails(setDoc(doc(kid, 'families/turtlebay/kids/other'), { nickname: 'Other' }))
    await assertFails(setDoc(doc(kid, 'families/turtlebay/study/wally-bay'), { email: 'bay@kid.turtlebay.app' }))
  })
})
