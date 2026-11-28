# ZXH-OFFICIAL-JARVIS — Deep Scan & Patch Report

**Input:** `Jarvis-1.0.2.zip`  
**Archive integrity:** ZIP CRC check passed  
**Files inspected by inventory/static scan:** 140 original files (80 Dart, 3 Kotlin, 11 XML, Android Gradle/configuration, tests, assets, README and package manifests).  
**Patch output:** source archive plus this report and a new GitHub Actions workflow.

## Executive result

The supplied archive was not the same source state as the earlier GitHub branch discussed in chat. This audit is based on the uploaded ZIP itself.

The archive contained several concrete regressions in the requested priority paths. The changes below address the model default/migration, bounded API retry/fallback, language prompting, microphone permission failure handling, one-shot-vs-continuous listening, rapid native recognizer restart loops, explicit START/STOP behavior, and missing CI workflow.

**This is a patched source package, not a certified production release.** Flutter/Dart/Gradle toolchains are not installed in the current execution environment, so `flutter analyze`, `flutter test`, Kotlin compilation, and APK generation could not be run here. The added CI workflow runs those checks on GitHub. Do not treat static checks as proof of device-level behavior.

## Confirmed defects found and changes made

### 1. Gemini and network handling

**Found**
- Gemini provider preset still selected `gemini-2.0-flash`.
- Existing installations could retain the retired model in SharedPreferences even after the preset was changed.
- Streaming and non-streaming calls had separate behavior: streaming did not retry HTTP overload responses, while the shared non-streaming request used a 60-second timeout and no retry/fallback.
- The stream path always emitted an Authorization header, including empty local-backend keys.
- The stream response could remain idle after the initial connection without an idle timeout.
- No user-configurable fallback model field existed.

**Changed**
- Default and migrated Gemini model: `gemini-3.8-flash`.
- Added a persisted fallback model setting, defaulting to `gemini-3.1-flash-lite` for Gemini.
- Added fallback model field to Settings UI.
- Shared request path now trims the API key, validates the endpoint, omits empty Bearer headers, retries transient HTTP/network/timeout failures, and falls back to the configured Gemini model.
- Non-streaming requests use a bounded overall 50-second budget and 25-second per-attempt cap.
- Streaming HTTP transient failures (and Gemini 404 when a fallback is configured) fall back to the shared retry path; stream chunks have a 35-second idle timeout.
- Chat and JARVIS intent prompts explicitly request language/script matching for Urdu, Hindi, Roman Urdu, and English.

### 2. Microphone and continuous voice

**Found**
- Microphone permission request exceptions were treated as permission granted.
- Native speech availability check failures were also treated as available.
- Home screen mic used `continuous: false`, copied the final transcript into the input field, and did not automatically submit it to the active mode.
- `VoiceService.startListening` ignored the supplied `continuous` argument and always sent `continuous: true` to Kotlin.
- Native recognizer restarted after no-match/speech-timeout at 50 ms and busy/client errors at 120 ms, which can create a restart loop.
- Native callbacks could still publish results after a session had been stopped.
- The app defaulted `jarvisAlwaysOn` to true and `main.dart` automatically armed listening at cold launch, without a fresh explicit START action.
- The archive declared `FOREGROUND_SERVICE_MICROPHONE` permission but did not declare an app-owned microphone foreground service.
- Brain Dump and Polyglot one-shot dictation callers relied on the default continuous mode and did not consistently stop the recognizer after a final result.

**Changed**
- Permission and availability failures now fail closed and log a diagnostic rather than pretending the mic is ready.
- Home screen voice input is continuous until the user explicitly taps STOP; non-empty finalized transcripts are submitted to the current Agent/Chat/JARVIS mode.
- `VoiceService` now respects the requested continuous/one-shot mode and serializes concurrent start/stop requests.
- Brain Dump and Polyglot use one-shot recognition and stop after final results; their active mic is stopped when the widget is disposed.
- Native restart delay is now bounded/exponential (500 ms up to 8 seconds), and stale callbacks are ignored after the session ends.
- Android 14+ recognition intents request language detection for `ur-PK`, `hi-IN`, `en-US`, and `en-GB` when the recognition provider supports it.
- Cold launch no longer automatically starts the microphone; the default Always-On setting is off.
- Added `LiveVoiceForegroundService` with a persistent notification and microphone foreground-service type, started only by an explicit live-session start and stopped by explicit Stop.
- HUD action label now clearly reads `START LIVE SESSION` / `STOP LIVE SESSION`.

