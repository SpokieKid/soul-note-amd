"use client";

import { useState, useRef, useCallback, useEffect } from "react";
import { getASR } from "@/lib/asr";
import { useRouter } from "next/navigation";

interface VoiceChatDialogProps {
  isOpen: boolean;
  onClose: () => void;
  initialText?: string;
}

export default function VoiceChatDialog({ isOpen, onClose, initialText = "" }: VoiceChatDialogProps) {
  const [isRecording, setIsRecording] = useState(false);
  const [transcript, setTranscript] = useState(initialText);
  const [error, setError] = useState<string | null>(null);
  const asr = getASR();
  const router = useRouter();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const animationRef = useRef<number>(0);

  // Draw audio visualization
  const drawWaveform = useCallback((analyser: AnalyserNode) => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const draw = () => {
      const bufferLength = analyser.frequencyBinCount;
      const dataArray = new Uint8Array(bufferLength);
      analyser.getByteTimeDomainData(dataArray);

      ctx.fillStyle = "#FFFDF7";
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      ctx.lineWidth = 2;
      ctx.strokeStyle = "#9B7AFF";
      ctx.beginPath();

      const sliceWidth = canvas.width / bufferLength;
      let x = 0;

      for (let i = 0; i < bufferLength; i++) {
        const v = dataArray[i] / 128.0;
        const y = (v * canvas.height) / 2;

        if (i === 0) {
          ctx.moveTo(x, y);
        } else {
          ctx.lineTo(x, y);
        }
        x += sliceWidth;
      }

      ctx.lineTo(canvas.width, canvas.height / 2);
      ctx.stroke();

      animationRef.current = requestAnimationFrame(draw);
    };

    draw();
  }, []);

  const startRecording = useCallback(async () => {
    try {
      setError(null);
      setIsRecording(true);

      await asr.startWebSpeech({
        onResult: (text, isFinal) => {
          setTranscript(text);
          if (isFinal && text.trim()) {
            // Auto-submit when speech is complete
            setTimeout(() => {
              handleSubmit(text);
            }, 500);
          }
        },
        onError: (err) => {
          setError(err);
          setIsRecording(false);
        },
        onEnd: () => {
          setIsRecording(false);
        },
      });
    } catch (err) {
      setError((err as Error).message);
      setIsRecording(false);
    }
  }, [asr]);

  const stopRecording = useCallback(() => {
    asr.stop();
    setIsRecording(false);
  }, [asr]);

  const handleSubmit = useCallback((text: string) => {
    if (!text.trim()) return;
    
    // Navigate to new chat with the transcript as query param
    const encodedText = encodeURIComponent(text.trim());
    router.push(`/chat/new?voice=${encodedText}`);
    onClose();
  }, [router, onClose]);

  // Cleanup animation on unmount
  useEffect(() => {
    return () => {
      if (animationRef.current) {
        cancelAnimationFrame(animationRef.current);
      }
    };
  }, []);

  // Reset state when dialog opens
  useEffect(() => {
    if (isOpen) {
      setTranscript(initialText);
      setError(null);
      setIsRecording(false);
    }
  }, [isOpen, initialText]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/30 backdrop-blur-sm">
      <div className="bg-cream rounded-3xl shadow-2xl w-[90%] max-w-md p-6">
        {/* Header */}
        <div className="flex items-center justify-between mb-6">
          <h2 className="text-lg font-bold text-ink">🎤 语音对话</h2>
          <button
            onClick={onClose}
            className="w-8 h-8 rounded-full bg-surface-sunken flex items-center justify-center text-ink-secondary"
          >
            ✕
          </button>
        </div>

        {/* Transcript Display */}
        <div className="bg-surface-sunken rounded-2xl p-4 min-h-[120px] mb-4">
          {transcript ? (
            <p className="text-ink text-lg leading-relaxed">{transcript}</p>
          ) : (
            <p className="text-ink-tertiary text-center">
              {isRecording ? "正在聆听..." : "点击下方按钮开始说话"}
            </p>
          )}
        </div>

        {/* Error Message */}
        {error && (
          <div className="bg-peach/20 text-peach rounded-xl p-3 mb-4 text-sm">
            {error}
          </div>
        )}

        {/* Visualizer Canvas */}
        {isRecording && (
          <canvas
            ref={canvasRef}
            width={300}
            height={60}
            className="w-full h-16 mb-4 rounded-xl bg-surface-sunken"
          />
        )}

        {/* Action Buttons */}
        <div className="flex gap-3">
          {isRecording ? (
            <>
              <button
                onClick={stopRecording}
                className="flex-1 h-14 rounded-2xl bg-peach text-white font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition"
              >
                ⏹️ 停止
              </button>
              <button
                onClick={() => handleSubmit(transcript)}
                disabled={!transcript.trim()}
                className="flex-1 h-14 rounded-2xl bg-mint text-white font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition disabled:opacity-50"
              >
                ➡️ 发送
              </button>
            </>
          ) : (
            <button
              onClick={startRecording}
              className="flex-1 h-14 rounded-2xl bg-lavender text-white font-bold text-lg flex items-center justify-center gap-2 active:scale-95 transition"
            >
              <span className="text-2xl">🎤</span>
              开始说话
            </button>
          )}
        </div>

        {/* Hint */}
        <p className="text-center text-ink-tertiary text-xs mt-4">
          {asr.isWebSpeechSupported()
            ? "使用浏览器原生语音识别，无需额外配置"
            : "当前浏览器不支持语音识别，请使用 Chrome"}
        </p>
      </div>
    </div>
  );
}
