/**
 * [INPUT]: Depends on Constants.appGroupID
 * [OUTPUT]: Exports AppGroup enum with shared UserDefaults + container URL
 * [POS]: Cross-target shared storage accessor, used by Main App + Widget + Share Extension
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation

enum AppGroup {
    static let identifier = "group.com.lingji.diary"

    static var userDefaults: UserDefaults? {
        UserDefaults(suiteName: identifier)
    }

    static var containerURL: URL? {
        FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: identifier)
    }

    // MARK: - Widget Keys

    enum WidgetKeys {
        static let todayMood = "widget_today_mood"
        static let currentStreak = "widget_current_streak"
        static let lastUpdate = "widget_last_update"
        static let recentMoods = "widget_recent_moods"
    }

    // MARK: - Import Staging Keys

    enum ImportKeys {
        static let pendingTitle = "import_pending_title"
        static let pendingContent = "import_pending_content"
        static let pendingDate = "import_pending_date"
    }
}
