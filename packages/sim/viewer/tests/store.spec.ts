/** The request the panel sends: the run route's query for the picks, and for a retry of a recorded run. */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { NO_SLICE, SimStore, slicePicks } from '../src/client/store.ts'

let posted: URL[]

beforeEach(() => {
  posted = []
  vi.stubGlobal('document', { baseURI: 'http://host/' })
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    if (init?.method === 'POST') {
      posted.push(new URL(input))
      return Promise.resolve(new Response(JSON.stringify({ id: 'j1' }), { status: 202 }))
    }
    return Promise.resolve(new Response(JSON.stringify({ runs: [], lastFailure: null, jobs: [], engines: [], revisions: [], defaults: { engine: 'fake', phantom: 'brain-cest', params: {} }, paramSets: [] })))
  })
})
afterEach(() => { vi.unstubAllGlobals() })

describe('simulate', () => {
  it('sends no slice values until they are picked', async () => {
    const store = new SimStore('s1')
    await store.simulate()
    expect([...posted[0]!.searchParams.keys()]).toEqual(['sessionId'])
  })

  it('sends the picked slice, orientation and FOV', async () => {
    const store = new SimStore('s1')
    store.setPick({ phantom: 'brain-cest', slice: -12.5, orientation: 'sagittal', fov: 120 })
    await store.simulate()
    expect(Object.fromEntries(posted[0]!.searchParams)).toEqual({ sessionId: 's1', phantom: 'brain-cest', slice: '-12.5', orientation: 'sagittal', fov: '120' })
  })

  it('sends a slice position of 0, which is a pick and not the default', async () => {
    const store = new SimStore('s1')
    store.setPick({ slice: 0 })
    await store.simulate()
    expect(posted[0]!.searchParams.get('slice')).toBe('0')
  })

  it('re-runs a record with its own settings, not the current picks', async () => {
    const store = new SimStore('s1')
    store.setPick({ slice: 5, orientation: 'coronal', fov: 90 })
    await store.simulate({ rev: 2, phantom: 'brain-cest', ...slicePicks({ slice: -3, orientation: 'sagittal' }) })
    expect(Object.fromEntries(posted[0]!.searchParams)).toEqual({ sessionId: 's1', rev: '2', phantom: 'brain-cest', slice: '-3', orientation: 'sagittal' })
    await store.simulate({ ...slicePicks({}) })
    expect([...posted[1]!.searchParams.keys()]).toEqual(['sessionId'])
  })

  it('goes back to the engine defaults when the picks are reset', async () => {
    const store = new SimStore('s1')
    store.setPick({ slice: 5, orientation: 'coronal', fov: 90 })
    store.setPick({ phantom: 'tubes', ...NO_SLICE })
    await store.simulate()
    expect(Object.fromEntries(posted[0]!.searchParams)).toEqual({ sessionId: 's1', phantom: 'tubes' })
  })
})
