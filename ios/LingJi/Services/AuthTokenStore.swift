/**
 * [INPUT]: Depends on SharedKeychain
 * [OUTPUT]: Exports AuthTokenStore singleton (auth token management for cross-target use)
 * [POS]: Bridge between WebView auth and native features (App Intents, Share Extension)
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation

@MainActor
final class AuthTokenStore: ObservableObject {
    static let shared = AuthTokenStore()

    @Published private(set) var userId: String?

    private static let userIdKey = "auth_user_id"
    private static let accessTokenKey = "auth_access_token"

    private init() {
        userId = SharedKeychain.read(key: Self.userIdKey)
    }

    // MARK: - Write (called from WebViewCoordinator on authStateChanged)

    func setUserId(_ id: String) {
        userId = id
        try? SharedKeychain.save(key: Self.userIdKey, value: id)
    }

    func setAccessToken(_ token: String) {
        try? SharedKeychain.save(key: Self.accessTokenKey, value: token)
    }

    func clearAuth() {
        userId = nil
        SharedKeychain.delete(key: Self.userIdKey)
        SharedKeychain.delete(key: Self.accessTokenKey)
    }

    // MARK: - Read (called from App Intents, Share Extension)

    nonisolated func getAccessToken() -> String? {
        SharedKeychain.read(key: Self.accessTokenKey)
    }

    nonisolated func getUserId() -> String? {
        SharedKeychain.read(key: Self.userIdKey)
    }
}
