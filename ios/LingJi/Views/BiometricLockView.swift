/**
 * [INPUT]: Depends on BiometricService
 * [OUTPUT]: Exports BiometricLockView (full-screen lock overlay)
 * [POS]: Security gate overlay, shown on app launch/resume when biometric lock is enabled
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI

struct BiometricLockView: View {
    @ObservedObject var biometricService = BiometricService.shared

    var body: some View {
        ZStack {
            Color(red: 1.0, green: 0.992, blue: 0.969) // cream
                .ignoresSafeArea()

            VStack(spacing: 24) {
                Image(systemName: "lock.fill")
                    .font(.system(size: 48))
                    .foregroundStyle(Color(red: 0.608, green: 0.478, blue: 1.0)) // lavender

                Text("灵记")
                    .font(.system(size: 28, weight: .medium, design: .rounded))
                    .foregroundStyle(.primary)

                Text("Unlock to access your diary")
                    .font(.subheadline)
                    .foregroundStyle(.secondary)

                Button {
                    Task { await biometricService.authenticate() }
                } label: {
                    Label(
                        biometricService.biometricTypeName,
                        systemImage: biometricService.biometricTypeIcon
                    )
                    .font(.headline)
                    .padding(.horizontal, 32)
                    .padding(.vertical, 14)
                    .background(Color(red: 0.608, green: 0.478, blue: 1.0)) // lavender
                    .foregroundStyle(.white)
                    .clipShape(Capsule())
                }
                .padding(.top, 8)
            }
        }
        .task {
            await biometricService.authenticate()
        }
    }
}
