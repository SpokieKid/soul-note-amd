#!/bin/bash
# Build LingJi Android APK

set -e

echo "🏗️ Building LingJi Android APK..."

# 1. Build Next.js static export
echo "📦 Building Next.js..."
npm run build

# 2. Sync to Android
echo "📲 Syncing to Android..."
npx cap sync android

# 3. Build debug APK
echo "🔨 Building APK..."
cd android
./gradlew assembleDebug

echo "✅ APK built: android/app/build/outputs/apk/debug/app-debug.apk"
