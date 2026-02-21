/**
 * [INPUT]: None
 * [OUTPUT]: Global TypeScript declarations for iOS WKWebView bridge
 * [POS]: Type safety for native bridge communication
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

interface Window {
  webkit?: {
    messageHandlers?: {
      lingji?: {
        postMessage: (body: string) => void;
      };
    };
  };
  lingji?: {
    isNative: boolean;
    onNativeReady: () => void;
    onBiometricResult: (success: boolean) => void;
    onImportContent?: (data: { title: string; content: string }) => void;
  };
}
