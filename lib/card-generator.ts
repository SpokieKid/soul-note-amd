/**
 * [INPUT]: Depends on html-to-image library
 * [OUTPUT]: Exports captureCard() to convert DOM element to image blob
 * [POS]: Client-side card image generator, used by share flow
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { toPng } from "html-to-image";

/**
 * Capture a DOM element as a PNG image blob.
 * The element should be a 3:4 ratio card component.
 */
export async function captureCard(element: HTMLElement): Promise<Blob> {
  const dataUrl = await toPng(element, {
    quality: 1,
    pixelRatio: 3, // High DPI for crisp Xiaohongshu sharing
    cacheBust: true,
  });

  const response = await fetch(dataUrl);
  return response.blob();
}

/**
 * Save a blob as a file download (mobile: saves to camera roll via share API).
 */
export async function saveToGallery(blob: Blob, filename = "lingji-card.png") {
  const file = new File([blob], filename, { type: "image/png" });

  // Try native share first (mobile)
  if (navigator.share && navigator.canShare?.({ files: [file] })) {
    await navigator.share({ files: [file] });
    return;
  }

  // Fallback: download
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
