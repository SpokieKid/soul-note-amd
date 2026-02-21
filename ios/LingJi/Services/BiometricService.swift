/**
 * [INPUT]: Depends on LocalAuthentication framework
 * [OUTPUT]: Exports BiometricService singleton (lock state, Face ID / Touch ID)
 * [POS]: Security service managing biometric lock lifecycle
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import LocalAuthentication
import SwiftUI

@MainActor
final class BiometricService: ObservableObject {
    static let shared = BiometricService()

    @Published var isLocked = false
    @Published var isEnabled: Bool {
        didSet { UserDefaults.standard.set(isEnabled, forKey: "biometric_enabled") }
    }

    private var backgroundTimestamp: Date?
    private let lockTimeout: TimeInterval = 60

    private init() {
        isEnabled = UserDefaults.standard.bool(forKey: "biometric_enabled")
        if isEnabled { isLocked = true }
    }

    // MARK: - Biometric Info

    var biometricTypeName: String {
        let context = LAContext()
        _ = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        switch context.biometryType {
        case .faceID: return "Unlock with Face ID"
        case .touchID: return "Unlock with Touch ID"
        case .opticID: return "Unlock with Optic ID"
        default: return "Unlock with Passcode"
        }
    }

    var biometricTypeIcon: String {
        let context = LAContext()
        _ = context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: nil)
        switch context.biometryType {
        case .faceID: return "faceid"
        case .touchID: return "touchid"
        case .opticID: return "opticid"
        default: return "lock.open"
        }
    }

    // MARK: - Authentication

    func authenticate() async {
        let context = LAContext()
        var error: NSError?

        guard context.canEvaluatePolicy(.deviceOwnerAuthenticationWithBiometrics, error: &error) else {
            // Biometrics unavailable — fall through to passcode
            guard context.canEvaluatePolicy(.deviceOwnerAuthentication, error: &error) else {
                isLocked = false
                return
            }
            do {
                let success = try await context.evaluatePolicy(
                    .deviceOwnerAuthentication,
                    localizedReason: "Unlock your diary"
                )
                if success { isLocked = false }
            } catch {
                // User cancelled — stay locked
            }
            return
        }

        do {
            let success = try await context.evaluatePolicy(
                .deviceOwnerAuthenticationWithBiometrics,
                localizedReason: "Unlock your diary"
            )
            if success { isLocked = false }
        } catch {
            // User cancelled — stay locked
        }
    }

    // MARK: - Scene Phase

    func handleScenePhaseChange(_ phase: ScenePhase) {
        guard isEnabled else { return }

        switch phase {
        case .background:
            backgroundTimestamp = Date()
        case .active:
            if let ts = backgroundTimestamp, Date().timeIntervalSince(ts) > lockTimeout {
                isLocked = true
            }
            backgroundTimestamp = nil
        default:
            break
        }
    }
}
