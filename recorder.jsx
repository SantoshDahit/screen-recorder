import { useState, useRef, useEffect, useCallback } from "react";

const STATES = { IDLE: "idle", RECORDING: "recording", PAUSED: "paused", PREVIEW: "preview" };
const MODES = { SCREEN_CAM: "screen_cam", SCREEN_ONLY: "screen_only", CAM_ONLY: "cam_only" };

const QUALITY = {
  "720p": { width: 1280, height: 720, label: "720p" },
  "1080p": { width: 1920, height: 1080, label: "1080p" },
  "4K": { width: 3840, height: 2160, label: "4K" },
};

// Hints stay to one word — they sit inside a narrow segmented control.
const ASPECTS = {
  landscape: { label: "16:9", hint: "Desktop" },
  portrait: { label: "9:16", hint: "Reels" },
  square: { label: "1:1", hint: "Feed" },
};

// Output canvas size for a quality + aspect combo.
// Portrait/square keep the quality's short side (1080p -> 1080x1920 / 1080x1080).
const getCanvasSize = (quality, aspect) => {
  const q = QUALITY[quality];
  if (aspect === "portrait") return { width: q.height, height: q.width };
  if (aspect === "square") return { width: q.height, height: q.height };
  return { width: q.width, height: q.height };
};

const formatTime = (s) => {
  const m = Math.floor(s / 60);
  const sec = s % 60;
  return `${String(m).padStart(2, "0")}:${String(sec).padStart(2, "0")}`;
};

const getMimeType = () => {
  if (MediaRecorder.isTypeSupported("video/mp4;codecs=avc1")) return { mime: "video/mp4;codecs=avc1", ext: "mp4", label: "MP4" };
  if (MediaRecorder.isTypeSupported("video/mp4")) return { mime: "video/mp4", ext: "mp4", label: "MP4" };
  if (MediaRecorder.isTypeSupported("video/webm;codecs=vp9")) return { mime: "video/webm;codecs=vp9", ext: "webm", label: "WebM" };
  return { mime: "video/webm", ext: "webm", label: "WebM" };
};

