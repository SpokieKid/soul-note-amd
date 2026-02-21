/**
 * [INPUT]: Depends on ImportDiaryIntent
 * [OUTPUT]: Exports LingJiShortcuts (pre-built shortcut registration)
 * [POS]: Makes "Import Note to LingJi" discoverable in the Shortcuts app
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import AppIntents

struct LingJiShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(
            intent: ImportDiaryIntent(),
            phrases: [
                "Import notes to \(.applicationName)",
                "Import diary to \(.applicationName)",
            ],
            shortTitle: "Import Notes",
            systemImageName: "square.and.arrow.down"
        )
    }
}
