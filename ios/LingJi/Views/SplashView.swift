/**
 * [INPUT]: None
 * [OUTPUT]: Exports SplashView (loading screen while WebView loads)
 * [POS]: Overlay view shown during initial page load, matches PWA design tokens
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import SwiftUI

struct SplashView: View {
    var body: some View {
        ZStack {
            Color(red: 1.0, green: 0.992, blue: 0.969) // #FFFDF7 cream
                .ignoresSafeArea()

            VStack(spacing: 16) {
                Text("灵记")
                    .font(.system(size: 36, weight: .medium, design: .rounded))
                    .foregroundStyle(Color(red: 0.608, green: 0.478, blue: 1.0)) // #9B7AFF lavender

                ProgressView()
                    .tint(Color(red: 1.0, green: 0.541, blue: 0.541)) // #FF8A8A peach
            }
        }
    }
}
