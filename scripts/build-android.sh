#!/bin/bash
# Build LingJi Android APK

set -e

echo "🏗️ Building LingJi Android APK..."

# 1. Clean
echo "🧹 Cleaning..."
rm -rf dist .next

# 2. Temporarily move API routes out (static export doesn't support them)
echo "📁 Preparing for static export..."
mkdir -p _api_backup
if [ -d "app/api" ]; then
  mv app/api _api_backup/
fi

# 3. Use mobile config
cp next.config.ts next.config.ts.backup
cp next.config.mobile.ts next.config.ts

# 4. Build Next.js static export
echo "📦 Building Next.js (static export)..."
npx next build

# 5. Restore original config and API routes
mv next.config.ts.backup next.config.ts
if [ -d "_api_backup/api" ]; then
  mv _api_backup/api app/
  rmdir _api_backup 2>/dev/null || true
fi

# 6. Check if dist was created
if [ ! -d "dist" ]; then
  echo "❌ Error: dist/ directory not created"
  exit 1
fi

echo "✅ Web build complete: dist/"
ls -la dist/

# 7. Sync to Android
echo "📲 Syncing to Android..."
npx cap sync android

# 8. Build debug APK
echo "🔨 Building APK..."
cd android
export ANDROID_HOME=/opt/android-sdk
export JAVA_HOME=/usr/lib/jvm/java-17-openjdk-amd64
./gradlew assembleDebug

echo "✅ APK built: android/app/build/outputs/apk/debug/app-debug.apk"
