/**
 * [INPUT]: Depends on window.webkit (iOS WKWebView bridge)
 * [OUTPUT]: Exports bridge functions for native iOS communication
 * [POS]: JS Bridge interface — detects native context and provides typed message helpers
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

type HapticType = "light" | "medium" | "success" | "warning" | "error";

export function isNativeApp(): boolean {
  return (
    typeof window !== "undefined" &&
    !!window.webkit?.messageHandlers?.lingji
  );
}

function postMessage(type: string, data?: Record<string, unknown>) {
  if (!isNativeApp()) return;
  window.webkit!.messageHandlers!.lingji!.postMessage(
    JSON.stringify({ type, data: data || {} })
  );
}

export const haptic = (type: HapticType) =>
  postMessage("requestHaptic", { type });

export const notifyCheckinComplete = (mood: string, streak: number) =>
  postMessage("checkinComplete", { mood, streak });

export const notifyDiaryWritten = (mood: string | null) =>
  postMessage("diaryWritten", { mood });

export const shareCardNative = (imageData: string, caption: string) =>
  postMessage("shareCard", { imageData, caption });

export const notifyAuthStateChanged = (
  userId: string | null,
  accessToken?: string | null
) => postMessage("authStateChanged", { userId, accessToken });
