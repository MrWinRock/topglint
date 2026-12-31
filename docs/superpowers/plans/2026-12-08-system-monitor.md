# System Monitor implementation plan

**Goal.** Help someone answer “Why is my PC slow?” from Quiera’s island. Opening Performance shows the busy resource and, for CPU and memory, the processes contributing most. The existing Controls tab stays focused on settings such as audio output and volume.

## First release

| Surface | Proposed behavior |
| --- | --- |
| Performance tab | On Windows, offer a hideable tab beside Controls in the default order. Show CPU utilization, physical memory used/total, GPU utilization when available, and network receive/send rates. Select a resource to see up to 60 seconds of history. |
| Process list | For CPU and memory, show the three busiest processes with their executable names and values. Label the rows as processes because one app can run several. Offer **Open Task Manager** for deeper inspection. |
| Idle island | Let the user pin one reading beside the clock. Default to no pin. A media activity, timer, meeting or other existing surface takes precedence. |
| Sampling | Sample once per second while the tab is visible. In idle mode, sample only the visible pinned metric every two seconds. Stop when neither surface needs data. History starts with the first observed sample and shows gaps after interruptions. |

The proposed defaults are Windows-first, local in-memory history and standard-user operation. Temperature sensors, FPS overlays, process termination and threshold alerts are later scope.

## Delivery sequence

### 1. Prove the readings on Windows

- [x] Add the native collector in `src-tauri/src/platform/windows/performance.rs`. Use the existing Windows bindings. Evaluate system time deltas for CPU, physical memory totals for RAM, interface byte counters for network, and Windows GPU Engine performance counters for GPU. Check the GPU path on a standard-user account before committing to its display.
- [x] Define CPU as a share of total logical processor capacity, RAM as total minus available physical memory, and per-process memory as working set. For GPU, aggregate engine activity per adapter and report the busiest engine, with the adapter name. For network, sum rates across active physical interfaces, excluding loopback and virtual duplicates. Label receive and send separately.
- [x] Put delta and ranking logic behind pure functions. Test first samples, counter resets, adapter changes, process exit and PID reuse. Treat unavailable readings as missing. An unavailable GPU must leave CPU, RAM and network usable.
- [x] On Windows, compare sustained idle and loaded readings against the corresponding Task Manager counters using matching units and definitions. Check network rates during a transfer and GPU selection on a multi-adapter machine when available.

### 2. Wire the sampler to island visibility

- [x] Add the portable command layer in `src-tauri/src/performance.rs`, register it in `src-tauri/src/lib.rs`, and expose typed calls through `src/ipc/performance.ts`. Extend the capability in `src-tauri/src/platform/mod.rs` and `src/ipc/capabilities.ts`. Keep macOS and Linux builds working with the capability disabled.
- [x] Use one frontend polling owner in `src/modules/performance/store.ts`. Request a snapshot for either the full panel or a single metric. Request process rankings only for the selected CPU or memory detail. Schedule the next poll after the previous call settles. Keep timestamped samples in a rolling 60-second window.
- [x] Keep prior native counters with each sampling session. Reset baselines on resume, a new session, or a long sampling gap. Ignore late responses after a surface change. A renderer reload must leave no repeating backend job.
- [x] Test with a fake clock and collector. Verify single-flight polling, no calls when hidden, no process enumeration for a pin, and a graph gap after resume. A CPU or GPU rate that needs a second observation should initially show a collecting state.

### 3. Ship the Performance tab

- [x] Add `performance` to `src/machine/island-machine.ts`, `src/island/tabs.ts` and `src/island/TabBar.tsx`. Gate visibility on the capability. Wire rendering, polling demand and bounded content dimensions in `src/island/Island.tsx`.
- [x] Add `src/modules/performance/PerformanceView.tsx` and module styles. Use four keyboard-selectable resource summaries and one detail chart. CPU and memory details include the process list. Network detail shows two labeled series. Show a text reading alongside each graph and human-readable units. Add English and French strings.
- [x] Add a dedicated Windows action to open Task Manager. Verify tab hiding and reordering, keyboard selection, small work areas, high display scaling, unsupported GPU and processes that exit between samples.

### 4. Add the idle pin and verify overhead

- [x] Add a single optional metric setting with a backward-compatible default in `src-tauri/src/settings.rs` and `src/ipc/settings.ts`. Provide pin/unpin in the Performance tab and a way to clear it in Settings. Hiding the tab should also suppress the pin and its polling.
- [x] Extend the idle clock layout and geometry for the value. Reserve enough width for changing digits. Test that a timer, media activity or fullscreen suppression removes the idle pin from view and releases its sampling demand.
- [ ] Run `pnpm test`, `pnpm build`, `cargo test` and `cargo clippy --all-targets -- -D warnings` (Cargo commands from `src-tauri`). Exercise a release build on Windows. Compare Quiera’s CPU and memory usage over five minutes each with the monitor closed, pinned and expanded. Record the hardware and results. Verify zero collector calls while hidden and unpinned. *(Automated checks, live counter validation, and release binary build complete; 3×5-minute interactive desktop overhead comparison remaining once the running Quiera instance is replaced with the release build.)*

**Release acceptance.** A standard Windows user can identify a sustained CPU or memory consumer, see network direction and rate, and open Task Manager. Hiding the island stops collection. A missing counter, sleep/resume or renderer recovery leaves the rest of the island functional.
