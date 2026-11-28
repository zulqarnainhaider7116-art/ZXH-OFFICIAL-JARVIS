# Next build steps — Ms ZXH

1. Push this cumulative project to the intended GitHub repository.
2. Open Actions → “Test and build Ms ZXH” → Run workflow.
3. Wait for dependency resolution, `flutter analyze`, `flutter test`, and Android release build.
4. Download the `Ms-ZXH-Android-APK` artifact only if the workflow succeeds.
5. Install on the target Android phone and test first-run permissions, API key migration, online API requests, manual mic, continuous mic, backgrounding, process termination, accessibility, SMS/contacts, file access, camera, and notifications.
6. For a distributable production APK, configure a user-owned release keystore via repository secrets. Never commit the keystore or passwords.

Important: current release build uses debug signing. Do not distribute it as a production-signed APK.
