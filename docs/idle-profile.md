# Closed-island profile on Windows

This measures early idle after launch, including background startup tasks. Those tasks matter on a machine with a large file tree. A steady-state run after indexing completes will have a different baseline.

## Reproduce

Use Windows 11 x64 and PowerShell 7.4 or newer. Quit the installed copy before each run. Use a test account with agent integrations disconnected for older builds, which can rewrite hook paths on launch. The current benchmark sets `TOPGLINT_IDLE_BENCH` to skip that migration.

Build each revision with the same toolchain, settings and media session. Keep the island closed, the pointer stationary away from it and all panels hidden. Disable the launcher while leaving its file-index preference checked. Leave the Performance tab enabled with no metric pinned. Keep notification access on.

```powershell
pnpm install --frozen-lockfile
pnpm build
cargo build --release --locked --features tauri/custom-protocol --manifest-path src-tauri/Cargo.toml
./scripts/measure-idle.ps1 -Exe ./src-tauri/target/release/topglint.exe -Seconds 60
```

The script starts a fresh app process, warms up for 15 seconds, samples Windows counters twice, then stops that instance. Counter collection adds a few seconds to the interval. CPU is elapsed processor time divided by wall time, with 100% equal to one logical core. Working set is resident memory at the end of the interval. Thread context switches per second are a scheduling proxy for wakeups. They include preemptions and exclude threads missing from either snapshot. These figures cover the native host only and exclude WebView2 subprocesses.

## Results

Windows 11 Pro build 26300, Ryzen 7 5700X3D, 16 logical processors, 32 GB RAM, Windows notification polling fallback, existing media session. Baseline used the working tree at cfeaece with the user's pending edits. Single runs on a live development machine, with other builds overlapping the baseline, give indicative figures. File cache state and other activity can affect them.

| Build | Measured seconds | CPU, % of one core | Working set, MiB | Thread switches/s |
| --- | ---: | ---: | ---: | ---: |
| Before | 64.36 | 14.91 | 88.76 | 1,056.6 |
| After | 64.06 | 5.88 | 58.79 | 618.9 |

In this setup, host CPU fell by 61%, working set by 30 MiB and thread switches by 41%. The before run included an unnecessary drive scan. Machines with launcher indexing enabled will still incur that cost.

## What changed

- The file indexer was scanning fixed drives with the launcher disabled. Both launcher and file search must now be enabled. Turning either off clears the index and cancels an outstanding walk.
- The Performance tab used to collect all metrics every two seconds even when closed. Full history now warms only while expanded. An idle pin still samples its own metric. After a long idle the graph fills from fresh samples.
- The pointer thread parks when pass-through is off and backs off from 16 ms to 80 ms while stationary outside. Motion, dragging and hover use the fast cadence once detected.
- An empty calendar needs no reminder poll. The island subscribes to the notification count, while only the open list needs full history. The Windows notification fallback uses one worker and event bursts share a pending refresh.

## Regression checks

`src/island/idle.test.ts` advances eight hours on a simulated clock. It checks that panel sampling stops, a timer rings, a notification reaches the session store and reopening Performance starts a fresh history. Native pointer tests cover hover, drag and click-through. For a hardware soak, repeat with the real timer, leave Topglint closed, deliver a Windows toast, and reopen Performance and Notifications. Check the timer, toast, search field and graph after sleep/resume.

## Pointer wakeups on Windows

Run `cargo test --locked --manifest-path src-tauri/Cargo.toml measure_pointer_wakeups -- --ignored --nocapture --test-threads=1`.
This isolates the waiting strategy in a Rust worker. Each case counts timeout wakes during 3.2 seconds of inactivity, including the final partial interval, then delivers ten simulated motion signals 5 to 45 ms after parking.

| Strategy | Idle wakes per second | Median signal to worker | Maximum |
| --- | ---: | ---: | ---: |
| Previous 80 ms poll | 10.88 | 68.249 ms | 88.739 ms |
| Mouse signal and 500 ms fallback | 2.18 | 0.012 ms | 0.015 ms |
| Mouse signal and 1 s fallback on saver | 1.24 | 0.011 ms | 0.014 ms |

This single Windows run measures thread scheduling only. Actual input delivery, hover dwell, rendering, whole-app wakeups and energy use are outside the measurement. Movement and dragging retain the 16 ms check. Registration failure falls back to 80 ms. The hidden window releases its raw mouse registration on loop exit and renews it after resume and unlock.

To check a laptop, choose Auto in General, disconnect AC, leave Performance closed, then reconnect. Check reduced animation and slower background sampling on battery, normal operation on AC, and timer completion and alerts in both states. Repeat after sleep and after reconnecting a mouse. Check that a stationary pointer over the island opens it once and leaves underlying tabs clickable elsewhere.
