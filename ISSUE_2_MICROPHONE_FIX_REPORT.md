# ZXH-OFFICIAL-JARVIS — Issue 2 Microphone Fix

## Applied change
- Fixed the Flutter-to-Android method-channel contract: `VoiceService.startListening()` now forwards its `manual` flag to `MainActivity`.
- Explicit user microphone starts (`manual: true`) now correctly clear media-playback suppression, while automatic starts (`manual: false`) continue to defer recognition while music/media is active.
- Preserved the existing API fixes from Issue 1 and all original project files.

## Verification
- Source-level check confirms the Dart channel payload includes `manual` and Android reads the same key.
- ZIP CRC/integrity check passed.
- Flutter/Dart/Android build toolchain is unavailable in this environment; no APK build, analyzer, emulator, or physical microphone test is claimed.

## Remaining limitation
- `SpeechRecognizer` is still owned by `MainActivity`; the foreground service currently provides execution lifetime/notification only. If Android destroys the Activity/process, the active recognizer may stop. A true service-owned recognizer migration and device testing remain separate work.

## Follow-up completion pass
- Native one-shot recognition now releases its recognizer, pending restart callbacks, and microphone foreground service after a final result.
- One-shot recognition errors now perform the same cleanup rather than leaving a stale foreground service/session active.
- Speech availability now fails closed if the Android method channel returns `null`; the previous null fallback could incorrectly report speech as available.
- These changes are cumulative with Issue 1 endpoint validation/API fixes and the earlier Issue 2 manual-start flag fix.
- Remaining validation limitation: this environment has no Flutter/Dart/Gradle toolchain or Android device, so analyzer, tests, APK compilation, and real microphone/background behavior cannot be certified here. SpeechRecognizer remains Activity-owned; moving it into a service requires a separate engine/service lifecycle bridge and device validation, so this package does not claim process-death-resistant always-on listening.


## Follow-up hardening (2026-11-28)
- Foreground-service start failure is now returned to the native caller; microphone recognition does not proceed when the service launch call itself throws.
- The microphone foreground service catches foreground-promotion failures, logs them, and stops itself instead of remaining in a misleading state.
- The service now uses `START_NOT_STICKY`; it does not recreate a notification-only session after process death because it does not own/recreate SpeechRecognizer.
- These are source-level changes only. Android runtime behavior and Flutter/Gradle builds still require device/CI verification.
- Known architectural limitation remains: SpeechRecognizer is still owned by MainActivity, so process-death-resilient background recognition is not implemented.
