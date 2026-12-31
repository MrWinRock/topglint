# Productivity checks on Windows

## Launcher

- Choose Commands with an empty query to see available shortcuts. Tab to a filter and press Space. Use the arrow keys to move through results. Typing and changing selection alone must leave every app closed.
- Try the same word as a command, application and filename. Use Apps and Files separately. Verify Enter opens the intended item and Ctrl+Enter reveals a file. Delete a disposable test file after it appears in results. Opening it should keep the launcher visible with a failure message.

## Clipboard

- Copy a sample image and text. Pin both. Use Tab and Space to toggle Pinned, then filter and copy each preview with Enter. Check that activating the unpin button only unpins.
- Clear unpinned items from the full list. A pinned item should remain until unpinned, explicitly removed or the session ends. Check a test copy from an app setting Windows clipboard-history exclusion flags. Neither view should capture it.

## Shelf

- Drop multiple files including a repeated path and two identically named files in separate directories. Only the repeated path should be skipped.
- Use the checkboxes, Ctrl+click or Space to select tiles. Drag a selected tile to a different folder and verify that all selected files are copied. Cancel a second drag with Escape. The originals and selection should stay intact.
- Move one selected file elsewhere. A new drag should fail as a batch. Restore the file and retry.

## Timer

- Edit the three Pomodoro wheels, then launch from the panel or by typing `pomodoro`. Durations are local to this device. Confirm an ordinary countdown still finishes independently.
- Pause, resume, skip and stop. After four work intervals the next break should be long. Put the machine to sleep through an active interval. Verify one reminder on wake and that the next interval waits for Play.

## Transfers

Follow [the reporting example](../transfers.md). Run two copies concurrently. Cancel one and check that the other continues. Stop a producer without a final update and verify the interrupted label after two minutes.
