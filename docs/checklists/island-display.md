# Island display and navigation checks

## Fullscreen on Windows

Use a fixed monitor for the island and leave **Hide in fullscreen** enabled unless a row says otherwise. Move the pointer away from the island. Allow 300 ms for foreground changes to settle. A two-second fallback checks for missed Windows events.

| Scenario | Expected behavior |
| --- | --- |
| Borderless game covering the island display | Hide on entry and return after leaving fullscreen. |
| Exclusive Direct3D game | Hide on the game display. Keep the island available on a different fixed display. |
| Browser F11 or fullscreen video | Hide and return when toggling within the same foreground window. |
| Presentation slide show | Hide when the foreground slide show covers the island display. Presentation mode alone leaves a windowed presenter visible. |
| Ordinary maximized window with a caption | Stay visible, including with an auto-hidden taskbar. |
| Switch between two fullscreen windows on the island display | Stay hidden throughout a brief Alt+Tab transition. |
| Move fullscreen playback between monitors | Follow the island display. Repeat with **Follow active window** enabled. |
| Unlock, resume or change display mode | Re-evaluate the foreground window and monitor. |
| Disable **Hide in fullscreen** | Remain visible unless manually hidden. |
| Manually hide, enter and leave fullscreen | Remain hidden until toggled back on. |
| Manually reveal during fullscreen | Stay visible for this fullscreen session and resume automatic hiding next time. |

The Rust tests cover monitor geometry, app eligibility and fullscreen decisions. Frontend tests cover visibility changes and manual overrides. The matrix also describes hardware checks for game and presentation behavior.

## Navigation and sizing

- Repeat at 100%, 125%, 150%, 175% and 200% scale with left, center and right anchors. Try a portrait monitor and a secondary display with a negative origin.
- Play short and long titles, update progress and notification badges, then rapidly switch among Home, Performance, Notes and All tools. Check that controls stay inside the shell and that the icon strip stays aligned.
- Reorder and hide tools. Scroll vertically or horizontally over the icons, including at both ends. A trackpad gesture and its momentum should advance once. Hide all optional tools and check that Home stays selected.
- Scroll inside a long note and check that the editor scrolls without switching tools. Use arrow keys, Home and End on a focused tab.
- Open Notes from the launcher with **notes**. Type two notes, switch between them, press Escape, reopen, and restart. Check the selected text and delete confirmation. A blank new draft should create no list entry.

## Appearance and shortcuts

- Preview Minimal, Compact and Expanded in Appearance. Switch to Media and Notification, try a black accent on Glass and minimum opacity, then discard. Verify no change in the island. Apply and restart to test persistence. Reset and apply to recover defaults.
- At 60 Hz and a higher refresh rate, enter and leave while expanding, dismiss during a tab change, then reopen. Check for a clipped outgoing view, a size jump or a stale click target. Repeat with reduced motion.
- In General, choose a secondary display and an edge anchor. Disconnect it, change the primary, then reconnect. Check the temporary primary fallback and restored anchor. Repeat with different scale factors and with Follow active window enabled.
- Record different shortcuts for Notes and Pomodoro. Try assigning the same chord twice, a reserved binding and a shortcut held by another app. Verify the old bindings still work, then clear and reset them.

## WebView2 recovery

The first three renderer failures within a minute reload the island. A fourth failure or an unsuccessful reload offers safe mode. A browser process failure gets one automatic restart per launch chain. A further browser failure offers safe mode. Declining exits. A failure in safe mode exits without a restart.

Choose Yes to use temporary defaults and skip background integrations. To start this way manually, quit Topglint completely and run `topglint.exe --safe-mode`. Settings writes are disabled. Quit and launch normally to resume with saved preferences. A backup exported in safe mode contains the temporary defaults.

Test in a disposable profile with no private content. Check renderer and browser failure paths separately. Compare the saved preferences file before and after safe mode. Share only the failure kind and recovery decision from the log. Omit unrelated log lines, paths and window content.
