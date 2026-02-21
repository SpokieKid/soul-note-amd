/**
 * [INPUT]: Depends on BridgeProtocol, HapticFeedbackManager, WidgetDataSyncService, AuthTokenStore
 * [OUTPUT]: Exports WebViewCoordinator (WKScriptMessageHandler + WKNavigationDelegate)
 * [POS]: Central hub for all JS bridge messages + WebView navigation events
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import UIKit
import WebKit

@MainActor
final class WebViewCoordinator: NSObject, WKScriptMessageHandler, WKNavigationDelegate, WKUIDelegate {
    var onLoadingStateChanged: ((Bool) -> Void)?

    // MARK: - Injected JS

    static let bridgeScript: String = """
    window.lingji = {
        isNative: true,
        postMessage: function(type, data) {
            window.webkit.messageHandlers.\(Constants.Bridge.handlerName).postMessage(
                JSON.stringify({ type: type, data: data || {} })
            );
        },
        onNativeReady: function() {},
        onBiometricResult: function(success) {}
    };
    """

    // MARK: - WKScriptMessageHandler

    nonisolated func userContentController(
        _ controller: WKUserContentController,
        didReceive message: WKScriptMessage
    ) {
        guard message.name == Constants.Bridge.handlerName,
              let body = message.body as? String,
              let data = body.data(using: .utf8),
              let msg = try? JSONDecoder().decode(BridgeMessage.self, from: data)
        else { return }

        Task { @MainActor in
            handle(msg)
        }
    }

    private func handle(_ msg: BridgeMessage) {
        switch msg.type {
        case .checkinComplete:
            handleCheckinComplete(msg.data)
        case .diaryWritten:
            handleDiaryWritten(msg.data)
        case .shareCard:
            handleShareCard(msg.data)
        case .requestHaptic:
            handleHaptic(msg.data)
        case .authStateChanged:
            handleAuthStateChanged(msg.data)
        }
    }

    // MARK: - Message Handlers

    private func handleCheckinComplete(_ data: [String: BridgeValue]) {
        let mood = data["mood"]?.stringValue ?? "unknown"
        let streak = data["streak"]?.intValue ?? 0
        WidgetDataSyncService.shared.syncCheckinData(mood: mood, streak: streak)
        HapticFeedbackManager.shared.success()
    }

    private func handleDiaryWritten(_ data: [String: BridgeValue]) {
        if let mood = data["mood"]?.stringValue {
            WidgetDataSyncService.shared.updateLatestMood(mood)
        }
        HapticFeedbackManager.shared.success()
    }

    private func handleShareCard(_ data: [String: BridgeValue]) {
        guard let base64String = data["imageData"]?.stringValue else { return }

        let cleaned = base64String
            .replacingOccurrences(of: "data:image/png;base64,", with: "")
            .replacingOccurrences(of: "data:image/jpeg;base64,", with: "")

        guard let imageData = Data(base64Encoded: cleaned),
              let image = UIImage(data: imageData)
        else { return }

        let caption = data["caption"]?.stringValue ?? ""
        let items: [Any] = caption.isEmpty ? [image] : [image, caption]
        let activityVC = UIActivityViewController(activityItems: items, applicationActivities: nil)

        guard let scene = UIApplication.shared.connectedScenes.first as? UIWindowScene,
              let rootVC = scene.windows.first?.rootViewController
        else { return }

        rootVC.present(activityVC, animated: true)
        HapticFeedbackManager.shared.success()
    }

    private func handleHaptic(_ data: [String: BridgeValue]) {
        let type = data["type"]?.stringValue ?? "light"
        switch type {
        case "light": HapticFeedbackManager.shared.light()
        case "medium": HapticFeedbackManager.shared.medium()
        case "success": HapticFeedbackManager.shared.success()
        case "warning": HapticFeedbackManager.shared.warning()
        case "error": HapticFeedbackManager.shared.error()
        default: HapticFeedbackManager.shared.light()
        }
    }

    private func handleAuthStateChanged(_ data: [String: BridgeValue]) {
        if let userId = data["userId"]?.stringValue {
            AuthTokenStore.shared.setUserId(userId)
        } else {
            AuthTokenStore.shared.clearAuth()
        }

        if let token = data["accessToken"]?.stringValue {
            AuthTokenStore.shared.setAccessToken(token)
        }
    }

    // MARK: - WKNavigationDelegate

    nonisolated func webView(_ webView: WKWebView, didStartProvisionalNavigation navigation: WKNavigation!) {
        Task { @MainActor in
            onLoadingStateChanged?(true)
        }
    }

    nonisolated func webView(_ webView: WKWebView, didFinish navigation: WKNavigation!) {
        Task { @MainActor in
            onLoadingStateChanged?(false)
            webView.evaluateJavaScript("window.lingji?.onNativeReady()")
        }
    }

    nonisolated func webView(
        _ webView: WKWebView,
        decidePolicyFor navigationAction: WKNavigationAction,
        decisionHandler: @escaping (WKNavigationActionPolicy) -> Void
    ) {
        guard let url = navigationAction.request.url else {
            decisionHandler(.allow)
            return
        }

        // Open external links in Safari
        if let host = url.host, !Constants.pwaURL.host!.contains(host),
           navigationAction.navigationType == .linkActivated {
            UIApplication.shared.open(url)
            decisionHandler(.cancel)
            return
        }

        decisionHandler(.allow)
    }
}
