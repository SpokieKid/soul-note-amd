/**
 * [INPUT]: Depends on window.webkit (iOS) or Capacitor (Android)
 * [OUTPUT]: Exports bridge functions for native iOS/Android communication
 * [POS]: JS Bridge interface — detects native context and provides typed message helpers
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */
import { Share } from '@capacitor/share';
import { Preferences } from '@capacitor/preferences';
import { NativeBiometric } from '@capgo/capacitor-native-biometric';
import { Haptics, ImpactStyle, NotificationType } from '@capacitor/haptics';

type HapticType = "light" | "medium" | "success" | "warning" | "error";
type Platform = 'ios' | 'android' | 'web';

// Capacitor window types
interface CapacitorWindow extends Window {
  Capacitor?: {
    isNativePlatform(): boolean;
    getPlatform(): string;
  };
  webkit?: {
    messageHandlers?: {
      lingji?: {
        postMessage(message: string): void;
      };
    };
  };
}

// Detect platform
export function getPlatform(): Platform {
  if (typeof window === 'undefined') return 'web';
  const win = window as CapacitorWindow;
  if (win.Capacitor?.isNativePlatform()) {
    return win.Capacitor.getPlatform() === 'ios' ? 'ios' : 'android';
  }
  if (win.webkit?.messageHandlers?.lingji) return 'ios';
  return 'web';
}

export function isNativeApp(): boolean {
  return getPlatform() !== 'web';
}

export function isAndroid(): boolean {
  return getPlatform() === 'android';
}

export function isIOS(): boolean {
  return getPlatform() === 'ios';
}

// iOS WKWebView bridge
function postMessage(type: string, data?: Record<string, unknown>) {
  if (!isIOS()) return;
  const win = window as CapacitorWindow;
  win.webkit!.messageHandlers!.lingji!.postMessage(
    JSON.stringify({ type, data: data || {} })
  );
}

// Haptic feedback (cross-platform)
export const haptic = async (type: HapticType) => {
  if (isIOS()) {
    postMessage("requestHaptic", { type });
    return;
  }
  if (isAndroid()) {
    try {
      const styleMap: Record<string, ImpactStyle> = {
        light: ImpactStyle.Light,
        medium: ImpactStyle.Medium,
      };
      const notifMap: Record<string, NotificationType> = {
        success: NotificationType.Success,
        warning: NotificationType.Warning,
        error: NotificationType.Error,
      };
      if (styleMap[type]) {
        await Haptics.impact({ style: styleMap[type] });
      } else if (notifMap[type]) {
        await Haptics.notification({ type: notifMap[type] });
      }
    } catch {
      // Haptics not available
    }
  }
};

// Checkin complete notification
export const notifyCheckinComplete = (mood: string, streak: number) => {
  if (isIOS()) {
    postMessage("checkinComplete", { mood, streak });
  }
  // Android handles this via preferences/widget sync if needed
};

// Diary written notification
export const notifyDiaryWritten = (mood: string | null) => {
  if (isIOS()) {
    postMessage("diaryWritten", { mood });
  }
};

// Share card (cross-platform)
export const shareCardNative = async (imageData: string, caption: string) => {
  if (isIOS()) {
    postMessage("shareCard", { imageData, caption });
    return;
  }
  if (isAndroid()) {
    // Convert base64 to blob and share
    try {
      const byteString = atob(imageData.split(',')[1] || imageData);
      const mimeString = (imageData.split(',')[0]?.match(/:(.*?);/) || [])[1] || 'image/png';
      const ab = new ArrayBuffer(byteString.length);
      const ia = new Uint8Array(ab);
      for (let i = 0; i < byteString.length; i++) {
        ia[i] = byteString.charCodeAt(i);
      }
      const blob = new Blob([ab], { type: mimeString });
      const file = new File([blob], 'lingji-card.png', { type: mimeString });
      
      const nav = navigator as { canShare?: (data?: { files?: File[] }) => boolean; share?: (data?: { files?: File[]; title?: string; text?: string }) => Promise<void> };
      if (nav.canShare && nav.share && nav.canShare({ files: [file] })) {
        await nav.share({
          files: [file],
          title: '灵记 · 灵魂卡片',
          text: caption,
        });
      } else {
        await Share.share({
          title: '灵记 · 灵魂卡片',
          text: caption,
        });
      }
    } catch {
      // Fallback to text share
      await Share.share({
        title: '灵记 · 灵魂卡片',
        text: caption,
      });
    }
  }
};

// Auth state changed
export const notifyAuthStateChanged = (
  userId: string | null,
  accessToken?: string | null
) => {
  if (isIOS()) {
    postMessage("authStateChanged", { userId, accessToken });
  }
  if (isAndroid()) {
    // Store auth in preferences for widget/backup
    Preferences.set({ key: 'auth_user_id', value: userId || '' });
    if (accessToken) {
      Preferences.set({ key: 'auth_token', value: accessToken });
    }
  }
};

// Biometric authentication (Android only, iOS handles in Swift)
export const authenticateBiometric = async (reason?: string): Promise<boolean> => {
  if (!isAndroid()) return false;
  try {
    await NativeBiometric.verifyIdentity({
      reason: reason || '验证身份以解锁灵记',
      title: '生物识别验证',
      subtitle: '使用指纹或面部识别解锁',
      description: '保护您的日记隐私',
      maxAttempts: 3,
    });
    return true;
  } catch {
    return false;
  }
};

// Check biometric availability
export const isBiometricAvailable = async (): Promise<boolean> => {
  if (!isAndroid()) return false;
  try {
    const { isAvailable } = await NativeBiometric.isAvailable();
    return isAvailable;
  } catch {
    return false;
  }
};

// Store secure value (Android)
export const setSecureValue = async (key: string, value: string) => {
  if (isAndroid()) {
    await Preferences.set({ key, value });
  }
};

// Get secure value (Android)
export const getSecureValue = async (key: string): Promise<string | null> => {
  if (isAndroid()) {
    const { value } = await Preferences.get({ key });
    return value;
  }
  return null;
};
