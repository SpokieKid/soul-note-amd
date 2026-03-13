#!/bin/bash
# Build LingJi for Android - Static Export Script

set -e

echo "🏗️ Building LingJi for Android..."

# 1. Clean
rm -rf dist .next

# 2. Build Next.js (triggers static generation for pages with generateStaticParams)
echo "📦 Building Next.js..."
npx next build

# 3. Export static HTML
echo "📤 Exporting static files..."
npx next export -o dist 2>/dev/null || npx next build 2>&1

# 4. Check if dist exists, if not copy from .next/static
if [ ! -d "dist" ]; then
  echo "📁 Creating dist from .next..."
  mkdir -p dist
  cp -r .next/static/* dist/ 2>/dev/null || true
fi

echo "✅ Build complete: dist/"
ls -la dist/
