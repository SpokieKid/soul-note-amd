/**
 * [INPUT]: Depends on AppGroup, WidgetKit
 * [OUTPUT]: Exports WidgetDataSyncService singleton (writes mood/streak to App Group)
 * [POS]: Bridge between WebView events and Widget data, called by WebViewCoordinator
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation
import WidgetKit

final class WidgetDataSyncService {
    static let shared = WidgetDataSyncService()
    private init() {}

    func syncCheckinData(mood: String, streak: Int) {
        let defaults = AppGroup.userDefaults
        defaults?.set(mood, forKey: AppGroup.WidgetKeys.todayMood)
        defaults?.set(streak, forKey: AppGroup.WidgetKeys.currentStreak)
        defaults?.set(Date().timeIntervalSince1970, forKey: AppGroup.WidgetKeys.lastUpdate)
        WidgetCenter.shared.reloadAllTimelines()
    }

    func updateLatestMood(_ mood: String) {
        AppGroup.userDefaults?.set(mood, forKey: AppGroup.WidgetKeys.todayMood)
        AppGroup.userDefaults?.set(Date().timeIntervalSince1970, forKey: AppGroup.WidgetKeys.lastUpdate)
        WidgetCenter.shared.reloadAllTimelines()
    }
}
