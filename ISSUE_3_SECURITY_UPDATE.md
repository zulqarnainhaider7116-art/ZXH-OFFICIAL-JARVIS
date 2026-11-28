# ZXH OFFICIAL JARVIS — Issue 3 Security Update

This cumulative source package contains Issue 1 (API handling), Issue 2 (voice-session handling), and Issue 3 changes.

## Issue 3 changes
- Added `flutter_secure_storage` for sensitive credentials.
- AI provider API key, Telegram bot token, and Home Assistant long-lived token are now read from secure storage via in-memory caches.
- Existing credentials are migrated from SharedPreferences on startup. The plaintext preference is removed only after the secure write succeeds.
- If secure storage is temporarily unavailable during migration, startup remains available and the legacy value is retained rather than deleted.
- Credential setters write to secure storage before updating the in-memory cache.

## Validation status
- Source-level checks and archive CRC validation are performed for this package.
- Flutter/Dart/Gradle are not installed in the current build environment. `flutter pub get`, `flutter analyze`, unit tests, Android compilation, APK build, and on-device credential migration tests have NOT been run.
- `pubspec.lock` will be resolved by `flutter pub get` on the next Flutter build because this environment cannot resolve Dart packages.
