# Building the Lumi APK

Lumi is an Expo (React Native) app. The Android **APK** is produced with **EAS Build**.
Everything below is already configured in the repo — these are the steps to actually build.

## What's already set up
- `app.config.ts` — name **Lumi**, slug `lumi`, `android.package`, `userInterfaceStyle: dark`,
  permissions `POST_NOTIFICATIONS` + `RECORD_AUDIO`, and config plugins (audio, video, splash,
  build-properties, **notifications**).
- `eas.json` — a **`preview`** profile that builds an installable **APK**
  (`android.buildType: apk`, `distribution: internal`) and a `production` profile (AAB for Play).
- All native deps (notifications, document-picker, file-system, sharing, intent-launcher, blur,
  linear-gradient, svg, reanimated, gesture-handler) autolink in the build.

## One-time prerequisites
```bash
npm install -g eas-cli
eas login                 # an Expo account (free)
```
(The project already has an EAS `projectId` in `app.config.ts` → `extra.eas.projectId`. If it's not
yours, run `eas init` to attach your own.)

## Build the APK (cloud — recommended)
```bash
# from notes_source/
eas build -p android --profile preview
```
EAS builds in the cloud and gives you a URL to download the `.apk`. Sideload it on any Android
device (enable "install unknown apps"). No Mac/Android SDK needed locally.

## Build locally (alternative — needs Android SDK + JDK 17)
```bash
npx expo prebuild -p android      # generates the native android/ project
cd android
./gradlew assembleRelease         # APK at android/app/build/outputs/apk/release/
```

## Runtime notes
- **AI features** (chat, Pulse AI, semantic search, reminder summaries, voice) require the user to
  paste their **own OpenAI API key** in Settings — it's stored on-device. No server needed.
- The Express/tRPC server (`server/`) is only for optional OAuth + the Forge gateway; the core app
  (notes, tasks, attachments, reminders, search index) is **fully offline** via on-device storage.
  For a standalone APK you can ship without the backend.
- Notifications, file "open-with", haptics, and the spaced-resurfacing push only run on a real
  device/build (not web).

## Before a public release — finish branding
The launcher **icon/splash are still the template art** (`assets/images/icon.png`,
`splash-icon.png`, `android-icon-*`, `favicon.png`). Regenerate these as the yellow-on-black Lumi
mark for final branding. Optionally add a 96×96 white notification icon and set it in the
`expo-notifications` plugin (`icon`). Bump `version` / `android.versionCode` in `app.config.ts` per
release.
