/**
 * [INPUT]: Depends on PushNotificationService
 * [OUTPUT]: Exports AppDelegate (UIApplicationDelegate for APNs)
 * [POS]: Minimal delegate, only handles remote notification token registration
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import UIKit

final class AppDelegate: NSObject, UIApplicationDelegate {
    func application(
        _ application: UIApplication,
        didFinishLaunchingWithOptions launchOptions: [UIApplication.LaunchOptionsKey: Any]? = nil
    ) -> Bool {
        application.registerForRemoteNotifications()
        return true
    }

    func application(
        _ application: UIApplication,
        didRegisterForRemoteNotificationsWithDeviceToken deviceToken: Data
    ) {
        Task { @MainActor in
            PushNotificationService.shared.didRegisterForRemoteNotifications(withDeviceToken: deviceToken)
        }
    }

    func application(
        _ application: UIApplication,
        didFailToRegisterForRemoteNotificationsWithError error: Error
    ) {
        print("[LingJi] APNs registration failed: \(error.localizedDescription)")
    }
}
