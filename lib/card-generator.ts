/**
 * [INPUT]: Depends on html-to-image library
 * [OUTPUT]: Exports captureCardAsDataUrl(), captureCard(), saveToGallery()
 * [POS]: Client-side card image generator, used by share flow
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { toPng, getFontEmbedCSS } from "html-to-image";

/**
 * Capture a DOM element as a high-res PNG data URL.
 * Pre-embeds webfont data (LXGW WenKai from CDN) into the SVG foreignObject
 * so the font renders correctly in the captured image.
 */
export async function captureCardAsDataUrl(element: HTMLElement): Promise<string> {
  const fontEmbedCSS = await getFontEmbedCSS(element);

  return toPng(element, {
    quality: 1,
    pixelRatio: 3,
    cacheBust: true,
    fontEmbedCSS,
  });
}

/**
 * Capture a DOM element as a PNG image blob.
 * Converts data URL to Blob without fetch() to avoid CSP connect-src restrictions.
 */
export async function captureCard(element: HTMLElement): Promise<Blob> {
  const dataUrl = await captureCardAsDataUrl(element);
  const [header, base64] = dataUrl.split(",");
  const mime = header.match(/:(.*?);/)?.[1] || "image/png";
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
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