export default function ScreenRecorder() {
  const [state, setState] = useState(STATES.IDLE);
  const [elapsed, setElapsed] = useState(0);
  const [mode, setMode] = useState(MODES.SCREEN_CAM);
  const [quality, setQuality] = useState("1080p");
  const [aspect, setAspect] = useState("landscape");
  const [micEnabled, setMicEnabled] = useState(true);
  const [camPosition, setCamPosition] = useState("bottom-right");
  const [recordedUrl, setRecordedUrl] = useState(null);
  const [recordedBlob, setRecordedBlob] = useState(null);
  const [countdown, setCountdown] = useState(null);
  const [screenStream, setScreenStream] = useState(null);
  const [camStream, setCamStream] = useState(null);
  const [audioWarning, setAudioWarning] = useState(false);

  const [videoDevices, setVideoDevices] = useState([]);
  const [audioDevices, setAudioDevices] = useState([]);
  const [selectedCamId, setSelectedCamId] = useState("");
  const [selectedMicId, setSelectedMicId] = useState("");

  const [cropEnabled, setCropEnabled] = useState(false);
  const [selectingCrop, setSelectingCrop] = useState(false);
  const [cropSelection, setCropSelection] = useState(null);

  const [camBubblePos, setCamBubblePos] = useState({ x: null, y: null });
  const draggingRef = useRef(false);
  const dragOffsetRef = useRef({ x: 0, y: 0 });

  const mediaRecorderRef = useRef(null);
  const chunksRef = useRef([]);
  const timerRef = useRef(null);
  const screenVideoRef = useRef(null);
  const camVideoRef = useRef(null);
  const camBubbleRef = useRef(null);
  const previewRef = useRef(null);
  const canvasRef = useRef(null);
  const drawIntervalRef = useRef(null);
  const audioCtxRef = useRef(null);
  const micStreamRef = useRef(null);
  const formatRef = useRef(getMimeType());
  const cropResolveRef = useRef(null);
  const cropStartRef = useRef(null);
  const cropRectRef = useRef(null);
  const cropOverlayRef = useRef(null);

  const camEnabled = mode === MODES.SCREEN_CAM || mode === MODES.CAM_ONLY;
  const screenEnabled = mode === MODES.SCREEN_CAM || mode === MODES.SCREEN_ONLY;

  // Enumerate available cameras and microphones (including USB / external)
  const refreshDevices = useCallback(async () => {
    try {
      // Request both audio+video permission so all device labels are populated
      const tempStream = await navigator.mediaDevices
        .getUserMedia({ video: true, audio: true })
        .catch(() => navigator.mediaDevices.getUserMedia({ video: true }).catch(() => null));
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === "videoinput");
      const mics = devices.filter((d) => d.kind === "audioinput");
      setVideoDevices(cams);
      setAudioDevices(mics);
      if (cams.length > 0 && !selectedCamId) {
        setSelectedCamId(cams[0].deviceId);
      }
      if (mics.length > 0 && !selectedMicId) {
        setSelectedMicId(mics[0].deviceId);
      }
      // Release the temp stream
      if (tempStream) tempStream.getTracks().forEach((t) => t.stop());
    } catch (e) {
      console.warn("Could not enumerate devices:", e);
    }
  }, [selectedCamId, selectedMicId]);

  // Scan devices on mount and when a device is plugged/unplugged
  useEffect(() => {
    refreshDevices();
    navigator.mediaDevices.addEventListener("devicechange", refreshDevices);
    return () => navigator.mediaDevices.removeEventListener("devicechange", refreshDevices);
  }, [refreshDevices]);

  const waitForVideoReady = (videoEl, timeoutMs = 5000) => {
    return new Promise((resolve, reject) => {
      if (videoEl.readyState >= 2) { resolve(); return; }
      const onCanPlay = () => {
        clearTimeout(timer);
        videoEl.removeEventListener("canplay", onCanPlay);
        resolve();
      };
      const timer = setTimeout(() => {
        videoEl.removeEventListener("canplay", onCanPlay);
        reject(new Error("Video element did not become ready"));
      }, timeoutMs);
      videoEl.addEventListener("canplay", onCanPlay);
    });
  };

  // --- Crop overlay helpers ---
  const getVideoDisplayRect = useCallback(() => {
    const vid = screenVideoRef.current;
    if (!vid) return null;
    const cw = window.innerWidth;
    const ch = window.innerHeight;
    const vw = vid.videoWidth || 1920;
    const vh = vid.videoHeight || 1080;
    const scale = Math.min(cw / vw, ch / vh);
    const dw = vw * scale;
    const dh = vh * scale;
    return { x: (cw - dw) / 2, y: (ch - dh) / 2, w: dw, h: dh, vw, vh };
  }, []);

  const clientToNormalized = useCallback((clientX, clientY) => {
    const r = getVideoDisplayRect();
    if (!r) return { nx: 0, ny: 0 };
    const nx = Math.max(0, Math.min(1, (clientX - r.x) / r.w));
    const ny = Math.max(0, Math.min(1, (clientY - r.y) / r.h));
    return { nx, ny };
  }, [getVideoDisplayRect]);

  const onCropMouseDown = useCallback((e) => {
    e.preventDefault();
    const { nx, ny } = clientToNormalized(e.clientX, e.clientY);
    cropStartRef.current = { nx, ny };
    setCropSelection(null);
  }, [clientToNormalized]);

  const onCropMouseMove = useCallback((e) => {
    if (!cropStartRef.current) return;
    const { nx, ny } = clientToNormalized(e.clientX, e.clientY);
    const s = cropStartRef.current;
    setCropSelection({
      x: Math.min(s.nx, nx),
      y: Math.min(s.ny, ny),
      w: Math.abs(nx - s.nx),
      h: Math.abs(ny - s.ny),
    });
  }, [clientToNormalized]);

  const onCropMouseUp = useCallback(() => {
    cropStartRef.current = null;
  }, []);

  const confirmCrop = useCallback(() => {
    if (cropSelection && cropSelection.w > 0.01 && cropSelection.h > 0.01) {
      cropRectRef.current = cropSelection;
      if (cropResolveRef.current) cropResolveRef.current(cropSelection);
    }
  }, [cropSelection]);

  const cancelCrop = useCallback(() => {
    cropRectRef.current = null;
    setCropSelection(null);
    if (cropResolveRef.current) cropResolveRef.current(null);
  }, []);

  const startCam = useCallback(async () => {
    try {
      const q = QUALITY[quality];
      const videoConstraints = mode === MODES.CAM_ONLY
        ? { width: q.width, height: q.height }
        : { width: 320, height: 240 };
      // Use the selected camera device if one is chosen
      if (selectedCamId) videoConstraints.deviceId = { exact: selectedCamId };
      const audioConstraints = micEnabled
        ? (selectedMicId ? { deviceId: { exact: selectedMicId } } : true)
        : false;
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraints,
        audio: audioConstraints,
      });
      setCamStream(stream);
      if (camVideoRef.current) {
        camVideoRef.current.srcObject = stream;
        await camVideoRef.current.play().catch(() => {});
        await waitForVideoReady(camVideoRef.current);
      }
      return stream;
    } catch (e) {
      console.warn("Webcam not available:", e);
      return null;
    }
  }, [micEnabled, mode, quality, selectedCamId, selectedMicId]);

  const stopCam = useCallback(() => {
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      setCamStream(null);
    }
  }, [camStream]);

  const startScreen = useCallback(async () => {
    try {
      const stream = await navigator.mediaDevices.getDisplayMedia({
        video: { cursor: "always" },
        audio: {
          echoCancellation: false,
          noiseSuppression: false,
          autoGainControl: false,
        },
        // Request system/tab audio on supported browsers
        systemAudio: "include",
        selfBrowserSurface: "include",
        surfaceSwitching: "include",
      });
      setScreenStream(stream);
      if (screenVideoRef.current) {
        screenVideoRef.current.srcObject = stream;
        await screenVideoRef.current.play().catch(() => {});
        await waitForVideoReady(screenVideoRef.current);
      }
      stream.getVideoTracks()[0].onended = () => {
        stopRecording();
      };
      return stream;
    } catch (e) {
      console.error("Screen capture failed:", e);
      return null;
    }
  }, []);

  const startTimer = () => {
    setElapsed(0);
    timerRef.current = setInterval(() => setElapsed((p) => p + 1), 1000);
  };

  const stopTimer = () => {
    clearInterval(timerRef.current);
    timerRef.current = null;
  };

  const startRecording = async () => {
    chunksRef.current = [];
    setRecordedUrl(null);
    setRecordedBlob(null);
    formatRef.current = getMimeType();

    let screen = null;
    let cam = null;
    let micStream = null;
    setAudioWarning(false);

    if (screenEnabled) {
      screen = await startScreen();
      if (!screen) return;
      // Warn user if no tab audio was captured
      if (screen.getAudioTracks().length === 0) {
        setAudioWarning(true);
      }
      // If custom area crop is enabled, let user select the region
      if (cropEnabled) {
        setSelectingCrop(true);
        setCropSelection(null);
        const rect = await new Promise((resolve) => {
          cropResolveRef.current = resolve;
        });
        setSelectingCrop(false);
        cropResolveRef.current = null;
        if (!rect) {
          // User cancelled crop selection — clean up
          screen.getTracks().forEach((t) => t.stop());
          setScreenStream(null);
          return;
        }
        cropRectRef.current = rect;
      } else {
        cropRectRef.current = null;
      }
    }
    if (camEnabled) {
      cam = await startCam();
      if (!cam && mode === MODES.CAM_ONLY) return;
    }
    // In Screen Only mode, still capture mic for narration
    if (mode === MODES.SCREEN_ONLY && micEnabled) {
      try {
        const micConstraints = selectedMicId ? { deviceId: { exact: selectedMicId } } : true;
        micStream = await navigator.mediaDevices.getUserMedia({ audio: micConstraints });
        micStreamRef.current = micStream;
      } catch (e) {
        console.warn("Mic not available:", e);
      }
    }

    // Countdown
    for (let i = 3; i >= 1; i--) {
      setCountdown(i);
      await new Promise((r) => setTimeout(r, 1000));
    }
    setCountdown(null);

    const size = getCanvasSize(quality, aspect);
    let recordStream;

    if (mode === MODES.CAM_ONLY && cam && aspect === "landscape") {
      // Camera only at native aspect — record directly, no canvas needed
      recordStream = cam;
    } else {
      // Canvas compositing: screen, screen+cam, or reframed camera
      const canvas = canvasRef.current;
      const ctx = canvas.getContext("2d");
      canvas.width = size.width;
      canvas.height = size.height;

      // Tiny offscreen canvas: cover-cropping the source into it and scaling
      // back up produces the blurred backdrop for portrait/square outputs
      // far cheaper than ctx.filter blur at full resolution.
      const bgCanvas = document.createElement("canvas");
      bgCanvas.width = 64;
      bgCanvas.height = Math.max(1, Math.round((64 * canvas.height) / canvas.width));
      const bgCtx = bgCanvas.getContext("2d");

      // Draw a source rect preserving its aspect: blurred cover fill behind,
      // the full source contained in front. Plain stretch when ratios match.
      const drawFitted = (vid, sx, sy, sw, sh) => {
        const cw = canvas.width, ch = canvas.height;
        const srcRatio = sw / sh, dstRatio = cw / ch;
        if (Math.abs(srcRatio - dstRatio) < 0.02) {
          ctx.drawImage(vid, sx, sy, sw, sh, 0, 0, cw, ch);
          return;
        }
        let cropW = sw, cropH = sh;
        if (srcRatio > dstRatio) cropW = sh * dstRatio;
        else cropH = sw / dstRatio;
        bgCtx.drawImage(
          vid,
          sx + (sw - cropW) / 2, sy + (sh - cropH) / 2, cropW, cropH,
          0, 0, bgCanvas.width, bgCanvas.height
        );
        ctx.drawImage(bgCanvas, 0, 0, cw, ch);
        ctx.fillStyle = "rgba(0,0,0,0.35)";
        ctx.fillRect(0, 0, cw, ch);
        let fw = cw, fh = ch;
        if (srcRatio > dstRatio) fh = cw / srcRatio;
        else fw = ch * srcRatio;
        ctx.drawImage(vid, sx, sy, sw, sh, (cw - fw) / 2, (ch - fh) / 2, fw, fh);
      };

      // Center-crop the source so it fills the output (used for camera-only
      // portrait/square — the natural "phone video" look).
      const drawCover = (vid, vw, vh) => {
        const cw = canvas.width, ch = canvas.height;
        const srcRatio = vw / vh, dstRatio = cw / ch;
        let cropW = vw, cropH = vh;
        if (srcRatio > dstRatio) cropW = vh * dstRatio;
        else cropH = vw / dstRatio;
        ctx.drawImage(vid, (vw - cropW) / 2, (vh - cropH) / 2, cropW, cropH, 0, 0, cw, ch);
      };

      const activeCrop = cropRectRef.current;
      const drawFrame = () => {
        if (screenEnabled && screenVideoRef.current && screenVideoRef.current.readyState >= 2) {
          const vid = screenVideoRef.current;
          if (activeCrop) {
            const sx = activeCrop.x * vid.videoWidth;
            const sy = activeCrop.y * vid.videoHeight;
            const sw = activeCrop.w * vid.videoWidth;
            const sh = activeCrop.h * vid.videoHeight;
            drawFitted(vid, sx, sy, sw, sh);
          } else {
            drawFitted(vid, 0, 0, vid.videoWidth || canvas.width, vid.videoHeight || canvas.height);
          }
        }

        if (!screenEnabled && camEnabled && cam && camVideoRef.current && camVideoRef.current.readyState >= 2) {
          const cvid = camVideoRef.current;
          drawCover(cvid, cvid.videoWidth || 1280, cvid.videoHeight || 720);
        }

        if (screenEnabled && camEnabled && cam && camVideoRef.current && camVideoRef.current.readyState >= 2) {
          const base = Math.max(canvas.width, canvas.height);
          const camW = Math.round(base * 0.15);
          const camH = Math.round(camW * 0.75);
          const pad = Math.round(base * 0.012);
          let cx, cy;

          switch (camPosition) {
            case "bottom-left": cx = pad; cy = canvas.height - camH - pad; break;
            case "top-left": cx = pad; cy = pad; break;
            case "top-right": cx = canvas.width - camW - pad; cy = pad; break;
            default: cx = canvas.width - camW - pad; cy = canvas.height - camH - pad;
          }

          const r = Math.round(camW * 0.06);
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx + r, cy);
          ctx.lineTo(cx + camW - r, cy);
          ctx.quadraticCurveTo(cx + camW, cy, cx + camW, cy + r);
          ctx.lineTo(cx + camW, cy + camH - r);
          ctx.quadraticCurveTo(cx + camW, cy + camH, cx + camW - r, cy + camH);
          ctx.lineTo(cx + r, cy + camH);
          ctx.quadraticCurveTo(cx, cy + camH, cx, cy + camH - r);
          ctx.lineTo(cx, cy + r);
          ctx.quadraticCurveTo(cx, cy, cx + r, cy);
          ctx.closePath();
          ctx.clip();
          ctx.drawImage(camVideoRef.current, cx, cy, camW, camH);
          ctx.restore();

          ctx.save();
          ctx.beginPath();
          ctx.moveTo(cx + r, cy);
          ctx.lineTo(cx + camW - r, cy);
          ctx.quadraticCurveTo(cx + camW, cy, cx + camW, cy + r);
          ctx.lineTo(cx + camW, cy + camH - r);
          ctx.quadraticCurveTo(cx + camW, cy + camH, cx + camW - r, cy + camH);
          ctx.lineTo(cx + r, cy + camH);
          ctx.quadraticCurveTo(cx, cy + camH, cx, cy + camH - r);
          ctx.lineTo(cx, cy + r);
          ctx.quadraticCurveTo(cx, cy, cx + r, cy);
          ctx.closePath();
          ctx.strokeStyle = "rgba(255,255,255,0.6)";
          ctx.lineWidth = 3;
          ctx.stroke();
          ctx.restore();
        }
      };

      drawIntervalRef.current = setInterval(drawFrame, 1000 / 30);
      recordStream = canvas.captureStream(30);

      // Mix all audio sources into a single track via AudioContext
      const hasScreenAudio = screen && screen.getAudioTracks().length > 0;
      const hasMicAudio = cam && micEnabled && cam.getAudioTracks().length > 0;
      const hasMicStream = micStream && micStream.getAudioTracks().length > 0;

      if (hasScreenAudio || hasMicAudio || hasMicStream) {
        const audioCtx = new AudioContext();
        audioCtxRef.current = audioCtx;
        const dest = audioCtx.createMediaStreamDestination();

        if (hasScreenAudio) {
          audioCtx.createMediaStreamSource(screen).connect(dest);
        }
        if (hasMicAudio) {
          audioCtx.createMediaStreamSource(cam).connect(dest);
        }
        if (hasMicStream) {
          audioCtx.createMediaStreamSource(micStream).connect(dest);
        }

        dest.stream.getAudioTracks().forEach((t) => recordStream.addTrack(t));
      }
    }

    const fmt = formatRef.current;
    const recorder = new MediaRecorder(recordStream, { mimeType: fmt.mime });
    recorder.ondataavailable = (e) => {
      if (e.data.size > 0) chunksRef.current.push(e.data);
    };
    recorder.onstop = () => {
      const blob = new Blob(chunksRef.current, { type: fmt.mime });
      setRecordedBlob(blob);
      setRecordedUrl(URL.createObjectURL(blob));
      setState(STATES.PREVIEW);
    };

    mediaRecorderRef.current = recorder;
    recorder.start(100);
    setState(STATES.RECORDING);
    startTimer();
  };

  const pauseRecording = () => {
    if (mediaRecorderRef.current?.state === "recording") {
      mediaRecorderRef.current.pause();
      stopTimer();
      setState(STATES.PAUSED);
    }
  };

  const resumeRecording = () => {
    if (mediaRecorderRef.current?.state === "paused") {
      mediaRecorderRef.current.resume();
      timerRef.current = setInterval(() => setElapsed((p) => p + 1), 1000);
      setState(STATES.RECORDING);
    }
  };

  const stopRecording = () => {
    stopTimer();
    clearInterval(drawIntervalRef.current);
    drawIntervalRef.current = null;
    if (audioCtxRef.current) {
      audioCtxRef.current.close().catch(() => {});
      audioCtxRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== "inactive") {
      mediaRecorderRef.current.stop();
    }
    if (micStreamRef.current) {
      micStreamRef.current.getTracks().forEach((t) => t.stop());
      micStreamRef.current = null;
    }
    if (screenStream) {
      screenStream.getTracks().forEach((t) => t.stop());
      setScreenStream(null);
    }
    stopCam();
  };

  const downloadRecording = () => {
    if (!recordedUrl) return;
    const fmt = formatRef.current;
    const a = document.createElement("a");
    a.href = recordedUrl;
    a.download = `codecast_${new Date().toISOString().slice(0, 19).replace(/:/g, "-")}.${fmt.ext}`;
    a.click();
  };

  const resetAll = () => {
    if (recordedUrl) URL.revokeObjectURL(recordedUrl);
    setRecordedUrl(null);
    setRecordedBlob(null);
    setAudioWarning(false);
    cropRectRef.current = null;
    setCropSelection(null);
    setState(STATES.IDLE);
    setElapsed(0);
  };

  useEffect(() => {
    setCamBubblePos({ x: null, y: null });
  }, [camPosition, state]);

  const onBubbleMouseDown = useCallback((e) => {
    e.preventDefault();
    draggingRef.current = true;
    const bubble = camBubbleRef.current;
    if (bubble) {
      const rect = bubble.getBoundingClientRect();
      dragOffsetRef.current = { x: e.clientX - rect.left, y: e.clientY - rect.top };
    }
  }, []);

  useEffect(() => {
    const onMouseMove = (e) => {
      if (!draggingRef.current) return;
      setCamBubblePos({
        x: e.clientX - dragOffsetRef.current.x,
        y: e.clientY - dragOffsetRef.current.y,
      });
    };
    const onMouseUp = () => { draggingRef.current = false; };
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, []);

  useEffect(() => {
    return () => {
      stopTimer();
      clearInterval(drawIntervalRef.current);
      if (audioCtxRef.current) audioCtxRef.current.close().catch(() => {});
      if (screenStream) screenStream.getTracks().forEach((t) => t.stop());
      if (camStream) camStream.getTracks().forEach((t) => t.stop());
    };
  }, []);


  // ------------------------------------------------------------------ view --

  const isIdle = state === STATES.IDLE;
  const isRecording = state === STATES.RECORDING;
  const isPaused = state === STATES.PAUSED;
  const isPreview = state === STATES.PREVIEW;
  const live = isRecording || isPaused;

  const size = getCanvasSize(quality, aspect);
  // Camera-only landscape records the webcam track directly, so there is no
  // composited canvas to monitor — mirror the raw camera instead.
  const monitorIsCanvas = !(mode === MODES.CAM_ONLY && aspect === "landscape");

  const icon = {
    screen: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="4" width="19" height="13" rx="1.8" />
        <path d="M8.5 20.5h7M12 17v3.5" />
      </svg>
    ),
    cam: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
        <path d="M15.5 10.5l6-3.5v10l-6-3.5" />
      </svg>
    ),
    screenCam: (
      <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2.5" y="4" width="19" height="13" rx="1.8" />
        <path d="M8.5 20.5h7M12 17v3.5" />
        <circle cx="17" cy="12.5" r="2.8" fill="currentColor" stroke="none" />
      </svg>
    ),
    mic: (on) => (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
        <rect x="9" y="2.5" width="6" height="11" rx="3" />
        <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7" />
        {!on && <line x1="4" y1="3" x2="20" y2="21" />}
      </svg>
    ),
  };

  const modes = [
    { id: MODES.SCREEN_CAM, label: "Screen + cam", glyph: icon.screenCam },
    { id: MODES.SCREEN_ONLY, label: "Screen", glyph: icon.screen },
    { id: MODES.CAM_ONLY, label: "Camera", glyph: icon.cam },
  ];

  const positions = [
    { id: "top-left", label: "↖" },
    { id: "top-right", label: "↗" },
    { id: "bottom-left", label: "↙" },
    { id: "bottom-right", label: "↘" },
  ];

  const status = isRecording
    ? { cls: "chip live", dot: <span className="dot sm blink" />, text: "Recording" }
    : isPaused
    ? { cls: "chip hold", dot: <span className="dot sm amber" />, text: "Paused" }
    : isPreview
    ? { cls: "chip", dot: <span className="dot sm idle" />, text: "Take ready" }
    : { cls: "chip", dot: <span className="dot sm idle" />, text: "Ready" };

  return (
    <div id="recorder" className="console">
      {/* Source feeds for the compositor. They stay in the layout tree at zero
          opacity — a display:none video stops delivering frames. */}
      <video ref={screenVideoRef} className="src-video" autoPlay muted playsInline style={{ width: 1920, height: 1080 }} />
      <video ref={camVideoRef} className="src-video" autoPlay muted playsInline style={{ width: 320, height: 240 }} />

      {/* -------------------------------------------------- console header -- */}
      <div className="console-bar">
        <div className="console-title">
          <span>Recorder</span>
        </div>
        <span className={status.cls}>
          {status.dot}
          {status.text}
        </span>
      </div>

      <div className="console-body">
        {/* ------------------------------------------------------- stage --- */}
        <div className="stage">
          <div
            className="stage-frame"
            style={{
              aspectRatio: `${size.width} / ${size.height}`,
              maxWidth: `calc(var(--stage-h) * ${size.width / size.height})`,
            }}
          >
            {isPreview && recordedUrl ? (
              <video ref={previewRef} className="stage-media" src={recordedUrl} controls />
            ) : (
              <>
                {/* Idle schematic: the output frame, its exact pixel size, and
                    the camera overlay in the corner it will actually land in. */}
                {isIdle && (
                  <div className="stage-meta">
                    <div className="stage-dims mono">
                      {size.width} × {size.height}
                    </div>
                    <p className="stage-hint">
                      {screenEnabled
                        ? "Your screen, fitted to this frame. Nothing gets cropped away."
                        : "Your camera, filling this frame."}
                    </p>
                  </div>
                )}

                {isIdle && mode === MODES.SCREEN_CAM && (
                  <div
                    className="stage-cam"
                    style={{
                      left: camPosition.includes("right") ? "96%" : "4%",
                      top: camPosition.includes("bottom") ? "95%" : "5%",
                      transform: `translate(${camPosition.includes("right") ? "-100%" : "0"}, ${
                        camPosition.includes("bottom") ? "-100%" : "0"
                      })`,
                    }}
                  >
                    {icon.cam}
                  </div>
                )}

                {/* Live monitor. The canvas is always mounted — startRecording
                    writes to it — and only revealed once frames are flowing. */}
                <canvas
                  ref={canvasRef}
                  className={`stage-media${live && monitorIsCanvas ? "" : " hidden"}`}
                />
                {live && !monitorIsCanvas && camStream && (
                  <video
                    className="stage-media"
                    autoPlay
                    muted
                    playsInline
                    ref={(el) => {
                      if (el && camStream) el.srcObject = camStream;
                    }}
                    style={{ objectFit: "cover", transform: "scaleX(-1)" }}
                  />
                )}
                {live && <span className="stage-tag">Live output</span>}
              </>
            )}
          </div>
        </div>

        {/* -------------------------------------------------------- rail --- */}
        <div className="rail">
          {isPreview ? (
            <>
              <div>
                <div className="field-head">
                  <span className="field-label">Your recording</span>
                </div>
                <dl className="readout">
                  <div className="readout-row">
                    <dt>Format</dt>
                    <dd>{formatRef.current.label}</dd>
                  </div>
                  <div className="readout-row">
                    <dt>Resolution</dt>
                    <dd>
                      {size.width}×{size.height}
                    </dd>
                  </div>
                  <div className="readout-row">
                    <dt>Duration</dt>
                    <dd>{formatTime(elapsed)}</dd>
                  </div>
                  {recordedBlob && (
                    <div className="readout-row">
                      <dt>Size</dt>
                      <dd>{(recordedBlob.size / (1024 * 1024)).toFixed(1)} MB</dd>
                    </div>
                  )}
                </dl>
              </div>
              <div className="note">
                This file only exists in this tab. Download it before you close the page or
                start a new take — it is not saved anywhere else.
              </div>
            </>
          ) : (
            <>
              {/* Mode */}
              <div>
                <div className="field-head">
                  <span className="field-label">Source</span>
                </div>
                <div className="seg">
                  {modes.map((m) => (
                    <button
                      key={m.id}
                      className={`seg-btn${mode === m.id ? " on" : ""}`}
                      onClick={() => setMode(m.id)}
                      disabled={!isIdle}
                      aria-pressed={mode === m.id}
                    >
                      {m.glyph}
                      {m.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Aspect */}
              <div>
                <div className="field-head">
                  <span className="field-label">Aspect</span>
                </div>
                <div className="seg">
                  {Object.keys(ASPECTS).map((a) => (
                    <button
                      key={a}
                      className={`seg-btn${aspect === a ? " on" : ""}`}
                      onClick={() => setAspect(a)}
                      disabled={!isIdle}
                      aria-pressed={aspect === a}
                    >
                      <span className="mono">{ASPECTS[a].label}</span>
                      <span className="sub">{ASPECTS[a].hint}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Quality */}
              <div>
                <div className="field-head">
                  <span className="field-label">Quality</span>
                  <span className="field-label mono">
                    {size.width}×{size.height}
                  </span>
                </div>
                <div className="seg">
                  {Object.keys(QUALITY).map((q) => (
                    <button
                      key={q}
                      className={`seg-btn${quality === q ? " on" : ""}`}
                      onClick={() => setQuality(q)}
                      disabled={!isIdle}
                      aria-pressed={quality === q}
                    >
                      <span className="mono">{QUALITY[q].label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Microphone */}
              <div>
                <div className="field-head">
                  <span className="field-label">Microphone</span>
                </div>
                <div className="seg">
                  <button
                    className={`seg-btn${micEnabled ? " on tint-rec" : ""}`}
                    onClick={() => setMicEnabled(true)}
                    disabled={!isIdle}
                    aria-pressed={micEnabled}
                  >
                    {icon.mic(true)}
                    Record audio
                  </button>
                  <button
                    className={`seg-btn${!micEnabled ? " on" : ""}`}
                    onClick={() => setMicEnabled(false)}
                    disabled={!isIdle}
                    aria-pressed={!micEnabled}
                  >
                    {icon.mic(false)}
                    Muted
                  </button>
                </div>
              </div>

              {/* Capture area — screen modes only */}
              {screenEnabled && (
                <div>
                  <div className="field-head">
                    <span className="field-label">Capture area</span>
                  </div>
                  <div className="seg">
                    <button
                      className={`seg-btn${!cropEnabled ? " on" : ""}`}
                      onClick={() => setCropEnabled(false)}
                      disabled={!isIdle}
                      aria-pressed={!cropEnabled}
                    >
                      Whole screen
                    </button>
                    <button
                      className={`seg-btn${cropEnabled ? " on tint-warn" : ""}`}
                      onClick={() => setCropEnabled(true)}
                      disabled={!isIdle}
                      aria-pressed={cropEnabled}
                    >
                      Pick a region
                    </button>
                  </div>
                  {cropEnabled && (
                    <p className="hint">
                      After you choose a screen, drag a rectangle over the part you want.
                    </p>
                  )}
                </div>
              )}

              {/* Camera position — screen + cam only */}
              {mode === MODES.SCREEN_CAM && (
                <div>
                  <div className="field-head">
                    <span className="field-label">Camera corner</span>
                  </div>
                  <div className="seg">
                    {positions.map((p) => (
                      <button
                        key={p.id}
                        className={`seg-btn icon-only${camPosition === p.id ? " on" : ""}`}
                        onClick={() => setCamPosition(p.id)}
                        aria-label={p.id.replace("-", " ")}
                        aria-pressed={camPosition === p.id}
                      >
                        {p.label}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Devices */}
              {(camEnabled || micEnabled) && (
                <div>
                  <div className="field-head">
                    <span className="field-label">Devices</span>
                    <button
                      className="btn btn-ghost"
                      style={{ fontSize: 11, padding: "4px 10px" }}
                      onClick={refreshDevices}
                      disabled={!isIdle}
                      title="Scan for new devices — plug in a USB camera or mic, then click"
                    >
                      Rescan
                    </button>
                  </div>

                  <div className="stack">
                    {camEnabled && (
                      <div>
                        <div className="sub-label">Camera</div>
                        {videoDevices.length > 0 ? (
                          <select
                            className="select"
                            value={selectedCamId}
                            onChange={(e) => setSelectedCamId(e.target.value)}
                            disabled={!isIdle}
                          >
                            {videoDevices.map((d, i) => (
                              <option key={d.deviceId} value={d.deviceId}>
                                {d.label || `Camera ${i + 1}`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="note">
                            <span className="t-warn">No camera found.</span> To use a phone as a
                            webcam:
                            <ul>
                              <li>iPhone + Mac — Continuity Camera (macOS Ventura or newer, same Apple ID)</li>
                              <li>Android — DroidCam (phone app plus desktop client)</li>
                              <li>iPhone + Windows — Camo or EpocCam</li>
                            </ul>
                            Then hit Rescan.
                          </div>
                        )}
                      </div>
                    )}

                    {micEnabled && (
                      <div>
                        <div className="sub-label">Microphone</div>
                        {audioDevices.length > 0 ? (
                          <select
                            className="select"
                            value={selectedMicId}
                            onChange={(e) => setSelectedMicId(e.target.value)}
                            disabled={!isIdle}
                          >
                            {audioDevices.map((d, i) => (
                              <option key={d.deviceId} value={d.deviceId}>
                                {d.label || `Microphone ${i + 1}`}
                              </option>
                            ))}
                          </select>
                        ) : (
                          <div className="note">
                            <span className="t-warn">No microphone found.</span> Plug one in and
                            hit Rescan.
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Notices */}
              {audioWarning && live && (
                <div className="note warn">
                  <strong>No tab audio detected.</strong> To capture a tab&rsquo;s sound, stop and
                  re-record: pick <strong>Chrome Tab</strong> rather than Window, and tick{" "}
                  <strong>Also share tab audio</strong>.
                </div>
              )}

              {isIdle && screenEnabled && (
                <div className="note">
                  <strong>Tip</strong> — to capture sound from a video or tab, choose{" "}
                  <strong>Chrome Tab</strong> in the sharing dialog and tick{" "}
                  <strong>Also share tab audio</strong>.
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* ---------------------------------------------------- transport --- */}
      <div className="transport">
        <div className="transport-left">
          {live && (isRecording ? <span className="dot blink" /> : <span className="dot amber" />)}
          <span className={`timecode${isPaused ? " hold" : isIdle ? " off" : ""}`}>
            {formatTime(elapsed)}
          </span>
          <div className="transport-spec">
            <span>{formatRef.current.label}</span>
            <span>·</span>
            <span>{QUALITY[quality].label}</span>
            <span>·</span>
            <span>{ASPECTS[aspect].label}</span>
            {micEnabled && (
              <>
                <span>·</span>
                <span>mic on</span>
              </>
            )}
          </div>
        </div>

        <div className="transport-actions">
          {isIdle && (
            <button className="btn btn-rec lg" onClick={startRecording}>
              <span className="dot" style={{ background: "#fff", boxShadow: "none" }} />
              Start recording
            </button>
          )}

          {isRecording && (
            <>
              <button className="btn btn-warn btn-lg" onClick={pauseRecording}>
                Pause
              </button>
              <button className="btn btn-stop btn-lg" onClick={stopRecording}>
                Stop
              </button>
            </>
          )}

          {isPaused && (
            <>
              <button className="btn btn-rec lg" onClick={resumeRecording}>
                Resume
              </button>
              <button className="btn btn-stop btn-lg" onClick={stopRecording}>
                Stop
              </button>
            </>
          )}

          {isPreview && (
            <>
              <button className="btn btn-ghost btn-lg" onClick={resetAll}>
                New recording
              </button>
              <button className="btn btn-rec lg" onClick={downloadRecording}>
                Download .{formatRef.current.ext}
              </button>
            </>
          )}
        </div>
      </div>

      {/* ============================================ full-screen overlays == */}

      {/* Draggable camera bubble, visible over the page while recording */}
      {camEnabled && camStream && live && (
        <div
          ref={camBubbleRef}
          className="cam-bubble"
          onMouseDown={onBubbleMouseDown}
          style={
            camBubblePos.x !== null
              ? { left: camBubblePos.x, top: camBubblePos.y }
              : {
                  ...(camPosition.includes("right") ? { right: 28 } : { left: 28 }),
                  ...(camPosition.includes("bottom") ? { bottom: 28 } : { top: 28 }),
                }
          }
        >
          <video
            autoPlay
            muted
            playsInline
            ref={(el) => {
              if (el && camStream) el.srcObject = camStream;
            }}
          />
          <span className={`dot${isRecording ? " blink" : " amber"}`} />
        </div>
      )}

      {/* Region selection */}
      {selectingCrop &&
        (() => {
          const r = getVideoDisplayRect();
          const sel = cropSelection;
          const selPx =
            sel && r
              ? {
                  left: r.x + sel.x * r.w,
                  top: r.y + sel.y * r.h,
                  width: sel.w * r.w,
                  height: sel.h * r.h,
                }
              : null;
          const usable = sel && sel.w > 0.01 && sel.h > 0.01;

          return (
            <div
              ref={cropOverlayRef}
              className="crop"
              onMouseDown={onCropMouseDown}
              onMouseMove={onCropMouseMove}
              onMouseUp={onCropMouseUp}
            >
              <video
                autoPlay
                muted
                playsInline
                ref={(el) => {
                  if (el && screenStream) el.srcObject = screenStream;
                }}
              />

              <div
                className="crop-dim"
                style={{
                  background: selPx ? "rgba(6,6,8,0.66)" : "rgba(6,6,8,0.25)",
                  ...(selPx
                    ? {
                        clipPath: `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${selPx.left}px ${selPx.top}px, ${selPx.left}px ${selPx.top + selPx.height}px, ${selPx.left + selPx.width}px ${selPx.top + selPx.height}px, ${selPx.left + selPx.width}px ${selPx.top}px, ${selPx.left}px ${selPx.top}px)`,
                      }
                    : {}),
                }}
              />

              {selPx && (
                <div
                  className="crop-rect"
                  style={{
                    left: selPx.left,
                    top: selPx.top,
                    width: selPx.width,
                    height: selPx.height,
                  }}
                >
                  <span className="crop-handle" style={{ left: -4, top: -4 }} />
                  <span className="crop-handle" style={{ right: -4, top: -4 }} />
                  <span className="crop-handle" style={{ left: -4, bottom: -4 }} />
                  <span className="crop-handle" style={{ right: -4, bottom: -4 }} />
                </div>
              )}

              <div className="crop-toast">
                <span className="dot sm" />
                {cropSelection ? "Drag to redraw the area" : "Drag a rectangle over the area to record"}
              </div>

              {selPx && selPx.width > 70 && selPx.height > 36 && r && (
                <div
                  className="crop-size"
                  style={{
                    left: selPx.left + selPx.width / 2,
                    top: selPx.top + selPx.height / 2,
                  }}
                >
                  {Math.round(cropSelection.w * r.vw)} × {Math.round(cropSelection.h * r.vh)}
                </div>
              )}

              <div
                className="crop-actions"
                onMouseDown={(e) => e.stopPropagation()}
                onMouseMove={(e) => e.stopPropagation()}
                onMouseUp={(e) => e.stopPropagation()}
              >
                <button className="btn btn-ghost btn-lg" onClick={cancelCrop}>
                  Cancel
                </button>
                {usable && (
                  <button className="btn btn-rec lg" onClick={confirmCrop}>
                    Record this area
                  </button>
                )}
              </div>
            </div>
          );
        })()}

      {/* Countdown */}
      {countdown && (
        <div className="countdown">
          <div>
            <div className="countdown-num">{countdown}</div>
            <div className="countdown-label">Recording starts</div>
          </div>
        </div>
      )}
    </div>
  );
}
