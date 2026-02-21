/**
 * [INPUT]: Depends on Social framework, AppGroup (shared staging)
 * [OUTPUT]: Exports ShareViewController (Share Extension entry point)
 * [POS]: Receives shared text from Apple Notes, stages it for main app import
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import UIKit
import UniformTypeIdentifiers

class ShareViewController: UIViewController {
    private static let appGroupID = "group.com.lingji.diary"

    override func viewDidLoad() {
        super.viewDidLoad()
        extractSharedContent()
    }

    private func extractSharedContent() {
        guard let items = extensionContext?.inputItems as? [NSExtensionItem] else {
            close()
            return
        }

        for item in items {
            guard let attachments = item.attachments else { continue }

            for attachment in attachments {
                if attachment.hasItemConformingToTypeIdentifier(UTType.plainText.identifier) {
                    attachment.loadItem(forTypeIdentifier: UTType.plainText.identifier) { [weak self] data, _ in
                        if let text = data as? String {
                            self?.stageAndOpenApp(
                                title: item.attributedContentText?.string ?? "Imported Note",
                                content: text
                            )
                        }
                    }
                    return
                }
            }
        }

        close()
    }

    private func stageAndOpenApp(title: String, content: String) {
        let defaults = UserDefaults(suiteName: Self.appGroupID)
        defaults?.set(title, forKey: "import_pending_title")
        defaults?.set(content, forKey: "import_pending_content")
        defaults?.set(Date().timeIntervalSince1970, forKey: "import_pending_date")

        // Open main app via URL scheme
        if let url = URL(string: "lingji://import-pending") {
            var responder: UIResponder? = self
            while let r = responder {
                if let app = r as? UIApplication {
                    app.open(url)
                    break
                }
                responder = r.next
            }
        }

        DispatchQueue.main.asyncAfter(deadline: .now() + 0.3) { [weak self] in
            self?.close()
        }
    }

    private func close() {
        extensionContext?.completeRequest(returningItems: nil)
    }
}
