/**
 * [INPUT]: Depends on UserNotifications, AuthTokenStore, Constants
 * [OUTPUT]: Exports PushNotificationService singleton (APNs token lifecycle)
 * [POS]: Manages push notification permissions, token upload, and foreground display
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation
import UserNotifications

@MainActor
final class PushNotificationService: NSObject, ObservableObject {
    static let shared = PushNotificationService()

    @Published var isAuthorized = false
    private var deviceToken: String?

    private override init() {
        super.init()
        UNUserNotificationCenter.current().delegate = self
    }

    // MARK: - Permission

    func requestAuthorization() async {
        do {
            let granted = try await UNUserNotificationCenter.current()
                .requestAuthorization(options: [.alert, .badge, .sound])
            isAuthorized = granted
        } catch {
            isAuthorized = false
        }
    }

    // MARK: - Token Management

    func didRegisterForRemoteNotifications(withDeviceToken tokenData: Data) {
        let token = tokenData.map { String(format: "%02.2hhx", $0) }.joined()
        deviceToken = token
        Task { await uploadToken(token) }
    }

    private func uploadToken(_ token: String) async {
        guard let accessToken = AuthTokenStore.shared.getAccessToken() else { return }

        let url = Constants.apiBaseURL.appendingPathComponent("device-token")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(accessToken)", forHTTPHeaderField: "Authorization")

        let body: [String: String] = ["token": token, "platform": "ios"]
        request.httpBody = try? JSONEncoder().encode(body)

        _ = try? await URLSession.shared.data(for: request)
    }

    func clearToken() {
        deviceToken = nil
    }
}

// MARK: - UNUserNotificationCenterDelegate

extension PushNotificationService: @preconcurrency UNUserNotificationCenterDelegate {
    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        willPresent notification: UNNotification,
        withCompletionHandler completionHandler: @escaping (UNNotificationPresentationOptions) -> Void
    ) {
        completionHandler([.banner, .sound, .badge])
    }

    nonisolated func userNotificationCenter(
        _ center: UNUserNotificationCenter,
        didReceive response: UNNotificationResponse,
        withCompletionHandler completionHandler: @escaping () -> Void
    ) {
        // Handle notification tap — could navigate WebView to specific page
        completionHandler()
    }
}
