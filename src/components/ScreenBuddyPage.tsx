import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { createPortal } from "react-dom";
import {
  Camera,
  Crop,
  ExternalLink,
  Gauge,
  HelpCircle,
  Loader2,
  Monitor,
  Pause,
  Play,
  RotateCcw,
  Scissors,
  ShieldAlert,
  Sparkles,
  Square,
  Volume2,
  X,
} from "lucide-react";
import { AppStrings } from "../i18n";
import { naturalVoice } from "../lib/naturalVoice";
import {
  detectTextLanguage,
  splitSentences,
} from "../lib/textUtils";
import {
  DisplaySettings,
  Language,
  NormalizedBox,
  PageId,
  ScreenExplainResult,
  SyllableMap,
  TapTriggerCount,
} from "../types";
import { ErrorBanner } from "./ErrorBanner";
import { Mascot, MascotState } from "./Mascot";
import { SpeakButton } from "./SpeakButton";
import { VoicePicker } from "./VoicePicker";

interface ScreenBuddyPageProps {
  language: Language;
  settings: DisplaySettings;
  onUpdateSettings: (patch: Partial<DisplaySettings>) => void;
  onNavigate: (page: PageId) => void;
  t: AppStrings;
}

interface TapRipple {
  id: number;
  xPct: number; // 0..100 within media box
  yPct: number; // 0..100 within media box
}

interface DocumentPiP {
  requestWindow: (options?: { width?: number; height?: number }) => Promise<Window>;
}

const LOW_CONFIDENCE_THRESHOLD = 0.58;

function getDocumentPiP(): DocumentPiP | null {
  if (typeof window === "undefined") return null;
  const win = window as unknown as { documentPictureInPicture?: DocumentPiP };
  if (win.documentPictureInPicture && typeof win.documentPictureInPicture.requestWindow === "function") {
    return win.documentPictureInPicture;
  }
  return null;
}

function copyStylesToPiPWindow(targetDoc: Document): void {
  targetDoc.documentElement.lang = document.documentElement.lang || "en";
  targetDoc.documentElement.style.cssText = document.documentElement.style.cssText;
  if (document.documentElement.classList.contains("reduce-motion")) {
    targetDoc.documentElement.classList.add("reduce-motion");
  }

  for (const sheet of Array.from(document.styleSheets)) {
    try {
      if (sheet.href) {
        const link = targetDoc.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.href;
        targetDoc.head.appendChild(link);
      } else {
        const rules = Array.from(sheet.cssRules)
          .map((r) => r.cssText)
          .join("\n");
        const style = targetDoc.createElement("style");
        style.textContent = rules;
        targetDoc.head.appendChild(style);
      }
    } catch {
      // Cross-origin sheet: copy <link> tag directly if available
      if (sheet.ownerNode instanceof HTMLLinkElement && sheet.ownerNode.href) {
        const link = targetDoc.createElement("link");
        link.rel = "stylesheet";
        link.href = sheet.ownerNode.href;
        targetDoc.head.appendChild(link);
      }
    }
  }
}

