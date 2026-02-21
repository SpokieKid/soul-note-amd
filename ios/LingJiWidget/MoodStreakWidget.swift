/**
 * [INPUT]: Depends on AppGroup (shared UserDefaults), WidgetKit
 * [OUTPUT]: Exports MoodStreakWidget (small + medium widget showing mood + streak)
 * [POS]: Home Screen widget, reads data synced by WidgetDataSyncService in main app
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI
import WidgetKit

// MARK: - Timeline Entry

struct MoodStreakEntry: TimelineEntry {
    let date: Date
    let mood: String?
    let streak: Int
}

// MARK: - Timeline Provider

struct MoodStreakProvider: TimelineProvider {
    private static let appGroupID = "group.com.lingji.diary"

    private var defaults: UserDefaults? {
        UserDefaults(suiteName: Self.appGroupID)
    }

    func placeholder(in context: Context) -> MoodStreakEntry {
        MoodStreakEntry(date: .now, mood: "happy", streak: 7)
    }

    func getSnapshot(in context: Context, completion: @escaping (MoodStreakEntry) -> Void) {
        completion(currentEntry())
    }

    func getTimeline(in context: Context, completion: @escaping (Timeline<MoodStreakEntry>) -> Void) {
        let entry = currentEntry()
        let nextUpdate = Calendar.current.date(byAdding: .minute, value: 30, to: .now)!
        completion(Timeline(entries: [entry], policy: .after(nextUpdate)))
    }

    private func currentEntry() -> MoodStreakEntry {
        MoodStreakEntry(
            date: .now,
            mood: defaults?.string(forKey: "widget_today_mood"),
            streak: defaults?.integer(forKey: "widget_current_streak") ?? 0
        )
    }
}

// MARK: - Widget Views

struct MoodStreakWidgetView: View {
    var entry: MoodStreakEntry
    @Environment(\.widgetFamily) var family

    var body: some View {
        switch family {
        case .systemSmall:
            smallView
        default:
            mediumView
        }
    }

    private var smallView: some View {
        VStack(spacing: 8) {
            Text(moodEmoji)
                .font(.system(size: 40))

            if entry.streak > 0 {
                HStack(spacing: 4) {
                    Image(systemName: "flame.fill")
                        .foregroundStyle(Color(red: 1.0, green: 0.541, blue: 0.541)) // peach
                    Text("\(entry.streak)")
                        .font(.headline.bold())
                }
            }

            Text(entry.mood ?? "No check-in")
                .font(.caption)
                .foregroundStyle(.secondary)
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .containerBackground(for: .widget) {
            Color(red: 1.0, green: 0.992, blue: 0.969) // cream
        }
        .widgetURL(URL(string: "lingji://checkin"))
    }

    private var mediumView: some View {
        HStack(spacing: 16) {
            VStack(spacing: 8) {
                Text(moodEmoji)
                    .font(.system(size: 40))
                Text(entry.mood ?? "No check-in")
                    .font(.caption)
                    .foregroundStyle(.secondary)
            }

            Divider()

            VStack(alignment: .leading, spacing: 4) {
                Text("灵记")
                    .font(.headline)
                if entry.streak > 0 {
                    HStack(spacing: 4) {
                        Image(systemName: "flame.fill")
                            .foregroundStyle(Color(red: 1.0, green: 0.541, blue: 0.541))
                        Text("\(entry.streak) day streak")
                            .font(.subheadline)
                    }
                }
                Text("Tap to check in")
                    .font(.caption)
                    .foregroundStyle(.tertiary)
            }
        }
        .frame(maxWidth: .infinity, maxHeight: .infinity)
        .containerBackground(for: .widget) {
            Color(red: 1.0, green: 0.992, blue: 0.969)
        }
        .widgetURL(URL(string: "lingji://checkin"))
    }

    private var moodEmoji: String {
        switch entry.mood {
        case "happy": return "\u{1F60A}"
        case "calm": return "\u{1F33F}"
        case "grateful": return "\u{1F64F}"
        case "excited": return "\u{1F389}"
        case "anxious": return "\u{1F630}"
        case "sad": return "\u{1F622}"
        case "angry": return "\u{1F621}"
        case "tired": return "\u{1F634}"
        default: return "\u{1F4DD}"
        }
    }
}

// MARK: - Widget Definition

struct MoodStreakWidget: Widget {
    let kind = "MoodStreakWidget"

    var body: some WidgetConfiguration {
        StaticConfiguration(kind: kind, provider: MoodStreakProvider()) { entry in
            MoodStreakWidgetView(entry: entry)
        }
        .configurationDisplayName("Mood & Streak")
        .description("See today's mood and your writing streak.")
        .supportedFamilies([.systemSmall, .systemMedium])
    }
}
