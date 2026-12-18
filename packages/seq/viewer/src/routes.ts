/**
 * HTTP paths served by the viewer's host face; all take `sessionId`, most take `rev` and an optional
 * `sequence` (default: the session's active sequence).
 */
export const STATE_PATH = '/api/pulseos.state'
export const MODEL_PATH = '/api/pulseos.model'
export const RECIPE_PATH = '/api/pulseos.recipe'
export const SEQ_PATH = '/api/pulseos.seq'
export const BUILD_PATH = '/api/pulseos.build'
/** POST: `op` = create (`title`, optional `start` = empty | recipe | copy), select, rename (`title`) or delete, with `sequence` naming the target. */
export const SEQUENCES_PATH = '/api/pulseos.sequences'

/** How a sequence created from the viewer starts. */
export type SequenceStart = 'empty' | 'recipe' | 'copy'

/** One sequence in {@link ViewerState.sequences}. */
export interface ViewerSequence {
  id: string
  title: string | null
  /** Sequence name of the latest revision, or null before the first build. */
  seq: string | null
  latestRev: number | null
  building: boolean
}

/** Response of {@link STATE_PATH}. */
export interface ViewerState {
  /** Sequences of the session in creation order. */
  sequences: ViewerSequence[]
  /** The sequence the other fields describe: the active one, or the one the request named. */
  sequence: string
  /** The session's active sequence. */
  active: string
  revisions: import('@pulseos/seq-protocol').RevisionRecord[]
  lastFailure: (import('@pulseos/seq-protocol').BuildFailedRecord & { afterRev: number | null }) | null
  building: boolean
  profile: { id: string; title: string; limits: Record<string, number> }
}
