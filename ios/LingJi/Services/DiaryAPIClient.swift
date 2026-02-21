/**
 * [INPUT]: Depends on Constants.apiBaseURL, AuthTokenStore
 * [OUTPUT]: Exports DiaryAPIClient for diary CRUD (used by App Intents + Share Extension)
 * [POS]: Lightweight HTTP client, no external dependencies
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation

enum DiaryAPIClient {
    struct CreateDiaryRequest: Encodable {
        let title: String
        let content: String
        let created_at: String?
    }

    struct DiaryResponse: Decodable {
        let id: String
    }

    enum APIError: Error, LocalizedError {
        case noAuthToken
        case httpError(Int, String)
        case networkError(Error)

        var errorDescription: String? {
            switch self {
            case .noAuthToken: return "Not logged in. Please open LingJi and sign in first."
            case .httpError(let code, let msg): return "Server error (\(code)): \(msg)"
            case .networkError(let err): return "Network error: \(err.localizedDescription)"
            }
        }
    }

    /// Create a diary entry via POST /api/diary.
    static func createDiary(
        title: String,
        content: String,
        date: Date? = nil,
        token: String? = nil
    ) async throws -> DiaryResponse {
        let authToken = token ?? AuthTokenStore.shared.getAccessToken()
        guard let authToken, !authToken.isEmpty else {
            throw APIError.noAuthToken
        }

        let url = Constants.apiBaseURL.appendingPathComponent("diary")
        var request = URLRequest(url: url)
        request.httpMethod = "POST"
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.setValue("Bearer \(authToken)", forHTTPHeaderField: "Authorization")
        request.setValue(Constants.nativeUserAgent, forHTTPHeaderField: "User-Agent")

        let dateString: String? = date.map {
            ISO8601DateFormatter().string(from: $0)
        }

        let body = CreateDiaryRequest(title: title, content: content, created_at: dateString)
        request.httpBody = try JSONEncoder().encode(body)

        let (data, response) = try await URLSession.shared.data(for: request)

        guard let http = response as? HTTPURLResponse else {
            throw APIError.httpError(0, "Invalid response")
        }

        guard 200...299 ~= http.statusCode else {
            let msg = String(data: data, encoding: .utf8) ?? "Unknown error"
            throw APIError.httpError(http.statusCode, msg)
        }

        return try JSONDecoder().decode(DiaryResponse.self, from: data)
    }
}
