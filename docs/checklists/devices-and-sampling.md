# Devices and sampling checks

## Stationary pointer

Run the timing test alone on the target Windows host, preferably on an idle machine.

```powershell
cargo test --manifest-path src-tauri/Cargo.toml measure_pointer_wakeups -- --ignored --nocapture --test-threads=1
```

Each mode parks a worker for 3.2 seconds with no input, counts returns from park_timeout (including the final shortened wait), then measures ten simulated packets delivered 5–45 ms into a wait. The baseline polls at 80 ms. With a subscription, the sender unparks the worker and the timeout falls back to 500 ms normally or 1 second in power saver. Compare measured wakes per second and median and maximum delivery delays. These timings isolate worker scheduling. They exclude input driver delivery, pointer sampling, hover dwell, UI rendering and all other threads. Use the [closed-island profile](../idle-profile.md) for process counters.

- [ ] Toggle pass-through off. Check that moving the pointer no longer activates the worker. Turn it on again and check hover, click and drag.
- [ ] Disconnect and reconnect a mouse. Resume after sleep and verify hover detection on the first motion. Check that fallback sampling still catches the pointer if a packet is missed.
- [ ] On battery with automatic saving, verify that background device checks slow from 15 s to 30 s and pinned performance reads take twice as long between samples. Check that a timer and an important alert still fire on time. Restore AC power and repeat. Verify that the active Performance panel and manual device refresh remain responsive.

## Performance

- [ ] Select Auto, 1 s, 2 s and 3 s in Usage history. Reopen the panel after relaunch and check the saved selection. Auto uses 1 s in the panel and 2 s in the background.
- [ ] Compare the GPU, CPU, memory percentage and download rate in the pin and panel. Disconnect networking. Empty interfaces and unavailable GPU counters should produce missing readings and graph gaps. Real zero readings should stay visible. Test with a Windows VM that exposes no GPU Engine counters.
- [ ] Delay the snapshot reply by over 3 seconds and check for a stale status. Restore replies and verify recovery. Suspend and resume to check that rates reestablish their baseline.

## Bluetooth and audio

- [ ] Connect a Bluetooth peripheral without a battery report. Check for “No battery data”. A scan timestamp describes when Topglint last read a Windows value. A peripheral can report less often.
- [ ] Set the warning threshold above the current charge. Check one alert. Disconnect and reconnect the device while the charge remains low. Check that the disconnected card shows the last known percentage and its age, and no second warning appears. Recharge above the threshold, then discharge again. A new alert should appear. Zero disables warnings. Disconnected cards expire after one hour. The cache lasts for the app session.
- [ ] With two outputs, use Tab and Enter to open the picker. Try the arrow keys, Home, End, Escape and Space. Compare the confirmed output to Windows Sound settings. Unplug an endpoint while selecting it and verify a refresh or error, then retry with a connected device.

## Capture status

- [ ] Without recording media, compare a live camera preview and a Windows microphone input level meter against the orange microphone dot and green camera dot. Check simultaneous use and independent release. Toggling microphone mute alone should never create an indicator.
- [ ] Check the Devices header for explicit statuses. Disable access in Windows privacy settings, close the preview and restore permission. Verify the indicator clears on the next successful read. Windows Capability Access Manager metadata can be incomplete or delayed. A missing or denied capability reports unavailable. Topglint reads only metadata and sends two nullable flags to the interface.
