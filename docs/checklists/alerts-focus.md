# Notification groups, actions and focus

Windows [UserNotificationListener](https://learn.microsoft.com/en-us/uwp/api/windows.ui.notifications.management.usernotificationlistener) provides access to [notification visuals and expiry](https://learn.microsoft.com/en-us/uwp/api/windows.ui.notifications.notification). Its API has no method to invoke another app’s buttons or send inline input. The Windows view therefore offers open, dismiss, mute and detected links. A live toast also supports a separate confirmed **Dismiss in Windows** action through the listener. An adapter must supply actual callbacks before the view offers Send or custom actions. Drafts live only in the mounted row. Topglint never parses commands from message text.

## Manual checks

- Send several alerts with the same title from one app, then a differently titled alert and one from another app. Confirm separate groups, newest text and counts. Windows titles are a heuristic for sender identity. Identical titles within an app may coincide. Blank titles stay separate.
- Expand a group and send another matching alert. Confirm the group remains expanded, then dismiss one older alert. Check that Windows still retains it. Confirm **Dismiss in Windows** on another test alert. Verify it leaves Windows while its local history remains and its source action disappears.
- Open Notifications with no history. Choose Focus, set exceptions, then select a duration. Verify the countdown after switching tabs. During focus, check that history still updates without previews and that saved app mutes remain intact.
- With Windows Do Not Disturb on, verify notification previews and sounds remain suppressed even for exceptions. Turn Do Not Disturb off and test low battery and agent sound exceptions independently.
- Stop early and verify prior mutes and sound preferences. Repeat with the computer asleep across the deadline. A new session after application restart begins without active focus.
- Use the test provider in alerts.test.ts to check reply support, expiry, and draft retention after failure. A Windows toast with buttons should never display an inline reply field.
