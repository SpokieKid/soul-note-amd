/**
 * [INPUT]: Depends on WidgetKit
 * [OUTPUT]: Exports LingJiWidgetBundle (widget extension entry point)
 * [POS]: Root of the Widget Extension target
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI
import WidgetKit

@main
struct LingJiWidgetBundle: WidgetBundle {
    var body: some Widget {
        MoodStreakWidget()
    }
}
