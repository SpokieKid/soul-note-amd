/**
 * [INPUT]: Depends on UIKit (UIImpactFeedbackGenerator, UINotificationFeedbackGenerator)
 * [OUTPUT]: Exports HapticFeedbackManager singleton
 * [POS]: Centralized haptic engine, called by WebViewCoordinator on bridge haptic messages
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import UIKit

final class HapticFeedbackManager {
    static let shared = HapticFeedbackManager()

    private let lightGenerator = UIImpactFeedbackGenerator(style: .light)
    private let mediumGenerator = UIImpactFeedbackGenerator(style: .medium)
    private let notificationGenerator = UINotificationFeedbackGenerator()

    private init() {
        lightGenerator.prepare()
        mediumGenerator.prepare()
        notificationGenerator.prepare()
    }

    func light() { lightGenerator.impactOccurred() }
    func medium() { mediumGenerator.impactOccurred() }
    func success() { notificationGenerator.notificationOccurred(.success) }
    func warning() { notificationGenerator.notificationOccurred(.warning) }
    func error() { notificationGenerator.notificationOccurred(.error) }
}
