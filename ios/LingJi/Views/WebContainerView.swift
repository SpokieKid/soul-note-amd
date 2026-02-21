/**
 * [INPUT]: Depends on WebViewCoordinator, Constants
 * [OUTPUT]: Exports WebContainerView (SwiftUI wrapper for WKWebView)
 * [POS]: Primary content view of the app, loads PWA URL in WKWebView
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI
import WebKit

struct WebContainerView: UIViewRepresentable {
    @Binding var isLoading: Bool
    let onWebView: (WKWebView) -> Void

    func makeCoordinator() -> WebViewCoordinator {
        WebViewCoordinator()
    }

    func makeUIView(context: Context) -> WKWebView {
        let config = WKWebViewConfiguration()

        // Bridge setup
        let contentController = WKUserContentController()
        contentController.add(context.coordinator, name: Constants.Bridge.handlerName)

        let bridgeScript = WKUserScript(
            source: WebViewCoordinator.bridgeScript,
            injectionTime: .atDocumentStart,
            forMainFrameOnly: true
        )
        contentController.addUserScript(bridgeScript)
        config.userContentController = contentController

        // Persistent data store (cookies survive app restarts)
        config.websiteDataStore = .default()

        // Inline media playback
        config.allowsInlineMediaPlayback = true

        let webView = WKWebView(frame: .zero, configuration: config)
        webView.navigationDelegate = context.coordinator
        webView.uiDelegate = context.coordinator
        webView.allowsBackForwardNavigationGestures = true
        webView.scrollView.contentInsetAdjustmentBehavior = .never

        // Custom User-Agent
        webView.evaluateJavaScript("navigator.userAgent") { result, _ in
            if let ua = result as? String {
                webView.customUserAgent = "\(Constants.nativeUserAgent) \(ua)"
            }
        }

        context.coordinator.onLoadingStateChanged = { loading in
            isLoading = loading
        }

        // Load PWA
        webView.load(URLRequest(url: Constants.pwaURL))

        onWebView(webView)
        return webView
    }

    func updateUIView(_ uiView: WKWebView, context: Context) {}
}
