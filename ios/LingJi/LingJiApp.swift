/**
 * [INPUT]: Depends on WebContainerView, BiometricService, SplashView, BiometricLockView
 * [OUTPUT]: Exports LingJiApp (@main entry point)
 * [POS]: Root of the application, manages lifecycle, biometric gate, deep link routing
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI
import WebKit

@main
struct LingJiApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) private var appDelegate
    @StateObject private var biometricService = BiometricService.shared
    @Environment(\.scenePhase) private var scenePhase

    @State private var isLoading = true
    @State private var webView: WKWebView?
    @State private var showImportGuide = false

    var body: some Scene {
        WindowGroup {
            ZStack {
                WebContainerView(isLoading: $isLoading) { wv in
                    webView = wv
                }
                .ignoresSafeArea()

                if isLoading {
                    SplashView()
                        .transition(.opacity)
                }

                if biometricService.isLocked {
                    BiometricLockView()
                        .transition(.opacity)
                }
            }
            .animation(.easeInOut(duration: 0.3), value: isLoading)
            .animation(.easeInOut(duration: 0.3), value: biometricService.isLocked)
            .onOpenURL { url in
                handleDeepLink(url)
            }
            .sheet(isPresented: $showImportGuide) {
                ImportGuideView()
            }
            .onChange(of: scenePhase) { _, newPhase in
                biometricService.handleScenePhaseChange(newPhase)
            }
        }
    }

    private func handleDeepLink(_ url: URL) {
        guard url.scheme == Constants.DeepLink.scheme else { return }

        switch url.host {
        case Constants.DeepLink.importPending:
            handlePendingImport()
        case Constants.DeepLink.checkin:
            navigateWebView(to: "/checkin")
        default:
            break
        }
    }

    private func handlePendingImport() {
        guard let defaults = AppGroup.userDefaults,
              let title = defaults.string(forKey: AppGroup.ImportKeys.pendingTitle),
              let content = defaults.string(forKey: AppGroup.ImportKeys.pendingContent)
        else { return }

        // Clear staging data
        defaults.removeObject(forKey: AppGroup.ImportKeys.pendingTitle)
        defaults.removeObject(forKey: AppGroup.ImportKeys.pendingContent)
        defaults.removeObject(forKey: AppGroup.ImportKeys.pendingDate)

        // Navigate to diary/new and pre-fill via JS bridge
        let escaped = content
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")
            .replacingOccurrences(of: "\n", with: "\\n")
        let titleEscaped = title
            .replacingOccurrences(of: "\\", with: "\\\\")
            .replacingOccurrences(of: "'", with: "\\'")

        navigateWebView(to: "/diary/new")

        // Give WebView time to load, then inject content
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.0) {
            webView?.evaluateJavaScript(
                "window.lingji?.onImportContent?.({title: '\(titleEscaped)', content: '\(escaped)'})"
            )
        }
    }

    private func navigateWebView(to path: String) {
        guard let webView else { return }
        let url = Constants.pwaURL.appendingPathComponent(path)
        webView.load(URLRequest(url: url))
    }
}
