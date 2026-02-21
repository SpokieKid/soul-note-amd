/**
 * [INPUT]: Depends on DiaryAPIClient, AuthTokenStore
 * [OUTPUT]: Exports ImportDiaryIntent (AppIntent for Shortcuts bulk import)
 * [POS]: Core intent that enables Apple Notes → LingJi bulk import via Shortcuts
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import AppIntents
import Foundation

struct ImportDiaryIntent: AppIntent {
    static var title: LocalizedStringResource = "Import Note to LingJi"
    static var description = IntentDescription("Import a note as a diary entry in LingJi")
    static var openAppWhenRun = false

    @Parameter(title: "Title")
    var title: String

    @Parameter(title: "Content")
    var content: String

    @Parameter(title: "Date", description: "Original creation date of the note")
    var date: Date?

    func perform() async throws -> some IntentResult & ReturnsValue<String> {
        guard let token = AuthTokenStore.shared.getAccessToken() else {
            throw DiaryAPIClient.APIError.noAuthToken
        }

        let response = try await DiaryAPIClient.createDiary(
            title: title,
            content: content,
            date: date,
            token: token
        )

        return .result(value: "Imported: \(title) (id: \(response.id))")
    }
}
