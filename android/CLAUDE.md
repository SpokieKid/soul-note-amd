# LingJi Android — Capacitor Native Shell

> L2 | Parent: /CLAUDE.md

## Architecture

Capacitor wraps the LingJi Next.js app, providing native Android capabilities:
- Biometric authentication (fingerprint / face unlock)
- Native share sheet
- Local notifications
- Secure preferences storage
- Haptic feedback

## Structure

```
android/
  app/src/main/java/com/lingji/app/
    MainActivity.java        - Capacitor BridgeActivity entry
    BiometricActivity.java   - Full-screen biometric auth UI
    LingjiBridgePlugin.java  - Custom plugin for JS bridge messages
  app/src/main/res/
    mipmap-*/                - App icons (ic_launcher)
    values/                  - Strings, colors, themes
  app/build.gradle           - App-level dependencies (+biometric:1.1.0)
  build.gradle               - Project-level config
```

## Native Plugins Used

| Plugin | Purpose |
|--------|---------|
| @capacitor/share | Native share sheet |
| @capacitor/preferences | Key-value storage |
| @capacitor/local-notifications | Push notifications |
| @capacitor/keyboard | Keyboard handling |
| @capacitor/splash-screen | Launch screen |
| @capgo/capacitor-native-biometric | Biometric auth |
| @capacitor/haptics | Haptic feedback |

## JS Bridge Protocol

Web detects native via `getPlatform()` in `lib/native-bridge.ts`:
- iOS: `window.webkit.messageHandlers.lingji`
- Android: `window.Capacitor.isNativePlatform()`

### Web → Native

| Method | iOS | Android | Description |
|--------|-----|---------|-------------|
| haptic(type) | ✅ | ✅ | Trigger haptic feedback |
| shareCardNative(img, caption) | ✅ | ✅ | Share card image |
| notifyAuthStateChanged() | ✅ | ✅ | Sync auth state |
| notifyCheckinComplete() | ✅ | 🔄 | Widget sync (broadcast) |
| notifyDiaryWritten() | ✅ | 🔄 | Widget sync (broadcast) |
| authenticateBiometric() | Swift | ✅ | Lock screen auth |

## Build

```bash
# Quick build
npm run build:android

# Manual steps
npm run build              # Next.js static export → dist/
npx cap sync android       # Copy web assets + update native deps
cd android && ./gradlew assembleDebug   # Debug APK
```

Output: `android/app/build/outputs/apk/debug/app-debug.apk`

## Release Build

```bash
cd android
./gradlew assembleRelease
# Sign with: jarsigner -keystore lingji.keystore app-release.apk lingji
```

## Compared to iOS

| Feature | iOS | Android |
|---------|-----|---------|
| WebView | WKWebView | Capacitor WebView |
| Biometric | LAContext | BiometricPrompt |
| Widget | SwiftUI WidgetExtension | AppWidgetProvider (TODO) |
| Share Extension | ShareExtension | Intent filter (TODO) |
| App Intents | ImportDiaryIntent | ShortcutsManager (TODO) |

## TODO

- [ ] Home screen widget (AppWidgetProvider)
- [ ] Share extension (receive from other apps)
- [ ] Push notifications (FCM integration)

[PROTOCOL]: Update this header on changes, then check CLAUDE.md
