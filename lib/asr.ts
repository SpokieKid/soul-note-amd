/**
 * [INPUT]: Alibaba Cloud ASR API, browser MediaRecorder API
 * [OUTPUT]: Exports ASR wrapper for voice-to-text conversion
 * [POS]: Core voice interaction module for Soul Note
 * [PROTOCOL]: Update this header on changes, then check CLAUDE.md
 */

import { trackEvent } from "./analytics";

/* Web Speech API — not in all TS libs, declare minimal shape */
interface SpeechResult { readonly transcript: string; readonly isFinal?: boolean }
interface SpeechResultList { readonly length: number; [index: number]: SpeechResult; readonly isFinal: boolean }
interface SpeechRecognitionEvt { readonly results: SpeechResultList[] }

interface SpeechRecognitionAPI extends EventTarget {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  start(): void;
  stop(): void;
  onresult: ((event: SpeechRecognitionEvt) => void) | null;
  onerror: ((event: Event & { error: string }) => void) | null;
  onend: (() => void) | null;
}

// Alibaba Cloud ASR configuration
// Get credentials from environment variables
const ALI_ASR_API_URL = "https://nls-gateway.cn-shanghai.aliyuncs.com/stream/v1/asr";
const APP_KEY = process.env.NEXT_PUBLIC_ALI_ASR_APP_KEY || "";

interface ASRResult {
  text: string;
  confidence?: number;
  finished?: boolean;
}

interface ASROptions {
  format?: "pcm" | "wav" | "mp3";
  sampleRate?: number;
  enablePunctuation?: boolean;
  enableInverseTextNormalization?: boolean;
  onResult?: (result: ASRResult) => void;
  onError?: (error: string) => void;
  onComplete?: () => void;
}

class AliyunASR {
  private audioContext: AudioContext | null = null;
  private mediaRecorder: MediaRecorder | null = null;
  private recognition: SpeechRecognitionAPI | null = null;
  private isRecording = false;

  constructor() {
    // Check for Web Speech API (fallback)
    if (typeof window !== "undefined") {
      const w = window as unknown as Record<string, unknown>;
      const Ctor = (w.SpeechRecognition || w.webkitSpeechRecognition) as (new () => SpeechRecognitionAPI) | undefined;
      if (Ctor) {
        this.recognition = new Ctor();
        this.recognition.continuous = false;
        this.recognition.interimResults = true;
        this.recognition.lang = "zh-CN";
      }
    }
  }

  /**
   * Check if Web Speech API is available
   */
  isWebSpeechSupported(): boolean {
    return !!this.recognition;
  }

  /**
   * Check if Alibaba Cloud ASR is configured
   */
  isAliyunConfigured(): boolean {
    return !!APP_KEY;
  }

  /**
   * Start voice recording using Web Speech API (free, browser-native)
   * This is the primary method for web apps
   */
  async startWebSpeech(options: {
    onResult: (text: string, isFinal: boolean) => void;
    onError?: (error: string) => void;
    onEnd?: () => void;
  }): Promise<void> {
    if (!this.recognition) {
      options.onError?.("Web Speech API not supported in this browser");
      return;
    }

    return new Promise((resolve, reject) => {
      if (!this.recognition) {
        reject(new Error("Speech recognition not available"));
        return;
      }

      this.recognition.onresult = (event) => {
        const results = Array.from(event.results) as SpeechResultList[];
        const transcript = results
          .map((r: SpeechResultList) => r[0].transcript)
          .join("");
        const isFinal = event.results[event.results.length - 1].isFinal;
        options.onResult(transcript, isFinal);
        if (isFinal) {
          this.isRecording = false;
          options.onEnd?.();
        }
      };

      this.recognition.onerror = (event) => {
        this.isRecording = false;
        const errorMap: Record<string, string> = {
          "no-speech": "没有检测到语音，请再说一次",
          "audio-capture": "无法访问麦克风",
          "not-allowed": "请允许麦克风权限",
          "network": "网络连接失败",
        };
        options.onError?.(errorMap[event.error] || `语音识别错误: ${event.error}`);
      };

      this.recognition.onend = () => {
        this.isRecording = false;
        options.onEnd?.();
      };

      this.isRecording = true;
      this.recognition.start();
      trackEvent("asr_start", { method: "webspeech" });
    });
  }

  /**
   * Stop voice recording
   */
  stop(): void {
    if (this.recognition && this.isRecording) {
      this.recognition.stop();
      this.isRecording = false;
    }
  }

  /**
   * Send audio file to Alibaba Cloud ASR for transcription
   * Used for longer recordings or when higher accuracy is needed
   */
  async transcribeAudio(audioBlob: Blob): Promise<string> {
    if (!this.isAliyunConfigured()) {
      throw new Error("阿里云 ASR 未配置，请设置 NEXT_PUBLIC_ALI_ASR_APP_KEY");
    }

    const formData = new FormData();
    formData.append("audio", audioBlob, "recording.pcm");
    formData.append("appkey", APP_KEY);
    formData.append("format", "pcm");
    formData.append("sample_rate", "16000");
    formData.append("enable_punctuation", "true");
    formData.append("enable_inverse_text_normalization", "true");

    const response = await fetch(ALI_ASR_API_URL, {
      method: "POST",
      headers: {
        "Authorization": `APPCODE ${process.env.NEXT_PUBLIC_ALI_ASR_APP_CODE}`,
      },
      body: formData,
    });

    if (!response.ok) {
      throw new Error(`ASR request failed: ${response.status}`);
    }

    const data = await response.json();
    return data.result || "";
  }
}

// Singleton instance
let asrInstance: AliyunASR | null = null;

export function getASR(): AliyunASR {
  if (!asrInstance) {
    asrInstance = new AliyunASR();
  }
  return asrInstance;
}

export type { ASRResult, ASROptions };
