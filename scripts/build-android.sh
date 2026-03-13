#!/bin/bash
# Build LingJi Android APK

set -e

echo "🏗️ Building LingJi Android APK..."

# 1. Clean
echo "🧹 Cleaning..."
rm -rf dist .next

# 2. Temporarily move server-dependent routes out (static export doesn't support server data)
echo "📁 Preparing for static export..."
mkdir -p _backup

# Move API routes
if [ -d "app/api" ]; then
  mv app/api _backup/
fi

# Move auth callback
if [ -d "app/auth/callback" ]; then
  mkdir -p _backup/auth
  mv app/auth/callback _backup/auth/
fi

# Move dynamic pages that need server data
if [ -d "app/letter" ]; then
  mv app/letter _backup/
fi
if [ -d "app/(main)/chat/[id]" ]; then
  mkdir -p _backup/main_chat
  mv "app/(main)/chat/[id]" _backup/main_chat/
fi
if [ -d "app/(main)/diary/[id]" ]; then
  mkdir -p _backup/main_diary
  mv "app/(main)/diary/[id]" _backup/main_diary/
fi

# 3. Use mobile config
cp next.config.ts next.config.ts.backup
cp next.config.mobile.ts next.config.ts

# 4. Build Next.js static export
echo "📦 Building Next.js (static export)..."
npx next build

# 5. Restore original config and all routes
mv next.config.ts.backup next.config.ts

if [ -d "_backup/api" ]; then
  mv _backup/api app/
fi
if [ -d "_backup/auth/callback" ]; then
  mv _backup/auth/callback app/auth/
  rmdir _backup/auth 2>/dev/null || true
fi
if [ -d "_backup/letter" ]; then
  mv _backup/letter app/
fi
if [ -d "_backup/main_chat/[id]" ]; then
  mkdir -p "app/(main)/chat"
  mv _backup/main_chat/[id] "app/(main)/chat/"
  rmdir _backup/main_chat 2>/dev/null || true
fi
if [ -d "_backup/main_diary/[id]" ]; then
  mkdir -p "app/(main)/diary"
  mv _backup/main_diary/[id] "app/(main)/diary/"
  rmdir _backup/main_diary 2>/dev/null || true
fi

rmdir _backup 2>/dev/null || true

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

echo ""
echo "✅ APK built successfully!"
echo "📍 Location: android/app/build/outputs/apk/debug/app-debug.apk"
echo ""
echo "To install on device:"
echo "  adb install android/app/build/outputs/apk/debug/app-debug.apk"
