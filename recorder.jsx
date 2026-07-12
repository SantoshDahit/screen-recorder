import { useState, useRef, useEffect, useCallback } from "react";

const STATES = { IDLE: "idle", RECORDING: "recording", PAUSED: "paused", PREVIEW: "preview" };
const MODES = { SCREEN_CAM: "screen_cam", SCREEN_ONLY: "screen_only", CAM_ONLY: "cam_only" };

const QUALITY = {
  "720p": { width: 1280, height: 720, label: "720p" },
  "1080p": { width: 1920, height: 1080, label: "1080p" },
  "4K": { width: 3840, height: 2160, label: "4K" },
};

const ASPECTS = {
  landscape: { label: "16:9", hint: "YouTube / Desktop" },
  portrait: { label: "9:16", hint: "TikTok / Reels / Shorts" },
  square: { label: "1:1", hint: "Instagram feed" },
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

  const positions = [
    { id: "bottom-right", label: "↘" },
    { id: "bottom-left", label: "↙" },
    { id: "top-left", label: "↖" },
    { id: "top-right", label: "↗" },
  ];

  const iconScreen = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="4" width="19" height="13" rx="1.5" />
      <path d="M8.5 20.5h7M12 17v3.5" />
    </svg>
  );
  const iconCam = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="6" width="13" height="12" rx="2" />
      <path d="M15.5 10.5l6-3.5v10l-6-3.5" />
    </svg>
  );
  const iconScreenCam = (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
      <rect x="2.5" y="4" width="19" height="13" rx="1.5" />
      <path d="M8.5 20.5h7M12 17v3.5" />
      <circle cx="17" cy="13" r="3" fill="currentColor" stroke="none" />
    </svg>
  );
  const modes = [
    { id: MODES.SCREEN_CAM, label: "Screen + Cam", icon: iconScreenCam },
    { id: MODES.SCREEN_ONLY, label: "Screen Only", icon: iconScreen },
    { id: MODES.CAM_ONLY, label: "Camera Only", icon: iconCam },
  ];

  const isIdle = state === STATES.IDLE;
  const isRecording = state === STATES.RECORDING;
  const isPaused = state === STATES.PAUSED;
  const isPreview = state === STATES.PREVIEW;

  const btnBase = {
    borderRadius: 14,
    fontWeight: 700,
    fontSize: 14,
    cursor: "pointer",
    fontFamily: "inherit",
    transition: "all 0.15s",
  };

  return (
    <div id="recorder" style={{
      fontFamily: "'JetBrains Mono', 'SF Mono', 'Fira Code', monospace",
      color: "#EDE9E0",
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      width: "100%",
    }}>
      {/* Hidden video elements for canvas drawing */}
      <video ref={screenVideoRef} autoPlay muted playsInline style={{
        position: "fixed", top: 0, left: 0, width: 1920, height: 1080,
        opacity: 0, pointerEvents: "none", zIndex: -1,
      }} />
      <video ref={camVideoRef} autoPlay muted playsInline style={{
        position: "fixed", top: 0, left: 0, width: 320, height: 240,
        opacity: 0, pointerEvents: "none", zIndex: -1,
      }} />
      <canvas ref={canvasRef} style={{ display: "none" }} />

      {/* Floating Camera Bubble */}
      {camEnabled && camStream && (isRecording || isPaused) && (
        <div
          ref={camBubbleRef}
          onMouseDown={onBubbleMouseDown}
          style={{
            position: "fixed",
            zIndex: 10000,
            width: 180,
            height: 180,
            borderRadius: "50%",
            overflow: "hidden",
            cursor: "grab",
            boxShadow: "0 8px 32px rgba(0,0,0,0.5), 0 0 0 3px rgba(255,255,255,0.15)",
            ...(camBubblePos.x !== null
              ? { left: camBubblePos.x, top: camBubblePos.y }
              : {
                  ...(camPosition.includes("right") ? { right: 28 } : { left: 28 }),
                  ...(camPosition.includes("bottom") ? { bottom: 28 } : { top: 28 }),
                }),
          }}
        >
          <video
            autoPlay muted playsInline
            ref={(el) => { if (el && camStream) el.srcObject = camStream; }}
            style={{ width: "100%", height: "100%", objectFit: "cover", transform: "scaleX(-1)" }}
          />
          <div style={{
            position: "absolute", top: 10, right: 10, width: 12, height: 12,
            borderRadius: "50%",
            background: isRecording ? "#C93B2B" : "#DFA23E",
            animation: isRecording ? "blink 1s infinite" : "none",
            boxShadow: isRecording ? "0 0 8px rgba(201,59,43,0.8)" : "0 0 8px rgba(223,162,62,0.80)",
          }} />
        </div>
      )}

      {/* Crop Selection Overlay */}
      {selectingCrop && (() => {
        const r = getVideoDisplayRect();
        const sel = cropSelection;
        // Convert normalized selection to pixel coords within the overlay
        const selPx = sel && r ? {
          left: r.x + sel.x * r.w,
          top: r.y + sel.y * r.h,
          width: sel.w * r.w,
          height: sel.h * r.h,
        } : null;
        return (
          <div
            ref={cropOverlayRef}
            onMouseDown={onCropMouseDown}
            onMouseMove={onCropMouseMove}
            onMouseUp={onCropMouseUp}
            style={{
              position: "fixed", inset: 0, zIndex: 9998, cursor: "crosshair",
              background: "#000",
            }}
          >
            {/* Live video preview */}
            <video
              autoPlay muted playsInline
              ref={(el) => { if (el && screenStream) el.srcObject = screenStream; }}
              style={{
                position: "absolute", top: 0, left: 0, width: "100%", height: "100%",
                objectFit: "contain", pointerEvents: "none",
              }}
            />

            {/* Dim overlay */}
            <div style={{
              position: "absolute", inset: 0,
              background: selPx ? "rgba(0,0,0,0.55)" : "transparent",
              pointerEvents: "none",
              ...(selPx ? {
                clipPath: `polygon(0% 0%, 100% 0%, 100% 100%, 0% 100%, 0% 0%, ${selPx.left}px ${selPx.top}px, ${selPx.left}px ${selPx.top + selPx.height}px, ${selPx.left + selPx.width}px ${selPx.top + selPx.height}px, ${selPx.left + selPx.width}px ${selPx.top}px, ${selPx.left}px ${selPx.top}px)`,
              } : {}),
            }} />

            {/* Selection rectangle border */}
            {selPx && (
              <div style={{
                position: "absolute",
                left: selPx.left, top: selPx.top,
                width: selPx.width, height: selPx.height,
                border: "2px dashed #F2EEE4",
                boxShadow: "0 0 0 1px rgba(0,0,0,0.5), inset 0 0 0 1px rgba(0,0,0,0.3)",
                pointerEvents: "none",
                borderRadius: 4,
              }} />
            )}

            {/* Instructions + buttons */}
            <div style={{
              position: "absolute", top: 20, left: 0, right: 0,
              display: "flex", flexDirection: "column", alignItems: "center", gap: 12,
              pointerEvents: "none",
            }}>
              <div style={{
                background: "rgba(0,0,0,0.75)", backdropFilter: "blur(10px)",
                padding: "10px 24px", borderRadius: 12,
                fontSize: 14, fontWeight: 600, color: "#EDE9E0",
                fontFamily: "'JetBrains Mono', monospace",
              }}>
                {cropSelection ? "Drag to adjust selection area" : "Click and drag to select the area to record"}
              </div>
            </div>

            {/* Confirm / Cancel buttons */}
            <div
              onMouseDown={(e) => e.stopPropagation()}
              onMouseMove={(e) => e.stopPropagation()}
              onMouseUp={(e) => e.stopPropagation()}
              style={{
                position: "absolute", bottom: 32, left: 0, right: 0,
                display: "flex", justifyContent: "center", gap: 12,
                pointerEvents: "auto",
              }}
            >
              {cropSelection && cropSelection.w > 0.01 && cropSelection.h > 0.01 && (
                <button onClick={confirmCrop} style={{
                  padding: "12px 32px", borderRadius: 12, border: "none",
                  background: "#C93B2B",
                  color: "#fff", fontWeight: 700, fontSize: 14, cursor: "pointer",
                  fontFamily: "'JetBrains Mono', monospace",
                  boxShadow: "0 4px 20px rgba(201,59,43,0.40)",
                }}>
                  Confirm Selection
                </button>
              )}
              <button onClick={cancelCrop} style={{
                padding: "12px 32px", borderRadius: 12,
                border: "1px solid rgba(255,255,255,0.2)",
                background: "rgba(0,0,0,0.6)", backdropFilter: "blur(10px)",
                color: "#B5AEA1", fontWeight: 600, fontSize: 14, cursor: "pointer",
                fontFamily: "'JetBrains Mono', monospace",
              }}>
                Cancel
              </button>
            </div>

            {/* Selection size label */}
            {selPx && selPx.width > 60 && selPx.height > 30 && r && (
              <div style={{
                position: "absolute",
                left: selPx.left + selPx.width / 2,
                top: selPx.top + selPx.height / 2,
                transform: "translate(-50%, -50%)",
                background: "rgba(0,0,0,0.7)", borderRadius: 8,
                padding: "4px 10px", fontSize: 11, color: "#F2EEE4",
                fontFamily: "'JetBrains Mono', monospace", fontWeight: 600,
                pointerEvents: "none",
              }}>
                {Math.round(cropSelection.w * r.vw)} x {Math.round(cropSelection.h * r.vh)}
              </div>
            )}
          </div>
        );
      })()}

      {/* Countdown Overlay */}
      {countdown && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(0,0,0,0.85)",
          display: "flex", alignItems: "center", justifyContent: "center", zIndex: 9999,
        }}>
          <div style={{
            fontSize: 120, fontWeight: 900, color: "#C93B2B",
            animation: "pulse 1s ease-in-out",
            textShadow: "0 0 60px rgba(201,59,43,0.5)",
          }}>{countdown}</div>
        </div>
      )}

      {/* Preview Mode */}
      {isPreview && recordedUrl ? (
        <div style={{ width: "100%", maxWidth: 800 }}>
          <div style={{
            background: "#211E19",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 20, overflow: "hidden",
            boxShadow: "0 20px 60px rgba(0,0,0,0.4)",
          }}>
            <video ref={previewRef} src={recordedUrl} controls style={{ width: "100%", maxHeight: "70vh", display: "block", background: "#000" }} />
          </div>

          {/* File info */}
          <div style={{
            display: "flex", justifyContent: "center", gap: 16, marginTop: 16,
            fontSize: 12, color: "#8C8474",
          }}>
            <span>Format: {formatRef.current.label}</span>
            <span>Duration: {formatTime(elapsed)}</span>
            {recordedBlob && <span>Size: {(recordedBlob.size / (1024 * 1024)).toFixed(1)} MB</span>}
          </div>

          <div style={{ display: "flex", gap: 12, justifyContent: "center", marginTop: 20 }}>
            <button onClick={downloadRecording} style={{
              ...btnBase, padding: "14px 32px", border: "none",
              background: "#C93B2B",
              color: "#fff", boxShadow: "0 4px 20px rgba(255,255,255,0.25)",
            }}
              onMouseEnter={(e) => (e.target.style.transform = "scale(1.03)")}
              onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
            >
              Download .{formatRef.current.ext}
            </button>
            <button onClick={resetAll} style={{
              ...btnBase, padding: "14px 32px",
              border: "1px solid rgba(255,255,255,0.12)",
              background: "rgba(255,255,255,0.06)", color: "#B5AEA1",
            }}
              onMouseEnter={(e) => { e.target.style.background = "rgba(255,255,255,0.1)"; }}
              onMouseLeave={(e) => { e.target.style.background = "rgba(255,255,255,0.06)"; }}
            >
              New Recording
            </button>
          </div>
        </div>
      ) : (
        <div style={{ width: "100%", maxWidth: 520 }}>
          {/* Settings Panel */}
          <div style={{
            background: "#211E19",
            border: "1px solid rgba(255,255,255,0.08)",
            borderRadius: 20, padding: 28, marginBottom: 24,
            backdropFilter: "blur(20px)",
          }}>
            {/* Recording Mode */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: "#8C8474", marginBottom: 10, letterSpacing: "0.5px" }}>
                RECORDING MODE
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {modes.map((m) => (
                  <button
                    key={m.id}
                    onClick={() => setMode(m.id)}
                    disabled={!isIdle}
                    style={{
                      flex: 1, padding: "12px 8px", borderRadius: 12,
                      border: `2px solid ${mode === m.id ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.08)"}`,
                      background: mode === m.id ? "rgba(255,255,255,0.10)" : "transparent",
                      color: mode === m.id ? "#F2EEE4" : "#8C8474",
                      cursor: isIdle ? "pointer" : "not-allowed",
                      fontFamily: "inherit", fontSize: 11, fontWeight: 600,
                      transition: "all 0.15s",
                      display: "flex", flexDirection: "column", alignItems: "center", gap: 6,
                    }}
                  >
                    <span style={{ fontSize: 18 }}>{m.icon}</span>
                    {m.label}
                  </button>
                ))}
              </div>
            </div>

            {/* Output Format */}
            <div style={{ marginBottom: 20 }}>
              <div style={{ fontSize: 12, color: "#8C8474", marginBottom: 10, letterSpacing: "0.5px" }}>
                FORMAT
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                {Object.keys(ASPECTS).map((a) => (
                  <button
                    key={a}
                    onClick={() => setAspect(a)}
                    disabled={!isIdle}
                    style={{
                      flex: 1, padding: "10px 6px", borderRadius: 10,
                      border: `2px solid ${aspect === a ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.08)"}`,
                      background: aspect === a ? "rgba(255,255,255,0.10)" : "transparent",
                      color: aspect === a ? "#F2EEE4" : "#8C8474",
                      cursor: isIdle ? "pointer" : "not-allowed",
                      fontFamily: "inherit", fontSize: 12, fontWeight: 700,
                      transition: "all 0.15s",
                      display: "flex", flexDirection: "column", alignItems: "center", gap: 3,
                    }}
                  >
                    {ASPECTS[a].label}
                    <span style={{ fontSize: 9, fontWeight: 500, color: aspect === a ? "#B5AEA1" : "#6B6455" }}>
                      {ASPECTS[a].hint}
                    </span>
                  </button>
                ))}
              </div>
              {aspect !== "landscape" && screenEnabled && (
                <div style={{ fontSize: 10, color: "#6B6455", marginTop: 6, lineHeight: 1.5 }}>
                  Your screen is fitted onto a blurred backdrop — nothing gets cut off.
                </div>
              )}
            </div>

            {/* Quality + Mic Row */}
            <div style={{ display: "flex", gap: 12, marginBottom: 20 }}>
              {/* Quality Selector */}
              <div style={{ flex: 1 }}>
                <div style={{ fontSize: 12, color: "#8C8474", marginBottom: 10, letterSpacing: "0.5px" }}>
                  QUALITY
                </div>
                <div style={{ display: "flex", gap: 6 }}>
                  {Object.keys(QUALITY).map((q) => (
                    <button
                      key={q}
                      onClick={() => setQuality(q)}
                      disabled={!isIdle}
                      style={{
                        flex: 1, padding: "10px 6px", borderRadius: 10,
                        border: `2px solid ${quality === q ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.08)"}`,
                        background: quality === q ? "rgba(255,255,255,0.10)" : "transparent",
                        color: quality === q ? "#F2EEE4" : "#8C8474",
                        cursor: isIdle ? "pointer" : "not-allowed",
                        fontFamily: "inherit", fontSize: 12, fontWeight: 700,
                        transition: "all 0.15s",
                      }}
                    >
                      {QUALITY[q].label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Mic Toggle */}
              <div>
                <div style={{ fontSize: 12, color: "#8C8474", marginBottom: 10, letterSpacing: "0.5px" }}>
                  MIC
                </div>
                <button
                  onClick={() => setMicEnabled(!micEnabled)}
                  disabled={!isIdle}
                  style={{
                    padding: "10px 20px", borderRadius: 10,
                    border: `2px solid ${micEnabled ? "rgba(201,59,43,0.4)" : "rgba(255,255,255,0.08)"}`,
                    background: micEnabled ? "rgba(201,59,43,0.08)" : "rgba(255,255,255,0.03)",
                    color: micEnabled ? "#D0553F" : "#8C8474",
                    cursor: isIdle ? "pointer" : "not-allowed",
                    fontFamily: "inherit", fontSize: 18, fontWeight: 600,
                    transition: "all 0.2s",
                  }}
                >
                  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" style={{ display: "block" }}>
                    <rect x="9" y="2.5" width="6" height="11" rx="3" />
                    <path d="M5 11a7 7 0 0 0 14 0M12 18v3.5M8.5 21.5h7" />
                    {!micEnabled && <line x1="4" y1="3" x2="20" y2="21" />}
                  </svg>
                </button>
              </div>
            </div>

            {/* Custom Area Toggle — only for screen modes */}
            {screenEnabled && (
              <div style={{ marginBottom: 20 }}>
                <div style={{ fontSize: 12, color: "#8C8474", marginBottom: 10, letterSpacing: "0.5px" }}>
                  CAPTURE AREA
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  <button
                    onClick={() => setCropEnabled(false)}
                    disabled={!isIdle}
                    style={{
                      flex: 1, padding: "10px 8px", borderRadius: 10,
                      border: `2px solid ${!cropEnabled ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.08)"}`,
                      background: !cropEnabled ? "rgba(255,255,255,0.10)" : "transparent",
                      color: !cropEnabled ? "#F2EEE4" : "#8C8474",
                      cursor: isIdle ? "pointer" : "not-allowed",
                      fontFamily: "inherit", fontSize: 12, fontWeight: 600,
                      transition: "all 0.15s",
                    }}
                  >
                    Full Screen
                  </button>
                  <button
                    onClick={() => setCropEnabled(true)}
                    disabled={!isIdle}
                    style={{
                      flex: 1, padding: "10px 8px", borderRadius: 10,
                      border: `2px solid ${cropEnabled ? "rgba(223,162,62,0.50)" : "rgba(255,255,255,0.08)"}`,
                      background: cropEnabled ? "rgba(223,162,62,0.12)" : "transparent",
                      color: cropEnabled ? "#DFA23E" : "#8C8474",
                      cursor: isIdle ? "pointer" : "not-allowed",
                      fontFamily: "inherit", fontSize: 12, fontWeight: 600,
                      transition: "all 0.15s",
                    }}
                  >
                    Custom Area
                  </button>
                </div>
                {cropEnabled && (
                  <div style={{ fontSize: 10, color: "#8C8474", marginTop: 6, lineHeight: 1.5 }}>
                    After selecting your screen, you'll draw a rectangle over the area you want to record.
                  </div>
                )}
              </div>
            )}

            {/* Device Selectors with shared refresh button */}
            {(camEnabled || micEnabled) && (
              <div style={{ marginBottom: 20 }}>
                <div style={{
                  display: "flex", alignItems: "center", justifyContent: "space-between",
                  marginBottom: 12,
                }}>
                  <div style={{ fontSize: 12, color: "#8C8474", letterSpacing: "0.5px" }}>
                    DEVICES
                  </div>
                  <button
                    onClick={refreshDevices}
                    disabled={!isIdle}
                    title="Scan for new devices (plug in USB camera/mic then click)"
                    style={{
                      background: "rgba(255,255,255,0.07)", border: "1px solid rgba(255,255,255,0.18)",
                      color: "#F2EEE4", cursor: isIdle ? "pointer" : "not-allowed",
                      fontSize: 11, padding: "4px 10px", borderRadius: 6,
                      fontFamily: "inherit", fontWeight: 600,
                      transition: "all 0.15s",
                    }}
                    onMouseEnter={(e) => { e.target.style.background = "rgba(255,255,255,0.13)"; }}
                    onMouseLeave={(e) => { e.target.style.background = "rgba(255,255,255,0.07)"; }}
                  >
                    Refresh Devices
                  </button>
                </div>

                {/* Camera Source */}
                {camEnabled && (
                  <div style={{ marginBottom: 10 }}>
                    <div style={{ fontSize: 11, color: "#8C8474", marginBottom: 6 }}>Camera</div>
                    {videoDevices.length > 0 ? (
                      <select
                        value={selectedCamId}
                        onChange={(e) => setSelectedCamId(e.target.value)}
                        disabled={!isIdle}
                        style={{
                          width: "100%", padding: "10px 12px", borderRadius: 10,
                          border: "2px solid rgba(255,255,255,0.25)",
                          background: "rgba(255,255,255,0.05)", color: "#EDE9E0",
                          fontFamily: "inherit", fontSize: 12, fontWeight: 600,
                          cursor: isIdle ? "pointer" : "not-allowed",
                          outline: "none", appearance: "none",
                          backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236a6a8a' d='M6 8L1 3h10z'/%3E%3C/svg%3E\")",
                          backgroundRepeat: "no-repeat",
                          backgroundPosition: "right 12px center",
                        }}
                      >
                        {videoDevices.map((d, i) => (
                          <option key={d.deviceId} value={d.deviceId} style={{ background: "#181613", color: "#EDE9E0" }}>
                            {d.label || `Camera ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div style={{
                        padding: "10px 12px", borderRadius: 10,
                        border: "1px dashed rgba(223,162,62,0.30)",
                        background: "rgba(223,162,62,0.06)",
                        fontSize: 11, color: "#DFA23E", lineHeight: 1.5,
                      }}>
                        <strong>No camera found.</strong> If using a phone as webcam:
                        <ul style={{ margin: "6px 0 0 16px", padding: 0 }}>
                          <li><strong>iPhone + Mac:</strong> Use Continuity Camera (macOS Ventura+, same Apple ID)</li>
                          <li><strong>Android:</strong> Install DroidCam (phone app + desktop client)</li>
                          <li><strong>iPhone + Windows:</strong> Use Camo or EpocCam</li>
                        </ul>
                        <div style={{ marginTop: 6 }}>Then click <strong>Refresh Devices</strong> above.</div>
                      </div>
                    )}
                  </div>
                )}

                {/* Phone-as-webcam hint */}
                {camEnabled && videoDevices.length > 0 && videoDevices.length < 3 && (
                  <div style={{
                    fontSize: 10, color: "#6B6455", marginBottom: 10, lineHeight: 1.5, paddingLeft: 2,
                  }}>
                    Phone not listed? You need Continuity Camera (iPhone/Mac), DroidCam (Android), or Camo — then Refresh.
                  </div>
                )}

                {/* Microphone Source */}
                {micEnabled && (
                  <div>
                    <div style={{ fontSize: 11, color: "#8C8474", marginBottom: 6 }}>Microphone</div>
                    {audioDevices.length > 0 ? (
                      <select
                        value={selectedMicId}
                        onChange={(e) => setSelectedMicId(e.target.value)}
                        disabled={!isIdle}
                        style={{
                          width: "100%", padding: "10px 12px", borderRadius: 10,
                          border: "2px solid rgba(201,59,43,0.3)",
                          background: "rgba(201,59,43,0.06)", color: "#EDE9E0",
                          fontFamily: "inherit", fontSize: 12, fontWeight: 600,
                          cursor: isIdle ? "pointer" : "not-allowed",
                          outline: "none", appearance: "none",
                          backgroundImage: "url(\"data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12'%3E%3Cpath fill='%236a6a8a' d='M6 8L1 3h10z'/%3E%3C/svg%3E\")",
                          backgroundRepeat: "no-repeat",
                          backgroundPosition: "right 12px center",
                        }}
                      >
                        {audioDevices.map((d, i) => (
                          <option key={d.deviceId} value={d.deviceId} style={{ background: "#181613", color: "#EDE9E0" }}>
                            {d.label || `Microphone ${i + 1}`}
                          </option>
                        ))}
                      </select>
                    ) : (
                      <div style={{
                        padding: "10px 12px", borderRadius: 10,
                        border: "1px dashed rgba(223,162,62,0.30)",
                        background: "rgba(223,162,62,0.06)",
                        fontSize: 11, color: "#DFA23E",
                      }}>
                        No microphone found.
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}

            {/* Cam Position — only show for Screen+Cam mode */}
            {mode === MODES.SCREEN_CAM && (
              <div>
                <div style={{ fontSize: 12, color: "#8C8474", marginBottom: 10, letterSpacing: "0.5px" }}>
                  CAMERA POSITION
                </div>
                <div style={{ display: "flex", gap: 8 }}>
                  {positions.map((p) => (
                    <button
                      key={p.id}
                      onClick={() => setCamPosition(p.id)}
                      style={{
                        flex: 1, padding: "10px", borderRadius: 10,
                        border: `2px solid ${camPosition === p.id ? "rgba(255,255,255,0.45)" : "rgba(255,255,255,0.08)"}`,
                        background: camPosition === p.id ? "rgba(255,255,255,0.10)" : "transparent",
                        color: camPosition === p.id ? "#F2EEE4" : "#8C8474",
                        cursor: "pointer", fontSize: 18, fontFamily: "inherit",
                        transition: "all 0.15s",
                      }}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>

          {/* Audio warning during recording */}
          {audioWarning && (isRecording || isPaused) && (
            <div style={{
              background: "rgba(223,162,62,0.12)",
              border: "1px solid rgba(223,162,62,0.30)",
              borderRadius: 12, padding: "12px 16px", marginBottom: 16,
              fontSize: 12, color: "#DFA23E", lineHeight: 1.5,
            }}>
              <strong>No tab audio detected.</strong> To capture audio from a tab, stop and re-record:
              select <strong>"Chrome Tab"</strong> (not Window) and check <strong>"Share tab audio"</strong>.
            </div>
          )}

          {/* Audio tip before recording */}
          {isIdle && screenEnabled && (
            <div style={{
              background: "rgba(31,28,23,0.04)",
              border: "1px solid #E1DCD0",
              borderRadius: 8, padding: "12px 16px", marginBottom: 16,
              fontSize: 11, color: "#6E675C", lineHeight: 1.6,
            }}>
              <strong style={{ color: "#1F1C17" }}>Tip:</strong> To capture audio from a video/tab, choose <strong>"Chrome Tab"</strong> in
              the sharing dialog and make sure <strong>"Also share tab audio"</strong> is checked.
            </div>
          )}

          {/* Recording Controls */}
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: 16 }}>
            {(isRecording || isPaused) && (
              <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 8 }}>
                <div style={{
                  width: 10, height: 10, borderRadius: "50%",
                  background: isRecording ? "#C93B2B" : "#DFA23E",
                  animation: isRecording ? "blink 1s infinite" : "none",
                  boxShadow: isRecording ? "0 0 12px rgba(201,59,43,0.6)" : "none",
                }} />
                <span style={{
                  fontSize: 32, fontWeight: 800, fontVariantNumeric: "tabular-nums",
                  letterSpacing: "2px", color: isPaused ? "#DFA23E" : "#1F1C17",
                }}>
                  {formatTime(elapsed)}
                </span>
              </div>
            )}

            <div style={{ display: "flex", gap: 12 }}>
              {isIdle && (
                <button onClick={startRecording} style={{
                  ...btnBase, padding: "18px 48px", fontSize: 16, fontWeight: 800,
                  border: "none",
                  background: "#C93B2B",
                  color: "#fff",
                  boxShadow: "0 8px 30px rgba(201,59,43,0.35)",
                  letterSpacing: "0.5px",
                }}
                  onMouseEnter={(e) => (e.target.style.transform = "scale(1.04)")}
                  onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
                >
                  Start Recording
                </button>
              )}

              {isRecording && (
                <>
                  <button onClick={pauseRecording} style={{
                    ...btnBase, padding: "14px 28px",
                    border: "2px solid rgba(223,162,62,0.40)",
                    background: "rgba(223,162,62,0.12)", color: "#DFA23E",
                  }}>
                    Pause
                  </button>
                  <button onClick={stopRecording} style={{
                    ...btnBase, padding: "14px 28px", border: "none",
                    background: "rgba(201,59,43,0.2)", color: "#C93B2B",
                  }}>
                    Stop
                  </button>
                </>
              )}

              {isPaused && (
                <>
                  <button onClick={resumeRecording} style={{
                    ...btnBase, padding: "14px 28px", border: "none",
                    background: "#C93B2B",
                    color: "#fff", boxShadow: "0 4px 20px rgba(201,59,43,0.30)",
                  }}>
                    Resume
                  </button>
                  <button onClick={stopRecording} style={{
                    ...btnBase, padding: "14px 28px", border: "none",
                    background: "rgba(201,59,43,0.2)", color: "#C93B2B",
                  }}>
                    Stop
                  </button>
                </>
              )}
            </div>

            {/* Format badge */}
            {isIdle && (
              <div style={{ fontSize: 11, color: "#6B6455", marginTop: 4 }}>
                Recording as {formatRef.current.label} &middot; {QUALITY[quality].label} &middot;{" "}
                {getCanvasSize(quality, aspect).width}×{getCanvasSize(quality, aspect).height}
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @keyframes blink {
          0%, 100% { opacity: 1; }
          50% { opacity: 0.3; }
        }
        @keyframes pulse {
          0% { transform: scale(0.5); opacity: 0; }
          50% { transform: scale(1.2); opacity: 1; }
          100% { transform: scale(1); opacity: 1; }
        }
      `}</style>
    </div>
  );
}
