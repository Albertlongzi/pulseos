# @pulseos/sim-viewer

The Simulation page: host routes, plus a right-sidebar page in the DSH Web client that shows the session's simulated image, k-space and ADC signal, or the Z-spectrum and MTRasym of a spectral run.

## Host routes

All routes go through the authenticated DSH connection.

| Route | |
|---|---|
| `GET /api/pulseos.sim.state?sessionId=` | Runs, last failure, jobs with progress, engines with status and phantoms, defaults (including the default parameter set per phantom), revisions, and every parameter set (reread from disk; the page filters by phantom) |
| `GET /api/pulseos.sim.result?key=&part=image\|kspace\|signal\|spectrum\|meta` | A stored array (complex64 bytes, or float32 for `spectrum`, with the shape in `x-pulseos-shape`) or the result metadata. Immutable and cacheable. |
| `POST /api/pulseos.sim.run?sessionId=&rev=&engine=&phantom=&params=&slice=&orientation=&fov=` | Queue a simulation; replies `202 {id}` at once. `slice` (mm), `orientation` (`axial`, `coronal`, `sagittal`) and `fov` (mm, > 0) become the run's `settings`; omitted or empty means the engine's default. Returns 400 naming a bad slice value (nothing is queued) and 409 when there is no sequence or no such revision or engine. |
| `POST /api/pulseos.sim.cancel?sessionId=&id=` | Cancel a job, or every job of the session. |
| `POST /api/pulseos.sim.connect?engine=` | Start an engine and list its phantoms (Retry for an unavailable engine). |

## The page

The page type is `pulseos-simulation`, titled "Simulation".
- **When it opens.** It opens as a tab beside the Sequence tab when a simulation starts or lands live, from chat or from the page. Replayed history doesn't open it. If the user closes it, it stays closed for that session until they reopen it from the sidebar's "+" ("Sequence simulator") or click a `[[sim:...]]` chip.
- **Theme.** It follows DSH's active theme and uses the sequence viewer's tokens.

```
┌ rev [viewer (r3) ▾]  phantom [BrainWeb brain ▾]  params [BrainWeb tissues at 3 T (default) ▾]  [● mrzero ▾]  [▶ Simulate] ┐
├ ◌ Simulating r3 · brainweb-axial · repetition 23/64   ██████░░░░░░        [Cancel]       ┤  while a job runs
├ [stale] The Sequence tab shows another revision than this run (r2 → r3).  Simulate r3                      ┤  or failed / unavailable + Retry
├ run [latest (r3 · brainweb-axial) ▾]  [Image|k-space|Signal]  [|M| ∠]   [Reference in chat] ┤
│                                                                                           │
│                          canvas: |image|, ∠image, log|k| or |signal|                       │
│                                                                                           │
├ fat 513 ██████████████████████████  1.00                                                   ┤  mean per tissue
│ wm  207 ██████████                  0.40                                                   │
├ params brainweb-3t · mrzero 1.6.0 · cuda:0 · axial · +19.5 mm · FOV 217 × 217 mm · 1.04 s (graph 19 ms · simulate 691 ms · recon 1 ms) · 64×64 · FOV 256 mm ┘
```

**States**

| State | What the page shows |
|---|---|
| No sequence | "No sequence built yet" |
| No run yet | A button that simulates the viewer's revision on the default phantom |
| Running | A progress bar with the engine's own progress text (`repetition 23/64`, `offset 12/34`), and a queue count |
| Failed | The error, with Retry using the same revision, phantom, parameter set, engine and settings |
| Engine unavailable | The launcher error and stderr tail, with Retry |
| Stale | The shown run's revision differs from the one the Sequence tab shows (the latest when the tab has shown nothing); one click simulates that revision with the run's parameter set and settings |

**Views**

| View | Content |
|---|---|
| Image | Magnitude, or phase masked below 5% of the peak |
| k-space | Log magnitude |
| Signal | Magnitude per ADC line, in acquisition order. The k-space centre line is tinted. Hovering a line names its ADC element (`gre2d:readout.adc@slice=0,line=32`), taken from the sequence model. |

A spectral run (engine `bmc`) replaces the view tabs and the tissue table:

| View | Content |
|---|---|
| Z-spectrum | Z = Mz / M0 against the offset, from 0 to 1, with the highest offset on the left. Dashed lines mark the named points. Hovering names the nearest offset with its Z and MTRasym. |
| MTRasym | Z(−Δ) − Z(+Δ) at the offsets Δ ≥ 0 whose mirror was measured, in percent, with a zero line |

