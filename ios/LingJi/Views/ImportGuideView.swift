/**
 * [INPUT]: None
 * [OUTPUT]: Exports ImportGuideView (instructions for Apple Notes bulk import)
 * [POS]: Native onboarding screen explaining Shortcuts-based import flow
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI

struct ImportGuideView: View {
    @Environment(\.dismiss) private var dismiss

    var body: some View {
        NavigationStack {
            ScrollView {
                VStack(alignment: .leading, spacing: 24) {
                    headerSection
                    stepsSection
                    tipsSection
                }
                .padding()
            }
            .background(Color(red: 1.0, green: 0.992, blue: 0.969)) // cream
            .navigationTitle("Import from Notes")
            .navigationBarTitleDisplayMode(.inline)
            .toolbar {
                ToolbarItem(placement: .topBarTrailing) {
                    Button("Done") { dismiss() }
                }
            }
        }
    }

    private var headerSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Label("Bulk Import via Shortcuts", systemImage: "square.and.arrow.down")
                .font(.title3.bold())

            Text("Import all your diary entries from Apple Notes using the Shortcuts app.")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
    }

    private var stepsSection: some View {
        VStack(alignment: .leading, spacing: 16) {
            stepRow(number: 1, title: "Open Shortcuts", detail: "Open the Shortcuts app on your iPhone.")
            stepRow(number: 2, title: "Find \"Import to LingJi\"", detail: "Search for the pre-built shortcut, or create one using the \"Find Notes\" action.")
            stepRow(number: 3, title: "Choose a folder", detail: "Select which Notes folder to import from (e.g., \"Diary\").")
            stepRow(number: 4, title: "Run", detail: "Tap Run. Each note will be imported as a diary entry automatically.")
        }
    }

    private var tipsSection: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text("Tips")
                .font(.headline)

            Text("You can also share individual notes: open a note in Apple Notes, tap Share, and select \"LingJi\".")
                .font(.subheadline)
                .foregroundStyle(.secondary)
        }
        .padding()
        .background(.ultraThinMaterial, in: RoundedRectangle(cornerRadius: 12))
    }

    private func stepRow(number: Int, title: String, detail: String) -> some View {
        HStack(alignment: .top, spacing: 12) {
            Text("\(number)")
                .font(.caption.bold())
                .frame(width: 24, height: 24)
                .background(Color(red: 0.608, green: 0.478, blue: 1.0)) // lavender
                .foregroundStyle(.white)
                .clipShape(Circle())

            VStack(alignment: .leading, spacing: 2) {
                Text(title).font(.subheadline.bold())
                Text(detail).font(.caption).foregroundStyle(.secondary)
            }
        }
    }
}
