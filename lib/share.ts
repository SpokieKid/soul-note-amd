/**
 * [INPUT]: Depends on lib/card-generator
 * [OUTPUT]: Exports shareToXiaohongshu(), generateDiaryCaption(), generateSoulPortraitCaption(), generateSoulLetterCaption()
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

  // Copy caption to clipboard (non-fatal — image save is the priority)
  try {
    await navigator.clipboard.writeText(caption);
  } catch {
    // Clipboard API may fail without secure context or user gesture
  }

  return { success: true };
}

/**
 * Generate a Xiaohongshu caption for a shared diary entry.
 */
export function generateDiaryCaption(dateStr: string, moodLabel?: string): string {
  return `${dateStr} 的心情日记${moodLabel ? ` · ${moodLabel}` : ""}

用文字记录生活的温度

#灵记 #AI日记 #心情日记 #情绪记录 #日记分享`;
}

/**
 * Generate a Xiaohongshu caption for a soul portrait card.
 */
export function generateSoulPortraitCaption(diaryCount: number, oneLiner: string): string {
  return `小灵读了我写的 ${diaryCount} 篇日记之后，说我是${oneLiner.replace("你是那种", "").replace("的人", "")}的人

连续写了这么多天日记，终于解锁了完整灵魂画像

#灵记 #AI日记 #灵魂画像 #情绪记录 #自我成长`;
}

/**
 * Generate a Xiaohongshu caption for a Soul Letter referral card.
 */
export function generateSoulLetterCaption(insight: string): string {
  return `有个在意我的人，送了我一封灵书

「${insight}」

这是来自小灵的灵魂洞察，打开灵记，开启属于你的灵魂日记

#灵记 #灵书 #灵魂日记 #小灵 #自我成长`;
}
