/**
 * [INPUT]: None
 * [OUTPUT]: Exports app-wide constants (URLs, identifiers)
 * [POS]: Single source of truth for all configuration values
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation

enum Constants {
    // MARK: - Web App

    static let pwaURL = URL(string: "https://my-diary-five-taupe.vercel.app")!
    static let apiBaseURL = URL(string: "https://my-diary-five-taupe.vercel.app/api")!

    // MARK: - App Group

    static let appGroupID = "group.com.lingji.diary"
    static let keychainAccessGroup = "com.lingji.shared"

    // MARK: - Bridge

    enum Bridge {
        static let handlerName = "lingji"
    }

    // MARK: - URL Scheme

    enum DeepLink {
        static let scheme = "lingji"
        static let importPending = "import-pending"
        static let checkin = "checkin"
    }

    // MARK: - User Agent

    static let nativeUserAgent = "LingJi-iOS/1.0"
}