### 3. Speech output / barge-in

**Changed**
- Urdu/Hindi-script TTS skips the English neural voice path and asks the installed Android TTS engine for `ur-PK` / `hi-IN`, falling back to the device voice if the locale is unavailable.
- Existing partial-result barge-in behavior remains: non-empty speech recognition text stops current TTS.

**Important platform limitation**
- This patch does **not** claim true zero-latency barge-in or verified acoustic echo cancellation. Android's `SpeechRecognizer` API owns its internal audio capture session and does not expose an `AudioRecord` session ID that this app can reliably attach `AcousticEchoCanceler` to. True echo-cancelled full duplex requires a custom audio-capture/STT pipeline or a provider-specific implementation.
- The foreground service added here supplies a foreground execution lifetime/notification, but the `SpeechRecognizer` instance is still owned by `MainActivity`. `MainActivity.onDestroy()` stops it. Therefore, this revision improves minimized-session eligibility while the activity/process remains alive; it does **not** guarantee recognition survives every activity/process destruction or device-vendor background restriction. A fully service-owned recognizer and Flutter-engine bridge remains required for that stronger guarantee.
- Urdu/Hindi recognition depends on the installed Android speech provider and language packs. Android 14 language detection extras are best-effort; older Android versions/providers may not support automatic multilingual detection.

### 4. Startup greeting and proactive messages

**Found**
- `VoiceService.playDefaultGreetingOnce` and `JarvisService.speakGreeting` have per-instance/session guards, but proactive scheduled suggestions are a separate feature and can legitimately speak reminders. They are not all equivalent to a startup greeting.
- The persisted Always-On default caused the microphone to start at cold launch.

**Changed**
- Cold launch now leaves the microphone off until the user explicitly starts a session.
- Existing one-time greeting guards were retained. Scheduled proactive reminders were not globally disabled because that would remove an advertised feature rather than fix duplicate startup greetings.

### 5. One-shot dictation clients

**Found**
- Brain Dump and Polyglot called the shared voice service without explicitly selecting one-shot mode. Because the shared service had effectively forced continuous listening, those screens could leave the microphone running after the user had finished dictating.
- Polyglot callback called `setState` without first checking whether the widget was still mounted.

**Changed**
- Both screens explicitly request one-shot listening, stop after final results, guard widget lifecycle, and stop listening on disposal.

### 6. Build / release automation

**Found**
- The supplied archive had no `.github/workflows/ms-zxh-release.yml`, despite release automation being part of the requested project.
- Existing Android release configuration signs release builds with the debug signing configuration.

**Changed**
- Added `.github/workflows/ms-zxh-release.yml` to run dependency resolution, `flutter analyze`, `flutter test`, release APK build, and artifact upload. Test/analyze/build failures are blocking.
- Follow-up archive check found the source ZIP contains only `gradle-wrapper.properties`, not `gradlew` or `gradle-wrapper.jar`. Updated CI to provision Gradle 9.1.0 and generate the missing wrapper after Flutter dependency resolution, before invoking the Flutter APK build.
- Updated README's deprecated Gemini model reference.

**Still required for store distribution**
- Configure a private production signing key through GitHub Actions secrets and replace debug signing. The included APK workflow is suitable for CI artifact generation, not a Play Store signing setup.

## Files modified