export function ScreenBuddyPage({
  language,
  settings,
  onUpdateSettings,
  onNavigate,
  t,
}: ScreenBuddyPageProps) {
  const displayMediaSupported =
    typeof navigator !== "undefined" &&
    Boolean(navigator.mediaDevices && typeof navigator.mediaDevices.getDisplayMedia === "function");

  const pipSupported = Boolean(getDocumentPiP());

  // Sharing & PiP state
  const [isSharing, setIsSharing] = useState(false);
  const [pipContainer, setPipContainer] = useState<HTMLElement | null>(null);
  const [pipUnsupportedNotice, setPipUnsupportedNotice] = useState(false);
  const [screenError, setScreenError] = useState<string | null>(null);
  const [showVoiceDrawer, setShowVoiceDrawer] = useState(false);

  const streamRef = useRef<MediaStream | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const pipWindowRef = useRef<Window | null>(null);
  const stageBoxRef = useRef<HTMLDivElement | null>(null);

  // Frozen frame in memory ONLY while inspecting (never saved)
  const [videoDims, setVideoDims] = useState<{ w: number; h: number } | null>(null);
  const [frozenFrame, setFrozenFrame] = useState<{
    dataUrl: string;
    width: number;
    height: number;
  } | null>(null);

  // Lexi state & explanation result
  const [lexiState, setLexiState] = useState<MascotState>("waiting");
  const [explaining, setExplaining] = useState(false);
  const [result, setResult] = useState<ScreenExplainResult | null>(null);
  const [lowConfidenceMode, setLowConfidenceMode] = useState(false);
  const [lastTapPoint, setLastTapPoint] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.5 });
  const [lastBox, setLastBox] = useState<NormalizedBox | null>(null);
  const [splitWordsActive, setSplitWordsActive] = useState(false);
  const [syllableLookup, setSyllableLookup] = useState<SyllableMap>({});
  const [splittingBusy, setSplittingBusy] = useState(false);

  // Drag-a-box & tap ripples & keyboard reticle
  const [dragBoxMode, setDragBoxMode] = useState(false);
  const [dragDraft, setDragDraft] = useState<NormalizedBox | null>(null);
  const dragStartRef = useRef<{ x: number; y: number } | null>(null);
  const [ripples, setRipples] = useState<TapRipple[]>([]);
  const [reticlePos, setReticlePos] = useState<{ x: number; y: number }>({ x: 0.5, y: 0.5 });
  const [keyboardAimVisible, setKeyboardAimVisible] = useState(false);

  // Tap counting refs
  const tapTrackerRef = useRef<{
    count: number;
    lastTime: number;
    lastX: number;
    lastY: number;
    timer: number | null;
  }>({ count: 0, lastTime: 0, lastX: 0, lastY: 0, timer: null });

  const explainAbortRef = useRef<AbortController | null>(null);

  // Spoken playback state for Screen Buddy card
  const [playbackState, setPlaybackState] = useState<"idle" | "loading" | "playing" | "paused">("idle");
  const [activeSentenceIdx, setActiveSentenceIdx] = useState<number>(-1);
  const [usingFallbackVoice, setUsingFallbackVoice] = useState(false);

  // Optional welcome speech
  useEffect(() => {
    if (settings.autoSpeakWelcome) {
      void naturalVoice.play({
        text: `${t.screen.pageTitle}. ${t.screen.introSteps.join(". ")}.`,
        lang: language,
        voiceFeel: settings.voiceFeel,
        rate: settings.speechRate,
        naturalVoiceEnabled: settings.naturalVoiceEnabled,
        voiceURI: settings.voiceURI,
      });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Re-attach MediaStream whenever video element mounts/remounts (in-page or PiP)
  useEffect(() => {
    const vid = videoRef.current;
    const stream = streamRef.current;
    if (vid && stream && vid.srcObject !== stream) {
      vid.srcObject = stream;
      void vid.play().catch(() => {
        // Autoplay with muted video is normally allowed
      });
    }
  }, [isSharing, pipContainer, frozenFrame]);

  // Keep live rate synced on active audio
  useEffect(() => {
    naturalVoice.setRate(settings.speechRate);
  }, [settings.speechRate]);

  const stopAudioAndRequests = useCallback(() => {
    if (explainAbortRef.current) {
      explainAbortRef.current.abort();
      explainAbortRef.current = null;
    }
    naturalVoice.stop();
    setPlaybackState("idle");
    setActiveSentenceIdx(-1);
  }, []);

  const closePiPWindow = useCallback(() => {
    if (pipWindowRef.current && !pipWindowRef.current.closed) {
      pipWindowRef.current.close();
    }
    pipWindowRef.current = null;
    setPipContainer(null);
  }, []);

  const handleStopSharing = useCallback(
    (reasonNotice?: string) => {
      stopAudioAndRequests();
      closePiPWindow();
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
        streamRef.current = null;
      }
      if (videoRef.current) {
        videoRef.current.srcObject = null;
      }
      setIsSharing(false);
      setVideoDims(null);
      setFrozenFrame(null);
      setResult(null);
      setSplitWordsActive(false);
      setLowConfidenceMode(false);
      setDragBoxMode(false);
      setDragDraft(null);
      setExplaining(false);
      setLexiState("waiting");
      if (reasonNotice) {
        setScreenError(reasonNotice);
      }
    },
    [closePiPWindow, stopAudioAndRequests]
  );

  // Clean up streams/audio on unmount
  useEffect(() => {
    return () => {
      if (tapTrackerRef.current.timer !== null) {
        window.clearTimeout(tapTrackerRef.current.timer);
      }
      if (explainAbortRef.current) {
        explainAbortRef.current.abort();
      }
      naturalVoice.stop();
      if (pipWindowRef.current && !pipWindowRef.current.closed) {
        pipWindowRef.current.close();
      }
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((tr) => tr.stop());
      }
    };
  }, []);

  const handleStartSharing = async () => {
    if (!displayMediaSupported) return;
    setScreenError(null);
    setPipUnsupportedNotice(false);

    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: {
          frameRate: { ideal: 15, max: 30 },
        },
        audio: false,
      });

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        videoTrack.addEventListener("ended", () => {
          handleStopSharing(t.screen.errors.sharingStopped);
        });
      }

      streamRef.current = stream;
      setIsSharing(true);
      setFrozenFrame(null);
      setResult(null);
      setLexiState("waiting");
    } catch (err) {
      const name = err instanceof DOMException ? err.name : "";
      if (name === "NotAllowedError" || name === "AbortError") {
        setScreenError(t.screen.errors.permissionDenied);
      } else {
        setScreenError(t.screen.errors.permissionDenied);
      }
    }
  };

  const handleOpenFloatPiP = async () => {
    const pip = getDocumentPiP();
    if (!pip) {
      setPipUnsupportedNotice(true);
      return;
    }

    if (pipContainer) {
      closePiPWindow();
      return;
    }

    try {
      const pipWin = await pip.requestWindow({
        width: 540,
        height: 680,
      });
      pipWindowRef.current = pipWin;
      copyStylesToPiPWindow(pipWin.document);
      pipWin.document.title = `${t.appName} — ${t.screen.pageTitle}`;
      pipWin.document.body.className = "lexi-page-bg m-0 p-3 text-[#2E3440]";

      const mount = pipWin.document.createElement("div");
      mount.id = "lexi-pip-root";
      pipWin.document.body.appendChild(mount);

      pipWin.addEventListener("pagehide", () => {
        pipWindowRef.current = null;
        setPipContainer(null);
      });

      setPipUnsupportedNotice(false);
      setPipContainer(mount);
    } catch {
      setPipUnsupportedNotice(true);
    }
  };

  // Capture current video frame (or reuse frozen frame) and create zoomed crop
  const captureFrameAndCrop = useCallback(
    (
      tapX: number,
      tapY: number,
      selectionBox?: NormalizedBox | null,
      preferFrozen = false
    ): Promise<{
      frameDataUrl: string;
      cropDataUrl: string;
      width: number;
      height: number;
    } | null> => {
      return new Promise((resolve) => {
        const buildFromDrawable = (
          drawable: CanvasImageSource,
          srcW: number,
          srcH: number
        ) => {
          if (srcW < 10 || srcH < 10) {
            resolve(null);
            return;
          }

          const maxFrameW = 1440;
          const scale = srcW > maxFrameW ? maxFrameW / srcW : 1;
          const outW = Math.max(1, Math.round(srcW * scale));
          const outH = Math.max(1, Math.round(srcH * scale));

          const fullCanvas = document.createElement("canvas");
          fullCanvas.width = outW;
          fullCanvas.height = outH;
          const fullCtx = fullCanvas.getContext("2d");
          if (!fullCtx) {
            resolve(null);
            return;
          }
          fullCtx.drawImage(drawable, 0, 0, outW, outH);
          const frameDataUrl = fullCanvas.toDataURL("image/jpeg", 0.86);

          // Compute crop rectangle in source pixel coordinates
          let sx: number;
          let sy: number;
          let sw: number;
          let sh: number;

          if (selectionBox) {
            const padX = Math.max(0.015, selectionBox.width * 0.08);
            const padY = Math.max(0.015, selectionBox.height * 0.12);
            const bx = Math.max(0, selectionBox.x - padX);
            const by = Math.max(0, selectionBox.y - padY);
            const bw = Math.min(1 - bx, selectionBox.width + padX * 2);
            const bh = Math.min(1 - by, selectionBox.height + padY * 2);
            sx = Math.round(bx * srcW);
            sy = Math.round(by * srcH);
            sw = Math.max(24, Math.round(bw * srcW));
            sh = Math.max(24, Math.round(bh * srcH));
          } else {
            const cropFracW = 0.34;
            const cropFracH = 0.24;
            sw = Math.max(120, Math.round(srcW * cropFracW));
            sh = Math.max(90, Math.round(srcH * cropFracH));
            sx = Math.min(Math.max(0, Math.round(tapX * srcW - sw / 2)), srcW - sw);
            sy = Math.min(Math.max(0, Math.round(tapY * srcH - sh / 2)), srcH - sh);
          }

          const cropScale = Math.min(2, 760 / Math.max(sw, 1));
          const cropCanvas = document.createElement("canvas");
          cropCanvas.width = Math.max(1, Math.round(sw * cropScale));
          cropCanvas.height = Math.max(1, Math.round(sh * cropScale));
          const cropCtx = cropCanvas.getContext("2d");
          if (!cropCtx) {
            resolve(null);
            return;
          }
          cropCtx.drawImage(
            drawable,
            sx,
            sy,
            sw,
            sh,
            0,
            0,
            cropCanvas.width,
            cropCanvas.height
          );
          const cropDataUrl = cropCanvas.toDataURL("image/jpeg", 0.9);

          resolve({
            frameDataUrl,
            cropDataUrl,
            width: outW,
            height: outH,
          });
        };

        if (preferFrozen && frozenFrame) {
          const img = new Image();
          img.onload = () => {
            buildFromDrawable(img, img.naturalWidth, img.naturalHeight);
          };
          img.onerror = () => resolve(null);
          img.src = frozenFrame.dataUrl;
          return;
        }

        const vid = videoRef.current;
        if (vid && vid.videoWidth > 0 && vid.videoHeight > 0) {
          buildFromDrawable(vid, vid.videoWidth, vid.videoHeight);
          return;
        }

        if (frozenFrame) {
          const img = new Image();
          img.onload = () => buildFromDrawable(img, img.naturalWidth, img.naturalHeight);
          img.onerror = () => resolve(null);
          img.src = frozenFrame.dataUrl;
          return;
        }

        resolve(null);
      });
    },
    [frozenFrame]
  );

  // Build sentence list & playback helper for the explanation card
  const exactSentences = useMemo(
    () => (result?.exactText ? splitSentences(result.exactText) : []),
    [result?.exactText]
  );
  const meaningSentences = useMemo(
    () => (result?.simpleMeaning ? splitSentences(result.simpleMeaning) : []),
    [result?.simpleMeaning]
  );

  const playExplanationAudio = useCallback(
    (explainRes: ScreenExplainResult, overrideRate?: number) => {
      const exactList = splitSentences(explainRes.exactText);
      const meanList = splitSentences(explainRes.simpleMeaning);
      const combined = [...exactList, ...meanList].join(" ");
      if (!combined.trim()) return;

      const textLang: Language =
        explainRes.detectedLanguage === "hi"
          ? "hi"
          : explainRes.detectedLanguage === "en"
            ? "en"
            : detectTextLanguage(combined);

      setLexiState("speaking");
      setActiveSentenceIdx(0);

      void naturalVoice.play({
        text: combined,
        lang: textLang,
        voiceFeel: settings.voiceFeel,
        rate: overrideRate ?? settings.speechRate,
        naturalVoiceEnabled: settings.naturalVoiceEnabled,
        voiceURI: settings.voiceURI,
        callbacks: {
          onSentenceStart: (idx) => {
            setActiveSentenceIdx(idx);
          },
          onStateChange: (st) => {
            setPlaybackState(st);
            if (st === "playing" || st === "loading") {
              setLexiState("speaking");
            } else if (st === "paused" || st === "idle") {
              setLexiState("waiting");
            }
          },
          onFallbackChange: (fallback) => {
            setUsingFallbackVoice(fallback);
          },
          onEnd: () => {
            setPlaybackState("idle");
            setActiveSentenceIdx(-1);
            setLexiState("waiting");
          },
        },
      });
    },
    [settings.voiceFeel, settings.speechRate, settings.naturalVoiceEnabled, settings.voiceURI]
  );

  const runExplainAt = useCallback(
    async (options: {
      tapX: number;
      tapY: number;
      selectionBox?: NormalizedBox | null;
      simplerMode?: boolean;
      preferFrozen?: boolean;
    }) => {
      stopAudioAndRequests();
      setScreenError(null);
      setLowConfidenceMode(false);
      setDragBoxMode(false);
      setDragDraft(null);
      setLastTapPoint({ x: options.tapX, y: options.tapY });
      setLastBox(options.selectionBox ?? null);
      setLexiState("looking");
      setExplaining(true);

      const captured = await captureFrameAndCrop(
        options.tapX,
        options.tapY,
        options.selectionBox,
        options.preferFrozen
      );

      if (!captured) {
        setExplaining(false);
        setLexiState("waiting");
        setScreenError(t.screen.errors.noTextFound);
        return;
      }

      setFrozenFrame({
        dataUrl: captured.frameDataUrl,
        width: captured.width,
        height: captured.height,
      });

      const controller = new AbortController();
      explainAbortRef.current = controller;
      setLexiState("thinking");

      const timeoutId = window.setTimeout(() => controller.abort("timeout"), 22000);

      try {
        const res = await fetch("/api/screen/explain", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            frameBase64: captured.frameDataUrl,
            cropBase64: captured.cropDataUrl,
            mimeType: "image/jpeg",
            tapX: options.tapX,
            tapY: options.tapY,
            selectionBox: options.selectionBox ?? undefined,
            language,
            simplerMode: Boolean(options.simplerMode),
          }),
          signal: controller.signal,
        });

        window.clearTimeout(timeoutId);
        if (controller.signal.aborted) return;

        const data = (await res.json()) as ScreenExplainResult & { error?: string };
        if (!res.ok) {
          throw new Error(data.error || t.screen.errors.slowInternet);
        }

        if (
          !data.exactText?.trim() ||
          typeof data.confidence !== "number" ||
          data.confidence < LOW_CONFIDENCE_THRESHOLD
        ) {
          setResult(null);
          setLowConfidenceMode(true);
          setDragBoxMode(true);
          setLexiState("waiting");
          void naturalVoice.play({
            text: t.screen.card.lowConfidencePrompt,
            lang: language,
            voiceFeel: settings.voiceFeel,
            rate: settings.speechRate,
            naturalVoiceEnabled: settings.naturalVoiceEnabled,
            voiceURI: settings.voiceURI,
          });
          return;
        }

        setResult(data);
        setLowConfidenceMode(false);
        setSplitWordsActive(false);

        // Pre-populate syllable cache from hardWords
        if (Array.isArray(data.hardWords) && data.hardWords.length > 0) {
          setSyllableLookup((prev) => {
            const next = { ...prev };
            for (const hw of data.hardWords) {
              if (hw.word && hw.syllables?.length) {
                next[hw.word] = hw.syllables;
                next[hw.word.toLowerCase()] = hw.syllables;
              }
            }
            return next;
          });
        }

        playExplanationAudio(data);
      } catch (err) {
        window.clearTimeout(timeoutId);
        if (controller.signal.aborted) {
          if (controller.signal.reason === "timeout") {
            setScreenError(t.screen.errors.slowInternet);
          }
          return;
        }
        setLexiState("waiting");
        setScreenError(err instanceof Error ? err.message : t.screen.errors.slowInternet);
      } finally {
        if (explainAbortRef.current === controller) {
          explainAbortRef.current = null;
        }
        setExplaining(false);
      }
    },
    [
      captureFrameAndCrop,
      language,
      playExplanationAudio,
      settings.naturalVoiceEnabled,
      settings.speechRate,
      settings.voiceFeel,
      settings.voiceURI,
      stopAudioAndRequests,
      t.screen.card.lowConfidencePrompt,
      t.screen.errors.noTextFound,
      t.screen.errors.slowInternet,
    ]
  );

  // Convert pointer event on the stage box to normalized 0..1 coordinates
  const pointerToNormalized = (e: ReactPointerEvent<HTMLDivElement>): { x: number; y: number } | null => {
    const box = stageBoxRef.current;
    if (!box) return null;
    const rect = box.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    const x = Math.min(1, Math.max(0, (e.clientX - rect.left) / rect.width));
    const y = Math.min(1, Math.max(0, (e.clientY - rect.top) / rect.height));
    return { x, y };
  };

  const spawnRipple = (x: number, y: number) => {
    const id = Date.now() + Math.random();
    setRipples((prev) => [...prev.slice(-4), { id, xPct: x * 100, yPct: y * 100 }]);
    window.setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 560);
  };

  const handleStagePointerDown = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!isSharing) return;
    if (e.button !== 0) return;
    const norm = pointerToNormalized(e);
    if (!norm) return;

    if (dragBoxMode) {
      e.currentTarget.setPointerCapture(e.pointerId);
      dragStartRef.current = norm;
      setDragDraft({ x: norm.x, y: norm.y, width: 0, height: 0 });
      return;
    }

    spawnRipple(norm.x, norm.y);
    setReticlePos(norm);

    const neededTaps = settings.screenTapCount;
    const tracker = tapTrackerRef.current;
    const now = Date.now();
    const dist = Math.hypot(
      (norm.x - tracker.lastX) * 500,
      (norm.y - tracker.lastY) * 500
    );

    if (tracker.timer !== null) {
      window.clearTimeout(tracker.timer);
      tracker.timer = null;
    }

    if (now - tracker.lastTime <= 420 && dist < 44) {
      tracker.count += 1;
    } else {
      tracker.count = 1;
    }
    tracker.lastTime = now;
    tracker.lastX = norm.x;
    tracker.lastY = norm.y;

    if (tracker.count >= neededTaps) {
      tracker.count = 0;
      void runExplainAt({
        tapX: norm.x,
        tapY: norm.y,
        preferFrozen: Boolean(frozenFrame),
      });
    } else {
      tracker.timer = window.setTimeout(() => {
        tracker.count = 0;
        tracker.timer = null;
      }, 440);
    }
  };

  const handleStagePointerMove = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragBoxMode || !dragStartRef.current) return;
    const norm = pointerToNormalized(e);
    if (!norm) return;
    const start = dragStartRef.current;
    setDragDraft({
      x: Math.min(start.x, norm.x),
      y: Math.min(start.y, norm.y),
      width: Math.abs(norm.x - start.x),
      height: Math.abs(norm.y - start.y),
    });
  };

  const handleStagePointerUp = (e: ReactPointerEvent<HTMLDivElement>) => {
    if (!dragBoxMode || !dragStartRef.current) return;
    if (e.currentTarget.hasPointerCapture(e.pointerId)) {
      e.currentTarget.releasePointerCapture(e.pointerId);
    }
    const finalBox = dragDraft;
    dragStartRef.current = null;

    if (finalBox && finalBox.width >= 0.02 && finalBox.height >= 0.02) {
      void runExplainAt({
        tapX: finalBox.x + finalBox.width / 2,
        tapY: finalBox.y + finalBox.height / 2,
        selectionBox: finalBox,
        preferFrozen: Boolean(frozenFrame),
      });
    } else {
      setDragDraft(null);
    }
  };

  const handleStageKeyDown = (e: ReactKeyboardEvent<HTMLDivElement>) => {
    if (!isSharing) return;
    const step = e.shiftKey ? 0.08 : 0.03;

    if (e.key === "ArrowLeft") {
      e.preventDefault();
      setKeyboardAimVisible(true);
      setReticlePos((p) => ({ ...p, x: Math.max(0.02, p.x - step) }));
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      setKeyboardAimVisible(true);
      setReticlePos((p) => ({ ...p, x: Math.min(0.98, p.x + step) }));
    } else if (e.key === "ArrowUp") {
      e.preventDefault();
      setKeyboardAimVisible(true);
      setReticlePos((p) => ({ ...p, y: Math.max(0.02, p.y - step) }));
    } else if (e.key === "ArrowDown") {
      e.preventDefault();
      setKeyboardAimVisible(true);
      setReticlePos((p) => ({ ...p, y: Math.min(0.98, p.y + step) }));
    } else if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      setKeyboardAimVisible(true);
      spawnRipple(reticlePos.x, reticlePos.y);
      void runExplainAt({
        tapX: reticlePos.x,
        tapY: reticlePos.y,
        preferFrozen: Boolean(frozenFrame),
      });
    } else if (e.key === "Escape") {
      e.preventDefault();
      handleReturnToLive();
    }
  };

  const handleReturnToLive = () => {
    stopAudioAndRequests();
    setFrozenFrame(null);
    setResult(null);
    setSplitWordsActive(false);
    setLowConfidenceMode(false);
    setDragBoxMode(false);
    setDragDraft(null);
    setLexiState("waiting");
  };

  const handleToggleSplitWords = async () => {
    if (splitWordsActive) {
      setSplitWordsActive(false);
      return;
    }
    setSplitWordsActive(true);
    if (!result?.exactText) return;

    const words = Array.from(
      new Set(
        result.exactText
          .split(/\s+/)
          .map((w) => w.replace(/^[.,!?;:"'()।]+|[.,!?;:"'()।]+$/g, "").trim())
          .filter((w) => w.length > 1 && !syllableLookup[w] && !syllableLookup[w.toLowerCase()])
      )
    );

    if (words.length === 0) return;
    setSplittingBusy(true);
    try {
      const lang =
        result.detectedLanguage === "hi"
          ? "hi"
          : detectTextLanguage(result.exactText);
      const res = await fetch("/api/syllables", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ words, language: lang }),
      });
      const data = (await res.json()) as { syllables?: SyllableMap };
      if (res.ok && data.syllables) {
        setSyllableLookup((prev) => ({ ...prev, ...data.syllables }));
      }
    } catch {
      // Keep word intact if syllable helper fails
    } finally {
      setSplittingBusy(false);
    }
  };

  const handleSlower = () => {
    const nextRate = Math.max(0.6, Number((settings.speechRate - 0.15).toFixed(2)));
    onUpdateSettings({ speechRate: nextRate });
    naturalVoice.setRate(nextRate);
    if (playbackState === "idle" && result) {
      playExplanationAudio(result, nextRate);
    }
  };

  const handleSpeakShortWord = (wordText: string) => {
    setLexiState("speaking");
    void naturalVoice.play({
      text: wordText,
      lang: detectTextLanguage(wordText),
      voiceFeel: settings.voiceFeel,
      rate: Math.max(0.65, settings.speechRate - 0.08),
      naturalVoiceEnabled: settings.naturalVoiceEnabled,
      voiceURI: settings.voiceURI,
      isShortWord: true,
      callbacks: {
        onEnd: () => setLexiState("waiting"),
      },
    });
  };

  const renderSentenceText = (sentence: string) => {
    if (!splitWordsActive) return sentence;
    return sentence.split(/(\s+)/).map((chunk, idx) => {
      if (/^\s+$/.test(chunk)) return <span key={idx}>{chunk}</span>;
      const clean = chunk.replace(/^[.,!?;:"'()।]+|[.,!?;:"'()।]+$/g, "");
      const parts = syllableLookup[clean] ?? syllableLookup[clean.toLowerCase()];
      if (!parts || parts.length <= 1) return <span key={idx}>{chunk}</span>;
      return (
        <span key={idx} className="inline-block rounded-lg bg-[#FAF3E3] px-1.5 py-0.5">
          {parts.join(" · ")}
        </span>
      );
    });
  };

  // Shared Mirror + Explanation Workspace (rendered inline OR inside Document PiP portal)
  const renderMirrorWorkspace = (inPiP: boolean) => (
    <div className={`space-y-4 ${inPiP ? "text-left" : ""}`}>
      {/* Live Sharing Status Bar */}
      <div className="lexi-surface lexi-card-shadow flex flex-wrap items-center justify-between gap-3 rounded-3xl border-2 px-4 py-3">
        <div className="flex flex-wrap items-center gap-3">
          <div className="inline-flex min-h-[44px] items-center gap-2 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-4 py-1.5 text-[16px] font-semibold text-[#2E3440]">
            <Monitor className="h-5 w-5 shrink-0" strokeWidth={2.2} aria-hidden="true" />
            <span className="whitespace-nowrap">{t.screen.sharingBadge}</span>
          </div>

          {frozenFrame && (
            <button
              type="button"
              onClick={handleReturnToLive}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#DCECE0]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.screen.resumeLiveBtn}</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {!inPiP && pipSupported && (
            <button
              type="button"
              onClick={() => void handleOpenFloatPiP()}
              className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 px-4 py-2 text-[16px] font-semibold text-[#2E3440] transition-colors duration-200 ${
                pipContainer
                  ? "border-[#EBB89D] bg-[#F8D5C2]"
                  : "border-[var(--app-border)] bg-[var(--app-bg)] hover:bg-[#DCECE0]"
              }`}
            >
              <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{pipContainer ? t.screen.floatCloseBtn : t.screen.floatBtn}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => handleStopSharing()}
            className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-5 py-2 text-[17px] font-semibold text-[#2E3440] transition-colors duration-200 hover:bg-[#EBB89D]"
          >
            <Square className="h-4 w-4 shrink-0" strokeWidth={2.4} aria-hidden="true" />
            <span>{t.screen.stopBtn}</span>
          </button>
        </div>
      </div>

      {/* Tap count & Lexi live state */}
      <div className="flex flex-wrap items-center justify-between gap-3 px-1">
        <div className="flex items-center gap-3">
          <Mascot
            size={inPiP ? 64 : 84}
            wave={lexiState === "waiting"}
            state={lexiState}
            magnifyingGlass
            label={t.screen.lexiStates[lexiState]}
          />
          <div className="text-left">
            <p className="m-0 text-[18px] font-semibold text-[#2E3440]">
              {t.screen.lexiStates[lexiState]}
            </p>
            <p className="m-0 text-[15px] text-[#4C566A]">
              {dragBoxMode ? t.screen.dragBoxHint : t.screen.mirrorNote}
            </p>
          </div>
        </div>

        {/* 1, 2, or 3 tap trigger setting */}
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-[15px] font-medium text-[#4C566A]">
            {t.screen.tapSettingLabel}:
          </span>
          <div
            role="group"
            aria-label={t.screen.tapSettingLabel}
            className="inline-flex rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] p-1"
          >
            {([1, 2, 3] as TapTriggerCount[]).map((cnt) => {
              const active = settings.screenTapCount === cnt;
              const key = String(cnt) as "1" | "2" | "3";
              return (
                <button
                  key={cnt}
                  type="button"
                  aria-pressed={active}
                  onClick={() => onUpdateSettings({ screenTapCount: cnt })}
                  className={`min-h-[40px] whitespace-nowrap rounded-xl px-3 py-1 text-[15px] font-semibold transition-colors duration-200 ${
                    active
                      ? "bg-[#BFDCC8] text-[#2E3440]"
                      : "text-[#4C566A] hover:text-[#2E3440]"
                  }`}
                >
                  {t.screen.tapOptions[key]}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Drag box mode helper bar */}
      {dragBoxMode && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-4 py-3">
          <div className="flex items-center gap-2.5 text-[#2E3440]">
            <Crop className="h-5 w-5 shrink-0" aria-hidden="true" />
            <span className="text-[16px] font-semibold">
              {lowConfidenceMode ? t.screen.card.lowConfidencePrompt : t.screen.dragBoxHint}
            </span>
          </div>
          <button
            type="button"
            onClick={() => {
              setDragBoxMode(false);
              setDragDraft(null);
            }}
            className="inline-flex min-h-[44px] items-center rounded-xl bg-[#FAF3E3] px-4 py-1.5 text-[15px] font-medium text-[#2E3440] hover:bg-[#DCECE0]"
          >
            {t.screen.cancelDragBtn}
          </button>
        </div>
      )}

      {/* Mirror Canvas / Video Container */}
      <div className="lexi-surface lexi-card-shadow rounded-3xl border-2 p-3 sm:p-4">
        <div className="flex justify-center overflow-hidden rounded-2xl bg-[#2E3440]/5">
          <div
            ref={stageBoxRef}
            tabIndex={0}
            role="application"
            aria-label={t.screen.mirrorNote}
            onPointerDown={handleStagePointerDown}
            onPointerMove={handleStagePointerMove}
            onPointerUp={handleStagePointerUp}
            onKeyDown={handleStageKeyDown}
            style={
              frozenFrame
                ? { aspectRatio: `${frozenFrame.width} / ${frozenFrame.height}` }
                : videoDims
                  ? { aspectRatio: `${videoDims.w} / ${videoDims.h}` }
                  : undefined
            }
            className={`relative select-none overflow-hidden rounded-2xl focus-visible:outline focus-visible:outline-3 focus-visible:outline-[#2E3440] ${
              dragBoxMode ? "cursor-crosshair" : "cursor-pointer"
            } ${
              frozenFrame || videoDims
                ? inPiP
                  ? "max-h-[44vh] max-w-full"
                  : "max-h-[62vh] max-w-full"
                : "w-full"
            }`}
          >
            {/* Live video (hidden underneath when inspecting a frozen frame) */}
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              onLoadedMetadata={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > 0) {
                  setVideoDims({ w: v.videoWidth, h: v.videoHeight });
                }
              }}
              onResize={(e) => {
                const v = e.currentTarget;
                if (v.videoWidth > 0 && v.videoHeight > 0) {
                  setVideoDims({ w: v.videoWidth, h: v.videoHeight });
                }
              }}
              className={`block h-full w-full rounded-2xl object-fill ${
                frozenFrame ? "hidden" : ""
              }`}
            />

            {/* Frozen frame overlay */}
            {frozenFrame && (
              <img
                src={frozenFrame.dataUrl}
                alt="Frozen mirror frame"
                draggable={false}
                className="block h-full w-full rounded-2xl object-fill"
              />
            )}

            {/* Soft glowing outline around detected text */}
            {result?.boundingBox && !dragBoxMode && (
              <div
                aria-hidden="true"
                className="lexi-target-glow pointer-events-none absolute rounded-xl border-2 border-[#2E3440]/70 bg-[#BFDCC8]/15 transition-all duration-200"
                style={{
                  left: `${result.boundingBox.x * 100}%`,
                  top: `${result.boundingBox.y * 100}%`,
                  width: `${result.boundingBox.width * 100}%`,
                  height: `${result.boundingBox.height * 100}%`,
                }}
              />
            )}

            {/* Active drag box preview */}
            {dragDraft && (
              <div
                aria-hidden="true"
                className="pointer-events-none absolute rounded-xl border-3 border-dashed border-[#2E3440] bg-[#F8D5C2]/30"
                style={{
                  left: `${dragDraft.x * 100}%`,
                  top: `${dragDraft.y * 100}%`,
                  width: `${dragDraft.width * 100}%`,
                  height: `${dragDraft.height * 100}%`,
                }}
              />
            )}

            {/* Tap ripples */}
            {ripples.map((r) => (
              <span
                key={r.id}
                aria-hidden="true"
                className="animate-tap-ripple pointer-events-none absolute h-12 w-12 rounded-full border-3 border-[#2E3440]/60 bg-[#BFDCC8]/45"
                style={{ left: `${r.xPct}%`, top: `${r.yPct}%` }}
              />
            ))}

            {/* Keyboard aim reticle */}
            {keyboardAimVisible && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute h-8 w-8 -translate-x-1/2 -translate-y-1/2 rounded-full border-3 border-[#2E3440] bg-[#F8D5C2]/60"
                style={{ left: `${reticlePos.x * 100}%`, top: `${reticlePos.y * 100}%` }}
              />
            )}

            {/* Looking / Thinking gentle overlay */}
            {explaining && (
              <div className="pointer-events-none absolute inset-0 flex items-center justify-center bg-[#FAF3E3]/45 backdrop-blur-[1px]">
                <div className="lexi-card-shadow inline-flex items-center gap-3 rounded-2xl border-2 border-[#9FC4AA] bg-[#FAF3E3] px-5 py-3 text-[17px] font-semibold text-[#2E3440]">
                  <Loader2 className="h-5 w-5 animate-spin" aria-hidden="true" />
                  <span>{t.screen.lexiStates[lexiState]}</span>
                </div>
              </div>
            )}
          </div>
        </div>

        <p className="m-0 mt-2.5 text-[14px] text-[#4C566A]">{t.screen.keyboardHint}</p>
      </div>

      {/* Explanation Card */}
      {result && (
        <article
          aria-live="polite"
          className="lexi-card-shadow animate-page-enter rounded-3xl border-2 border-[#9FC4AA] bg-[#FAF3E3] p-5 text-left sm:p-6"
        >
          <div className="mb-4 flex flex-wrap items-start justify-between gap-3">
            <div className="space-y-1.5">
              {/* Exact tapped text with sentence-by-sentence highlighting */}
              <p className="lexi-body-text m-0 text-[21px] font-semibold text-[#2E3440]">
                {exactSentences.map((sent, idx) => {
                  const active = activeSentenceIdx === idx;
                  return (
                    <span
                      key={idx}
                      className={`mr-1.5 inline rounded-xl px-1 py-0.5 transition-colors duration-200 ${
                        active ? "bg-[#BFDCC8]" : ""
                      }`}
                    >
                      {renderSentenceText(sent)}
                    </span>
                  );
                })}
              </p>
            </div>

            <button
              type="button"
              onClick={handleReturnToLive}
              aria-label={t.screen.card.close}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-1.5 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-[16px] font-medium text-[#2E3440] hover:bg-[#DCECE0]"
            >
              <X className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.screen.card.close}</span>
            </button>
          </div>

          {/* Simple spoken meaning */}
          {result.simpleMeaning && (
            <div className="mb-4 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2]/65 p-4">
              <p className="m-0 mb-1 text-[15px] font-semibold text-[#4C566A]">
                {t.screen.card.whatItMeans}
              </p>
              <p className="lexi-body-text m-0 text-[#2E3440]">
                {meaningSentences.map((sent, idx) => {
                  const globalIdx = exactSentences.length + idx;
                  const active = activeSentenceIdx === globalIdx;
                  return (
                    <span
                      key={idx}
                      className={`mr-1.5 inline rounded-xl px-1 py-0.5 transition-colors duration-200 ${
                        active ? "bg-[#FAF3E3]" : ""
                      }`}
                    >
                      {sent}
                    </span>
                  );
                })}
              </p>
            </div>
          )}

          {/* Action Buttons: Hear it / Pause / Replay, Explain simpler, Split words, Slower, Not this one */}
          <div className="mb-4 flex flex-wrap items-center gap-2.5">
            {playbackState === "playing" || playbackState === "loading" ? (
              <button
                type="button"
                onClick={() => naturalVoice.pause()}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-5 py-2 text-[17px] font-semibold text-[#2E3440] transition-colors duration-200 hover:bg-[#EBB89D]"
              >
                {playbackState === "loading" ? (
                  <Loader2 className="h-5 w-5 shrink-0 animate-spin" aria-hidden="true" />
                ) : (
                  <Pause className="h-5 w-5 shrink-0" aria-hidden="true" />
                )}
                <span>{t.screen.card.pause}</span>
              </button>
            ) : playbackState === "paused" ? (
              <button
                type="button"
                onClick={() => naturalVoice.resume()}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-5 py-2 text-[17px] font-semibold text-[#2E3440] transition-colors duration-200 hover:bg-[#9FC4AA]"
              >
                <Play className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.screen.card.resume}</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => playExplanationAudio(result)}
                className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-5 py-2 text-[17px] font-semibold text-[#2E3440] transition-colors duration-200 hover:bg-[#9FC4AA]"
              >
                <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
                <span>{t.screen.card.hearIt}</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => playExplanationAudio(result)}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#DCECE0]"
            >
              <RotateCcw className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.screen.card.replay}</span>
            </button>

            <button
              type="button"
              onClick={() =>
                void runExplainAt({
                  tapX: lastTapPoint.x,
                  tapY: lastTapPoint.y,
                  selectionBox: lastBox ?? result.boundingBox,
                  simplerMode: true,
                  preferFrozen: true,
                })
              }
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#DCECE0]"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.screen.card.explainSimpler}</span>
            </button>

            <button
              type="button"
              aria-pressed={splitWordsActive}
              onClick={() => void handleToggleSplitWords()}
              className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 ${
                splitWordsActive
                  ? "border-[#9FC4AA] bg-[#BFDCC8]"
                  : "border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[#DCECE0]"
              }`}
            >
              {splittingBusy ? (
                <Loader2 className="h-4 w-4 shrink-0 animate-spin" aria-hidden="true" />
              ) : (
                <Scissors className="h-4 w-4 shrink-0" aria-hidden="true" />
              )}
              <span>{t.screen.card.splitWords}</span>
            </button>

            <button
              type="button"
              onClick={handleSlower}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#DCECE0]"
            >
              <Gauge className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {t.screen.card.slower} ({settings.speechRate.toFixed(1)}x)
              </span>
            </button>

            <button
              type="button"
              onClick={() => {
                naturalVoice.stop();
                setPlaybackState("idle");
                setDragBoxMode(true);
                setDragDraft(null);
              }}
              className="inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-4 py-2 text-[16px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#EBB89D]"
            >
              <Crop className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{t.screen.card.notThisOne}</span>
            </button>
          </div>

          {usingFallbackVoice && (
            <p className="m-0 mb-3 text-[14px] text-[#4C566A]">
              {t.voices.browserFallbackNote}
            </p>
          )}

          {/* Hard words breakdown */}
          {result.hardWords && result.hardWords.length > 0 && (
            <div className="space-y-2 border-t-2 border-[var(--app-border)] pt-4">
              <p className="m-0 text-[16px] font-semibold text-[#4C566A]">
                {t.screen.card.hardWordsTitle}
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                {result.hardWords.map((hw, idx) => (
                  <button
                    key={`${hw.word}-${idx}`}
                    type="button"
                    onClick={() => handleSpeakShortWord(hw.word)}
                    className="flex min-h-[54px] items-start justify-between gap-3 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-surface)] p-3 text-left transition-colors duration-200 hover:bg-[#DCECE0]"
                  >
                    <div>
                      <p className="m-0 text-[17px] font-semibold text-[#2E3440]">
                        {splitWordsActive && hw.syllables?.length > 1
                          ? hw.syllables.join(" · ")
                          : hw.word}
                      </p>
                      {hw.meaning && (
                        <p className="m-0 mt-0.5 text-[15px] text-[#4C566A]">
                          {hw.meaning}
                        </p>
                      )}
                    </div>
                    <Volume2 className="mt-1 h-5 w-5 shrink-0 text-[#2E3440]" aria-hidden="true" />
                  </button>
                ))}
              </div>
            </div>
          )}
        </article>
      )}
    </div>
  );

  return (
    <main className="animate-page-enter mx-auto w-full max-w-5xl flex-1 space-y-6 px-4 py-8 sm:px-6 lg:px-8">
      {/* Page Title & Voice Settings toggle */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="text-left">
          <div className="flex items-center gap-3">
            <h1 className="m-0 text-[30px] font-semibold leading-[1.3] text-[#2E3440]">
              {t.screen.pageTitle}
            </h1>
            <SpeakButton
              text={`${t.screen.pageTitle}. ${t.screen.pageSubtitle}`}
              lang={language}
              rate={settings.speechRate}
              voiceURI={settings.voiceURI}
            />
          </div>
          <p className="lexi-body-text m-0 mt-1 max-w-[60ch] text-[#4C566A]">
            {t.screen.pageSubtitle}
          </p>
        </div>

        <button
          type="button"
          aria-expanded={showVoiceDrawer}
          onClick={() => setShowVoiceDrawer((p) => !p)}
          className={`inline-flex min-h-[48px] shrink-0 items-center gap-2 whitespace-nowrap rounded-2xl border-2 px-4 py-2 text-[16px] font-semibold text-[#2E3440] transition-colors duration-200 ${
            showVoiceDrawer
              ? "border-[#9FC4AA] bg-[#BFDCC8]"
              : "border-[var(--app-border)] bg-[var(--app-surface)] hover:bg-[#DCECE0]"
          }`}
        >
          <Volume2 className="h-5 w-5 shrink-0" aria-hidden="true" />
          <span>
            {t.voices.title}: {t.voices.feels[settings.voiceFeel]}
          </span>
        </button>
      </div>

      {/* Expandable Voice Feel Picker (Calm / Cheerful / Storyteller + previews) */}
      {showVoiceDrawer && (
        <section className="lexi-surface lexi-card-shadow rounded-3xl border-2 p-5">
          <VoicePicker
            language={language}
            voiceFeel={settings.voiceFeel}
            naturalVoiceEnabled={settings.naturalVoiceEnabled}
            speechRate={settings.speechRate}
            voiceURI={settings.voiceURI}
            onSelectVoiceFeel={(voiceFeel) => onUpdateSettings({ voiceFeel })}
            onToggleNaturalVoice={() =>
              onUpdateSettings({ naturalVoiceEnabled: !settings.naturalVoiceEnabled })
            }
            t={t}
          />
        </section>
      )}

      {/* Friendly Errors */}
      {screenError && (
        <ErrorBanner
          message={screenError}
          retryLabel={t.reader.retry}
          language={language}
          onDismiss={() => setScreenError(null)}
        />
      )}

      {pipUnsupportedNotice && (
        <ErrorBanner
          message={t.screen.floatUnsupported}
          retryLabel={t.reader.retry}
          language={language}
          onDismiss={() => setPipUnsupportedNotice(false)}
        />
      )}

      {/* Unsupported Device Fallback -> Offer Photo Upload */}
      {!displayMediaSupported ? (
        <section className="lexi-surface lexi-card-shadow rounded-3xl border-2 p-7 text-left sm:p-10">
          <div className="mb-4 flex items-center gap-4">
            <Mascot size={96} wave={false} magnifyingGlass label="Lexi" />
            <div>
              <h2 className="m-0 text-[24px] font-semibold text-[#2E3440]">
                {t.screen.errors.unsupportedTitle}
              </h2>
              <p className="lexi-body-text m-0 mt-2 max-w-[58ch] text-[#4C566A]">
                {t.screen.errors.unsupportedBody}
              </p>
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => onNavigate("reader")}
              className="inline-flex min-h-[54px] items-center gap-2.5 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-7 py-3 text-[19px] font-semibold text-[#2E3440] transition-colors duration-200 hover:bg-[#9FC4AA]"
            >
              <Camera className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t.screen.errors.goPhotoBtn}</span>
            </button>
            <SpeakButton
              text={`${t.screen.errors.unsupportedTitle}. ${t.screen.errors.unsupportedBody}`}
              lang={language}
            />
          </div>
        </section>
      ) : !isSharing ? (
        /* Pre-Sharing 3-Step Intro + Privacy Notice + Start Button */
        <section className="lexi-surface lexi-card-shadow rounded-3xl border-2 p-6 text-left sm:p-9">
          <div className="flex flex-col gap-6 md:flex-row md:items-center md:justify-between">
            <div className="flex items-center gap-5">
              <Mascot size={124} wave magnifyingGlass label="Lexi with magnifying glass" />
              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-2">
                  {t.screen.introSteps.map((stepText, index) => (
                    <div key={stepText} className="flex items-center gap-2">
                      <span className="inline-flex items-center gap-2 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-4 py-2 text-[17px] font-semibold text-[#2E3440]">
                        <span className="inline-flex h-7 w-7 items-center justify-center rounded-full bg-[#BFDCC8] text-[15px] font-bold">
                          {index + 1}
                        </span>
                        <span>{stepText}</span>
                      </span>
                      {index < 2 && (
                        <span aria-hidden="true" className="text-[18px] font-bold text-[#4C566A]">
                          &gt;
                        </span>
                      )}
                    </div>
                  ))}
                  <SpeakButton
                    text={t.screen.introSteps.join(". ")}
                    lang={language}
                    rate={settings.speechRate}
                    voiceURI={settings.voiceURI}
                  />
                </div>

                {/* Privacy & Safety warning */}
                <div className="rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2]/65 px-4 py-3 text-[#2E3440]">
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-2.5">
                      <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0" aria-hidden="true" />
                      <div className="space-y-0.5">
                        <p className="m-0 text-[16px] font-semibold">{t.screen.privacyWarning}</p>
                        <p className="m-0 text-[15px] text-[#4C566A]">{t.screen.privacyZeroSend}</p>
                      </div>
                    </div>
                    <SpeakButton
                      text={`${t.screen.privacyWarning} ${t.screen.privacyZeroSend}`}
                      lang={language}
                      compact
                    />
                  </div>
                </div>
              </div>
            </div>
          </div>

          <div className="mt-7 flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => void handleStartSharing()}
              className="inline-flex min-h-[58px] items-center gap-3 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-8 py-3.5 text-[20px] font-semibold text-[#2E3440] transition-colors duration-200 hover:bg-[#9FC4AA]"
            >
              <Monitor className="h-6 w-6 shrink-0" strokeWidth={2.2} aria-hidden="true" />
              <span>{t.screen.shareBtn}</span>
            </button>
            <SpeakButton text={t.screen.shareBtn} lang={language} />

            <button
              type="button"
              onClick={() => onNavigate("reader")}
              className="inline-flex min-h-[58px] items-center gap-2.5 rounded-2xl border-2 border-[var(--app-border)] bg-[var(--app-bg)] px-6 py-3.5 text-[18px] font-medium text-[#2E3440] transition-colors duration-200 hover:bg-[#DCECE0]"
            >
              <HelpCircle className="h-5 w-5 shrink-0" aria-hidden="true" />
              <span>{t.screen.errors.goPhotoBtn}</span>
            </button>
          </div>
        </section>
      ) : pipContainer ? (
        /* Mirror is currently floating in Document Picture-in-Picture */
        <>
          <section className="lexi-surface lexi-card-shadow rounded-3xl border-2 p-6 text-left sm:p-8">
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-4">
                <Mascot size={88} state={lexiState} magnifyingGlass label="Lexi" />
                <div>
                  <p className="m-0 text-[20px] font-semibold text-[#2E3440]">
                    {t.screen.sharingBadge}
                  </p>
                  <p className="lexi-body-text m-0 mt-1 max-w-[55ch] text-[#4C566A]">
                    {t.screen.floatActiveNote}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={closePiPWindow}
                  className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[#9FC4AA] bg-[#BFDCC8] px-5 py-2.5 text-[17px] font-semibold text-[#2E3440] hover:bg-[#9FC4AA]"
                >
                  <span>{t.screen.floatCloseBtn}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStopSharing()}
                  className="inline-flex min-h-[50px] items-center gap-2 rounded-2xl border-2 border-[#EBB89D] bg-[#F8D5C2] px-5 py-2.5 text-[17px] font-semibold text-[#2E3440] hover:bg-[#EBB89D]"
                >
                  <Square className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{t.screen.stopBtn}</span>
                </button>
              </div>
            </div>
          </section>

          {createPortal(renderMirrorWorkspace(true), pipContainer)}
        </>
      ) : (
        /* Mirror rendered directly in-page */
        renderMirrorWorkspace(false)
      )}
    </main>
  );
}
