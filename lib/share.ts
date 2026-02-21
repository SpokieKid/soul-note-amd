/**
 * [INPUT]: Depends on lib/card-generator
 * [OUTPUT]: Exports shareToXiaohongshu() — save image + copy caption
 * [POS]: Share flow utility for Xiaohongshu-optimized sharing
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { captureCard, saveToGallery } from "./card-generator";

interface ShareOptions {
  cardElement: HTMLElement;
  caption: string;
  filename?: string;
}

/**
 * Complete Xiaohongshu share flow:
 * 1. Generate high-res card image from DOM
 * 2. Save to gallery / trigger share
 * 3. Copy caption text to clipboard
 */
export async function shareToXiaohongshu({
  cardElement,
  caption,
  filename = "lingji-card.png",
}: ShareOptions) {
  // Generate image
  const blob = await captureCard(cardElement);

  // Save to gallery
  await saveToGallery(blob, filename);

  // Copy caption to clipboard
  await navigator.clipboard.writeText(caption);

  return { success: true };
}

/**
 * Generate a Xiaohongshu caption for a soul portrait card.
 */
export function generateSoulPortraitCaption(diaryCount: number, oneLiner: string): string {
  return `AI 读了我写的 ${diaryCount} 篇日记之后，说我是${oneLiner.replace("你是那种", "").replace("的人", "")}的人

连续写了这么多天日记，终于解锁了完整灵魂画像

#灵记 #AI日记 #灵魂画像 #情绪记录 #自我成长`;
}
