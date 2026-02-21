/**
 * [INPUT]: None
 * [OUTPUT]: Exports BridgeMessage, BridgeMessageType for JS ↔ Native communication
 * [POS]: Protocol definitions for WebView bridge, consumed by WebViewCoordinator
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import Foundation

enum BridgeMessageType: String, Codable {
    case checkinComplete
    case diaryWritten
    case shareCard
    case requestHaptic
    case authStateChanged
}

struct BridgeMessage: Codable {
    let type: BridgeMessageType
    let data: [String: BridgeValue]
}

/// Lightweight JSON value type for bridge payloads.
enum BridgeValue: Codable {
    case string(String)
    case int(Int)
    case double(Double)
    case bool(Bool)
    case null

    init(from decoder: Decoder) throws {
        let container = try decoder.singleValueContainer()
        if let v = try? container.decode(String.self) { self = .string(v); return }
        if let v = try? container.decode(Int.self) { self = .int(v); return }
        if let v = try? container.decode(Double.self) { self = .double(v); return }
        if let v = try? container.decode(Bool.self) { self = .bool(v); return }
        if container.decodeNil() { self = .null; return }
        throw DecodingError.typeMismatch(BridgeValue.self, .init(codingPath: [], debugDescription: "Unsupported type"))
    }

    func encode(to encoder: Encoder) throws {
        var container = encoder.singleValueContainer()
        switch self {
        case .string(let v): try container.encode(v)
        case .int(let v): try container.encode(v)
        case .double(let v): try container.encode(v)
        case .bool(let v): try container.encode(v)
        case .null: try container.encodeNil()
        }
    }

    var stringValue: String? {
        if case .string(let v) = self { return v }
        return nil
    }

    var intValue: Int? {
        if case .int(let v) = self { return v }
        return nil
    }
}
