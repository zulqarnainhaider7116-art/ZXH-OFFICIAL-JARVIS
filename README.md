# Ms ZXH — ZXH OFFICIAL

Android AI assistant and companion app.

**Developer:** ZULQARNAIN X HAIDER  
**Expo project slug:** `ZXH-JARVIS`  
**Android application ID:** `com.zxhofficial.mszxh`

## Current features
- Gemini 2.5 Flash conversational assistant
- On-device conversation history
- Image understanding from camera and gallery
- Text-to-speech playback with stop control
- Quick prompts for explanations, coding, conversation, and planning
- Pink-and-white mobile UI with ZXH OFFICIAL branding
- User-provided Gemini API key stored locally

## Run locally

Requirements: Node.js LTS and an Expo SDK 58 compatible environment.

```bash
npm install
npx expo start
```

For a native Android development build:

```bash
npx expo prebuild
npx expo run:android
```

## Build an APK

```bash
npm install -g eas-cli
eas login
eas build:configure
eas build --platform android --profile preview
```

The EAS `preview` profile is configured for an installable APK. The `production` profile produces an AAB.

## Gemini setup

Create a Gemini API key in Google AI Studio. Open **Settings** inside Ms ZXH, paste the key, and save it. The key is stored on the device. Never commit API keys to this repository.

## Implementation status

This is an independent Android implementation inspired by MYRA. The supplied MYRA reference repository did not include its desktop Python source code, so this is not a direct source-code port.

Always-on wake-word detection, continuous voice conversation, and privileged Android device automation are not implemented in the current version.
