/** What the chat model reads about a run. */
import { describe, expect, it } from 'vitest'
import type { SimRunRecord } from '@pulseos/sim-protocol'
import { summarize } from '../src/format.ts'

const run = (ignoredPools?: number) => ({
  id: 'r', rev: 1, seq: 'gre2d', engine: 'mrzero', engineVersion: '1', phantom: 'tubes', settings: {}, cached: false, device: 'cpu', timing: {}, warnings: [],
  params: { set: 'arginine', hash: 'sha256:x', entries: { '*': 'arginine' }, ...(ignoredPools === undefined ? {} : { ignoredPools }) },
  grid: { nx: 8, ny: 8, fov: [0.2, 0.2], cartesian: true, samplesPerAdc: 8, adcCount: 8 },
  stats: { signalPeak: 1, echoPeak: 1, centreLine: 4, imageMax: 1, imageMean: 0.1, noiseStd: 0, tissueMeans: {}, simResolution: 8, repetitions: 8 },
}) as unknown as SimRunRecord

describe('summarize', () => {
  it('says how many MT/CEST pools the engine ignored and which engine simulates exchange', () => {
    expect(summarize(run(1), { defaultEngine: 'mrzero' })).toContain('1 MT/CEST pool ignored: the mrzero engine simulates the water pool only. Engine bmc simulates exchange.')
    expect(summarize(run(3), { defaultEngine: 'mrzero' })).toContain('3 MT/CEST pools ignored')
  })

  it('says nothing when no pool was ignored', () => {
    expect(summarize(run(), { defaultEngine: 'mrzero' })).not.toContain('MT/CEST')
  })
})