**Slice controls.** When the selected phantom is 3D (`dims[2] > 1` in the engine's listed phantoms; hidden while the phantom is unknown, and for `tubes`, `brainweb-axial` and `voxel`), the toolbar adds an orientation select, a slice position input and a FOV input, in mm. Empty means the engine's default (the placeholders read `mid-brain` and `full`). The position ranges over half the phantom's extent along the chosen normal (`SLICE_ORIENTATIONS` in `@pulseos/sim-protocol` names the axes); the FOV input takes up to the larger in-plane extent. Changing the engine or the phantom resets all three. They apply to a 2D sequence; a 3D sequence is simulated whole. The result footer states the slice the engine applied, from the run record (`axial · +3 mm · FOV 216 × 216 mm`), and Retry and "Simulate rN" send the settings of the run or failure they belong to, not the current inputs.

**3D spectral runs** (`bmc` on `brainweb-3d`, whose result has `tissues` and `maps` parts). Whole-volume result (a 3D sequence): the view splits in two. On the left, one axial slice coloured by each voxel's Z (or MTRasym, following the tab) at one offset, with an offset picker (default nearest +3.5 ppm) and a slice slider (default the slice with the most gray and white matter). On the right, the plot. Hovering a voxel plots that voxel's own Z-spectrum, its tissues' spectra mixed by their weights in it, over the dashed gm+wm mean, and labels the voxel with its tissue mix. Leaving the map returns to the mean. A one-slice result (`maps` `[T, 1, nv, nu]`, a 2D sequence) has no slice slider; the map is drawn at the slice's physical aspect ratio (a coronal slice of 216 × 180 mm is not square), and the voxel label counts voxels of the shown slice (`voxel u,v,0`).

Below the plot a table lists the minimum and the `APT`, `NOE` and `MT` points. The footer gives the number of offsets, their range, B0 and the parameter set's name. The tabs follow the kind of the shown run.

**Chat**

- "Reference in chat" inserts a `[[sim:r<rev>/<phantom>]]` chip into the composer.
- Typing `@` offers a "Simulation" group of recorded runs.
- `[[sim:r<rev>/<phantom>]]` tokens do not name a set: they resolve to the latest matching run.
- Sent chips render as "sim <phantom> r<rev>". Clicking one opens the page on that run.

**Follows the Sequence tab.** The revision picker's default option is `viewer (rN)`, the revision the Sequence tab shows, which differs from the latest when the user pins an older revision there. It reads `latest (rN)` until the Sequence tab has shown something. An explicit revision overrides it. The Sequence viewer publishes `{rev, seq}` per session through the client service `pulseosSeqShown` (`@pulseos/seq-protocol`: `ShownSequenceChannel`); it is the only writer, and the page, which injects the service optionally, only reads.

**Params picker.** Lists the sets made for the chosen phantom first, then the single-entry sets. Sets whose upstream YAML is not downloaded yet stay selectable; their title says the first simulation downloads them. Changing the phantom (or engine) resets the pick to that phantom's default. The result footer shows the set, and the run label does when it is not the phantom's default. Under an engine that simulates the water pool only (`exchange: false`, the default; `bmc` is `true`), sets with MT or CEST pools (`exchangePools > 0`) are left out. A toggle next to the picker, `MT/CEST sets (N)`, lists them in a group that says the engine uses their water pool only; the chosen set is always listed. A chosen set with pools gets a muted note beside the picker (`water pool only · 1 MT/CEST pool ignored`), and Simulate stays enabled. The footer of a run says how many pools the engine ignored (`RunParams.ignoredPools`). Under an exchange engine nothing is hidden and no note shows.

**Phantom picker.** An engine lists its phantoms only once it has started. Until then the picker offers the engine's default phantom and the phantoms already used.

## Model Experience

### Reference tokens the page inserts into user messages

#### What the model sees

Indirectly, through user text. "Reference in chat" and the `@` source insert `[[sim:r<rev>/<phantom>]]`. `@pulseos/sim-tools` adds the run summary for each token. The page itself sends nothing to the model.

#### Token effect

Indirectly, through user text: one short token per inserted reference, plus the summary `@pulseos/sim-tools` adds for it.

#### KV Cache effect

Indirectly, through user text, which is appended to the conversation.

## Known Limitations and Deferred Work

- **The UI spec is not from the UI Designer.** The UI Designer agent couldn't be invoked for this run (POS-14), so the layout above follows the M4 viewer spec and still needs design review.
- **Not yet built:**
  - a diff view between two runs;
  - a click on a signal line that selects the ADC in the Sequence tab (hover names it, but there is no cross-tab navigation);
  - window/level controls;
  - export of the arrays;
  - assistant-text highlighting of `[[sim:...]]`.
- **2D only.** Non-Cartesian trajectories are shown with the engine's adjoint reconstruction, and k-space as the image's FFT.
