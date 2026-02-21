# LingJi iOS — SwiftUI + WKWebView Native Shell
> L2 | Parent: /CLAUDE.md

## Architecture

SwiftUI app wrapping the LingJi PWA (Next.js on Vercel) via WKWebView.
Native shell provides: biometric lock, push notifications, widget, share sheet, haptics,
Apple Notes import (App Intents + Share Extension).

## Targets

3 targets: LingJi (main app), LingJiWidget (widget extension), LingJiShareExtension (share extension).
Project generated via `xcodegen` from `project.yml`.

## Member List

```
LingJi/
  LingJiApp.swift:             @main entry, biometric gate, deep link routing, scene phase
  AppDelegate.swift:           APNs token relay to PushNotificationService
  Config/
    Constants.swift:            PWA URL, App Group ID, API base URL, bridge name, URL scheme
  Services/
    AuthTokenStore.swift:       Keychain read/write for Supabase token (shared across targets)
    BiometricService.swift:     LAContext Face ID / Touch ID, lock state, timeout logic
    DiaryAPIClient.swift:       Lightweight HTTP client for POST /api/diary (used by App Intents)
    PushNotificationService.swift: APNs registration, token upload, notification handling
    WidgetDataSyncService.swift: Write mood/streak to App Group for widget consumption
  Bridge/
    BridgeProtocol.swift:       BridgeMessage + BridgeMessageType + BridgeValue types
    WebViewCoordinator.swift:   WKScriptMessageHandler hub, routes all bridge messages
  Views/
    WebContainerView.swift:     UIViewRepresentable wrapping WKWebView
    BiometricLockView.swift:    Full-screen lock overlay with Face ID prompt
    ImportGuideView.swift:      Instructions for Apple Notes bulk import via Shortcuts
    SplashView.swift:           Loading screen while WebView initializes
  Intents/
    ImportDiaryIntent.swift:    AppIntent: title + content + date → DiaryAPIClient.createDiary()
    AppShortcutsProvider.swift: Registers pre-built Shortcut for Shortcuts app discovery
  Shared/
    AppGroup.swift:             App Group ID + UserDefaults accessor + widget/import keys
    SharedKeychain.swift:       Cross-target keychain CRUD for auth token persistence
  Utils/
    HapticFeedbackManager.swift: UIFeedbackGenerator singleton (light, medium, success, warning, error)

LingJiWidget/
  LingJiWidgetBundle.swift:    Widget bundle entry point
  MoodStreakWidget.swift:       TimelineProvider + widget views (small: mood+streak, medium: +title)

LingJiShareExtension/
  ShareViewController.swift:   Extracts text from NSExtensionItem, stages in App Group, opens main app
```

## JS Bridge Protocol

Handler: `"lingji"` registered on WKUserContentController.
Web detects native via `window.webkit?.messageHandlers?.lingji`.

Web → Native messages: checkinComplete, diaryWritten, shareCard, requestHaptic, authStateChanged
Native → Web calls: window.lingji.onNativeReady(), window.lingji.onImportContent()

## Build

```bash
cd ios && xcodegen generate   # Regenerate .xcodeproj from project.yml
xcodebuild -project LingJi.xcodeproj -scheme LingJi -destination 'platform=iOS Simulator,name=iPhone 16' build
```

[PROTOCOL]: Update this header on changes, then check CLAUDE.md
