# Issue 4 — Android Permissions & Full-Control Access

This update keeps Issues 1–3 and expands the in-app permission dashboard so the owner can review and enable supported Android capabilities.

## Added to the permission dashboard
- Camera runtime permission.
- All-files access status and the app-specific Android settings page.
- Usage-stats access status and Android settings shortcut.
- Modify-system-settings status and Android settings shortcut.
- Existing microphone, SMS, contacts, notifications, accessibility, overlay, notification-listener, and battery-optimization entries remain.

## Important Android security boundary
The app cannot silently grant itself protected permissions, bypass Android consent screens, or obtain root/system privileges from a normal APK. Runtime permissions must be approved by the user; special access must be enabled in Android Settings. Accessibility and notification/SMS access are highly sensitive and should only be enabled when the owner understands the access involved. `QUERY_ALL_PACKAGES`, `MANAGE_EXTERNAL_STORAGE`, SMS permissions, and Accessibility may also be subject to Google Play policy review if distributed through Play.

## Verification
- AndroidManifest XML parse: PASS
- Accessibility service XML parse: PASS
- Mirrored source copies: MATCH
- Flutter analyze / Kotlin Gradle compile / APK build / physical-device permission flow: NOT RUN (toolchain/device unavailable in this environment)
