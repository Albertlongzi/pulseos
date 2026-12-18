/** What the model reads about a run: the slice an engine cut out of a 3D phantom. */
import { describe, expect, it } from 'vitest'
import type { SpectrumRunRecord } from '@pulseos/sim-protocol'
import { summarize } from '../src/format.ts'

const run: SpectrumRunRecord = {
  id: 'run-1', rev: 1, seq: 'gre2d', engine: 'bmc', engineVersion: '1', phantom: 'brainweb-3d', settings: {}, resultKey: `sha256:${'a'.repeat(64)}`, seqHash: 'sha256:s',
  device: 'cpu', cached: false, timing: { totalMs: 1500 }, warnings: [], author: 'model', cause: 'test', kind: 'spectrum',
  spectrum: { points: 3, offsetRange: [-3.5, 3.5], m0: null, m0Scans: 0, min: { ppm: 0, z: 0.1 }, markers: [], mtrAsymPeak: null, pools: ['water'], b0: 3, tissues: ['gm', 'wm'], meanOf: ['gm', 'wm'] },
}

describe('summarize', () => {
  it('prints the slice the engine applied, with its thickness', () => {
    const text = summarize({ ...run, slice: { orientation: 'coronal', position: -2.5, thickness: 2, fov: [216, 180] } }, { defaultEngine: 'mrzero' })
    expect(text).toContain('Slice: coronal · -2.5 mm · FOV 216 × 180 mm, 2 mm thick (position from the phantom centre along the slice normal).')
  })

  it('writes a positive position with a sign, and says nothing for a whole-volume run', () => {
    expect(summarize({ ...run, slice: { orientation: 'axial', position: 3, thickness: 2, fov: [216, 216] } }, { defaultEngine: 'mrzero' })).toContain('Slice: axial · +3 mm · FOV 216 × 216 mm')
    expect(summarize(run, { defaultEngine: 'mrzero' })).not.toContain('Slice:')
  })
})