1. `lib/services/settings_service.dart` — Gemini default, legacy-model migration, fallback preference, Always-On default off.
2. `lib/services/ai_service.dart` — retry/fallback request path, stream recovery/idle timeout, language matching prompts.
3. `lib/services/voice_service.dart` — fail-closed permissions, start/stop serialization, one-shot mode support, Urdu/Hindi TTS routing.
4. `lib/screens/home/home_screen.dart` — continuous voice session, finalized transcript submission, START/STOP tooltip.
5. `lib/screens/settings/settings_screen.dart` — fallback model field and persistence.
6. `lib/widgets/jarvis_hud_widget.dart` — explicit START/STOP Live Session label.
7. `lib/widgets/brain_dump_dialog.dart` — one-shot dictation and lifecycle stop.
8. `lib/widgets/polyglot_diplomat_dialog.dart` — one-shot dictation, final-result stop, mounted guard.
9. `lib/main.dart` — no silent Always-On microphone start at cold launch.
10. `android/app/src/main/kotlin/com/privateagent/private_agent/MainActivity.kt` — recognizer session guard, exponential restart delay, language-detection extras, foreground-service lifecycle calls.
11. `android/app/src/main/AndroidManifest.xml` — microphone foreground service declaration and `Ms ZXH` app label.
12. `android/app/src/main/kotlin/com/privateagent/private_agent/LiveVoiceForegroundService.kt` — new foreground notification service.
13. `README.md` — update deprecated model reference.
14. `.github/workflows/ms-zxh-release.yml` — new CI/analyze/test/APK workflow.

## Additional risks surfaced by static scan (not represented as fixed)

- Empty `catch` blocks were present in numerous services (including overlay, todo, memory, polyglot, security alert, app usage, inbox, commute, launcher, proactive agent, charging telemetry, workflow, Jarvis, email triage, calendar, network audit, routine automation, personality, task executor, Jarvis tools, finance, voice, Edge TTS, air gestures, notes, floating copilot, and system control). Some are deliberate best-effort fallbacks; each needs feature-specific runtime review before changing behavior.
- API keys are stored through SharedPreferences in the current architecture. They are trimmed before use, but are not encrypted with Android Keystore-backed storage in this patch.
- `android:usesCleartextTraffic="true"` is enabled, which broadens network exposure; it may be needed for local HTTP backends but should be constrained with a network security configuration.
- The manifest requests sensitive capabilities including `QUERY_ALL_PACKAGES`, broad storage access, SMS/contacts, overlay, usage stats, and camera. These need a permission-by-feature justification and Play policy review.
- Release signing currently uses the debug key.
- Camera-based Sentry capture and accessibility automation require physical-device testing and user-consent/privacy review.
- Static scans found TODO markers in Jarvis/proactive/multitask/settings code. A TODO marker alone does not establish a broken feature; each needs a behavior-level test.

## Validation performed here

- Original ZIP integrity check: passed (`testzip()` returned no corrupt member).
- XML parsing: all 11 XML files parsed successfully.
- YAML parsing: `pubspec.yaml`, `analysis_options.yaml`, and the updated workflow parsed successfully.
- Verified that the Gradle wrapper files are absent from the supplied source archive; CI now has a wrapper-generation step. This workflow change is statically checked only and still needs a real GitHub Actions run.
- Deprecated Gemini default search: no active default remains; the legacy string is retained only in the migration check.
- Flutter/Dart/Kotlin/Gradle executable availability: not present in this environment. Consequently, no claim is made that `flutter analyze`, `flutter test`, Kotlin compilation, Android build, or physical microphone tests passed.

## Device verification still required

1. Install the generated APK on Android 13, 14, and 15+ where available.
2. Grant microphone and notification permissions; tap START and verify the foreground notification appears.
3. Test English, Urdu, Hindi, and Roman Urdu with the installed speech provider.
4. Test silence, repeated short phrases, long utterances, background/minimized mode, screen lock, and app process recreation.
5. Test barge-in while TTS is speaking and verify the app does not transcribe its own output.
6. Test Gemini primary success, 404 fallback, 429/503 retry, offline mode, invalid key, and stream idle timeout.
7. Run `flutter analyze`, `flutter test`, and the added GitHub Actions workflow; inspect the uploaded APK artifact before distributing.

## Focused follow-up update — Issue #1 (API endpoint safety)

- Corrected local-backend detection: an enabled Local-First Privacy Mode preference no longer causes an arbitrary remote host to be treated as a keyless local backend.
- API keys may be omitted only when the configured endpoint host is loopback (`localhost`, `127.0.0.1`, or `::1`).
- Both streaming and non-streaming chat requests now use the same endpoint validator.
- Endpoint validation accepts only HTTP(S), rejects plain HTTP to non-loopback hosts, and blocks remote endpoints while Local-First Privacy Mode is enabled.
- This is a source-level fix. Flutter/Dart are not installed in this execution environment, so analyzer, unit tests, and APK compilation remain unverified.
