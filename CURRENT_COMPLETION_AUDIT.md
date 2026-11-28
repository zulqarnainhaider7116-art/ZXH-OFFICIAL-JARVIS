# ZXH OFFICIAL JARVIS — Cumulative Build Readiness Audit

Date: 2026-11-28

## Cumulative source included
- Fix 1: API request validation, guarded authorization headers, retry/fallback handling, and endpoint scheme/loopback checks.
- Fix 2: manual-vs-automatic microphone start handling, fail-closed speech availability, one-shot cleanup, and foreground-service hardening.
- Fix 3: API key, Telegram token, and Home Assistant token stored through `flutter_secure_storage`; legacy SharedPreferences values are migrated and removed only after secure write succeeds.
- Fix 4: permission dashboard entries and Android settings shortcuts for supported runtime/special access.
- Original project files retained. Removed only the accidental duplicate nested copy of the same project from the ZIP packaging.

## Static validation performed for this package
- ZIP CRC/integrity check: PASS.
- Duplicate project tree removed; one project root remains.
- Android manifest XML parse: PASS.
- Accessibility service XML parse: PASS.
- Credential storage source inspected: secure-storage migration methods are present.
- CI workflow file retained for GitHub Actions build/test.

## Known limitations / release blockers
1. SpeechRecognizer is still owned by MainActivity; the foreground service does not own the recognizer. Process-death-resilient background voice is not implemented.
2. `android:usesCleartextTraffic="true"` remains globally enabled because local Ollama/Home Assistant endpoints may use HTTP. Scope this with a network security config only after confirming supported local endpoints and testing.
3. Release build currently signs with the debug signing config. A user-owned release keystore and passwords must be supplied securely through CI secrets for a distributable signed APK.
4. 93 empty catch blocks were found in the previous static scan. They need contextual review; no blanket rewrite was made because some are intentional best-effort cleanup paths.
5. The Gradle wrapper script/JAR is absent from the supplied source archive. The included CI workflow provisions Gradle and generates a wrapper during CI.
6. Permission grants remain subject to Android user consent and OS/API-level restrictions. A normal APK cannot grant itself Accessibility, SMS, All Files, notification access, overlay, or other protected capabilities.
7. Google Play policy review may be required for SMS, broad package visibility, All Files Access, and Accessibility usage.

## Build/runtime verification status
- This execution environment has Java only; Flutter, Dart, Android SDK, and Gradle are unavailable.
- `flutter pub get`, `dart format`, `flutter analyze`, `flutter test`, Kotlin/Gradle compilation, APK build, API tests with the owner's actual credentials, and physical-device tests were NOT run.
- The retained GitHub Actions workflow is the supported next route to generate a real APK artifact. Its success must be confirmed from an actual workflow run.
- This ZIP is a cleaned cumulative source package, NOT a verified APK or production release.

## Release security
- Do not put API keys, signing keystores, or passwords in the ZIP/repository.
- Add signing credentials as GitHub Actions secrets and configure a release signing block before publishing.
