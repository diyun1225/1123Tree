import { GDG_COLORS, MEDIAPIPE_CONFIG } from '../config.js';

/**
 * MediaPipe 21 點手部骨架連線
 */
const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],       // 大拇指
  [0, 5], [5, 6], [6, 7], [7, 8],       // 食指
  [5, 9], [9, 10], [10, 11], [11, 12],  // 中指
  [9, 13], [13, 14], [14, 15], [15, 16],// 無名指
  [13, 17], [0, 17], [17, 18], [18, 19], [19, 20], // 小指與掌緣
];

const FINGERTIP_INDICES = new Set([4, 8, 12, 16, 20]);

/**
 * 依據關節索引回傳 GDG 四色（拇指藍、食指紅、中指黃、無名指與小指綠）
 */
function getJointColor(index) {
  if (index <= 4) return GDG_COLORS.blue;
  if (index <= 8) return GDG_COLORS.red;
  if (index <= 12) return GDG_COLORS.yellow;
  return GDG_COLORS.green;
}

/**
 * 將 MediaPipe 正規化座標 (0..1) 精準對應至「鏡像 + object-fit: cover 裁切」後的預覽畫布座標
 * 無論視訊來源是 16:9、4:3 或手機直式長寬比，指尖光點皆與使用者看到的鏡像位置完全重合
 */
function mapLandmarkToCoverMirror(landmark, videoW, videoH, boxW, boxH) {
  if (!videoW || !videoH || !boxW || !boxH) {
    return { x: (1 - landmark.x) * boxW, y: landmark.y * boxH };
  }

  const videoAspect = videoW / videoH;
  const boxAspect = boxW / boxH;

  let renderW;
  let renderH;
  let offsetX = 0;
  let offsetY = 0;

  if (videoAspect > boxAspect) {
    // 視訊較寬：高度貼齊，左右等量裁切
    renderH = boxH;
    renderW = boxH * videoAspect;
    offsetX = (renderW - boxW) / 2;
  } else {
    // 視訊較高：寬度貼齊，上下等量裁切
    renderW = boxW;
    renderH = boxW / videoAspect;
    offsetY = (renderH - boxH) / 2;
  }

  // 水平鏡像：(1 - landmark.x) 對應 CSS scaleX(-1)
  const x = (1 - landmark.x) * renderW - offsetX;
  const y = landmark.y * renderH - offsetY;
  return { x, y };
}

/**
 * 將攝影機錯誤轉成清楚易懂的繁體中文提示
 */
function formatCameraError(error) {
  const name = error?.name || '';
  if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
    return '攝影機權限被拒絕，請在瀏覽器網址列允許鏡頭存取後再試一次。';
  }
  if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
    return '找不到可用的攝影機裝置，請確認鏡頭已連接並正常運作。';
  }
  if (name === 'NotReadableError' || name === 'TrackStartError') {
    return '攝影機正被其他應用程式使用中，請先關閉其他視訊軟體後重試。';
  }
  if (name === 'OverconstrainedError') {
    return '攝影機不支援請求的解析度設定，請再試一次。';
  }
  return '無法開啟攝影機，請確認權限與裝置狀態後重試。';
}

/**
 * MediaPipe Tasks Vision Hand Landmarker 控制器
 * - 按鈕點擊才請求攝影機權限與載入模型
 * - GPU 失敗時自動退回 CPU
 * - 單一防重入迴圈 + 辨識降頻（避免拖慢 3D 聖誕樹）
 * - 影像只在瀏覽器本機處理，不上傳任何影像資料
 */
export function createHandTracker({
  videoEl,
  canvasEl,
  detectIntervalMs = 50,
  onStatusChange,
  onHandsResult,
  onStop,
}) {
  const ctx = canvasEl?.getContext('2d') ?? null;

  let handLandmarker = null;
  let activeDelegate = null;
  let mediaStream = null;
  let rafId = 0;
  let isActive = false;
  let isLoading = false;
  let sessionToken = 0;
  let lastDetectAt = 0;
  let lastTimestampMs = 0;
  let lastVideoTime = -1;
  let lastHandCount = -1;

  function notifyStatus(status) {
    onStatusChange?.(status);
  }

  function clearOverlay() {
    if (!canvasEl || !ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvasEl.width, canvasEl.height);
  }

  function syncOverlayResolution() {
    if (!canvasEl || !ctx) return { boxW: 0, boxH: 0 };
    const rect = canvasEl.getBoundingClientRect();
    const boxW = Math.max(Math.round(rect.width), 1);
    const boxH = Math.max(Math.round(rect.height), 1);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const targetW = Math.round(boxW * dpr);
    const targetH = Math.round(boxH * dpr);

    if (canvasEl.width !== targetW || canvasEl.height !== targetH) {
      canvasEl.width = targetW;
      canvasEl.height = targetH;
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    return { boxW, boxH };
  }

  /**
   * 繪製雙手骨架、GDG 四色關節點與指尖發光光點；若某隻手正在進行食指旋鈕，加上粉金旋鈕指示光環
   */
  function drawLandmarks(landmarksList, activeDialHandIndex = -1) {
    if (!canvasEl || !ctx || !videoEl) return;
    const { boxW, boxH } = syncOverlayResolution();
    ctx.clearRect(0, 0, boxW, boxH);

    if (!landmarksList || landmarksList.length === 0) return;

    const videoW = videoEl.videoWidth;
    const videoH = videoEl.videoHeight;

    landmarksList.forEach((handLandmarks, handIdx) => {
      const pts = handLandmarks.map((lm) =>
        mapLandmarkToCoverMirror(lm, videoW, videoH, boxW, boxH),
      );
      const isDialHand = handIdx === activeDialHandIndex;

      // 1. 骨架連線
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';

      ctx.strokeStyle = isDialHand ? 'rgba(232, 53, 130, 0.55)' : 'rgba(15, 41, 74, 0.42)';
      ctx.lineWidth = isDialHand ? 4.8 : 4.0;
      ctx.beginPath();
      for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
        const a = pts[startIdx];
        const b = pts[endIdx];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();

      ctx.strokeStyle = isDialHand ? 'rgba(255, 240, 248, 0.96)' : 'rgba(255, 255, 255, 0.88)';
      ctx.lineWidth = 2.1;
      ctx.beginPath();
      for (const [startIdx, endIdx] of HAND_CONNECTIONS) {
        const a = pts[startIdx];
        const b = pts[endIdx];
        ctx.moveTo(a.x, a.y);
        ctx.lineTo(b.x, b.y);
      }
      ctx.stroke();

      // 若為正在控制的食指旋鈕手：畫出手腕到食指尖的旋鈕方向線與亮環
      if (isDialHand && pts[0] && pts[8]) {
        ctx.save();
        ctx.setLineDash([4, 4]);
        ctx.strokeStyle = '#ff4f97';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(pts[0].x, pts[0].y);
        ctx.lineTo(pts[8].x, pts[8].y);
        ctx.stroke();
        ctx.setLineDash([]);

        ctx.strokeStyle = 'rgba(255, 79, 151, 0.85)';
        ctx.lineWidth = 2.2;
        ctx.beginPath();
        ctx.arc(pts[8].x, pts[8].y, 13, 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 2. 四色關節點與指尖光點
      for (let i = 0; i < pts.length; i += 1) {
        const pt = pts[i];
        const color = getJointColor(i);
        const isTip = FINGERTIP_INDICES.has(i);

        if (isTip) {
          const haloR = isDialHand && i === 8 ? 16 : 12;
          const glow = ctx.createRadialGradient(pt.x, pt.y, 1, pt.x, pt.y, haloR);
          glow.addColorStop(0, '#ffffff');
          glow.addColorStop(0.38, isDialHand && i === 8 ? '#ff4f97' : color);
          glow.addColorStop(1, 'rgba(255, 255, 255, 0)');
          ctx.fillStyle = glow;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, haloR, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = isDialHand && i === 8 ? '#ff4f97' : color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, isDialHand && i === 8 ? 5.2 : 4.4, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = '#ffffff';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.0, 0, Math.PI * 2);
          ctx.fill();
        } else {
          ctx.fillStyle = 'rgba(255, 255, 255, 0.9)';
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 3.6, 0, Math.PI * 2);
          ctx.fill();

          ctx.fillStyle = color;
          ctx.beginPath();
          ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2);
          ctx.fill();
        }
      }
    });
  }

  /**
   * 延遲初始化 HandLandmarker（先嘗試 GPU，失敗自動改用 CPU）
   */
  async function ensureLandmarker() {
    if (handLandmarker) return handLandmarker;

    let visionModule;
    try {
      visionModule = await import('@mediapipe/tasks-vision');
    } catch (err) {
      console.error('MediaPipe 套件載入失敗：', err);
      throw new Error('MODEL_LOAD_FAILED');
    }

    const { FilesetResolver, HandLandmarker } = visionModule;

    let fileset;
    try {
      fileset = await FilesetResolver.forVisionTasks(MEDIAPIPE_CONFIG.wasmBasePath);
    } catch (err) {
      console.error('MediaPipe WASM 載入失敗：', err);
      throw new Error('MODEL_LOAD_FAILED');
    }

    const commonOptions = {
      runningMode: 'VIDEO',
      numHands: MEDIAPIPE_CONFIG.maxHands,
      minHandDetectionConfidence: 0.5,
      minHandPresenceConfidence: 0.5,
      minTrackingConfidence: 0.5,
    };

    try {
      handLandmarker = await HandLandmarker.createFromOptions(fileset, {
        ...commonOptions,
        baseOptions: {
          modelAssetPath: MEDIAPIPE_CONFIG.handModelUrl,
          delegate: 'GPU',
        },
      });
      activeDelegate = 'GPU';
      return handLandmarker;
    } catch (gpuErr) {
      console.warn('HandLandmarker GPU 初始化失敗，改用 CPU 備援：', gpuErr);
      try {
        handLandmarker = await HandLandmarker.createFromOptions(fileset, {
          ...commonOptions,
          baseOptions: {
            modelAssetPath: MEDIAPIPE_CONFIG.handModelUrl,
            delegate: 'CPU',
          },
        });
        activeDelegate = 'CPU';
        return handLandmarker;
      } catch (cpuErr) {
        console.error('HandLandmarker CPU 初始化亦失敗：', cpuErr);
        throw new Error('MODEL_LOAD_FAILED');
      }
    }
  }

  function stopTracks(stream) {
    if (!stream) return;
    stream.getTracks().forEach((track) => {
      try {
        track.stop();
      } catch {
        // 忽略已停止的軌道
      }
    });
  }

  function cancelLoop() {
    if (rafId) {
      window.cancelAnimationFrame(rafId);
      rafId = 0;
    }
  }

  /**
   * 關閉攝影機、停止所有影像軌道並終止辨識迴圈
   */
  function stop({ silent = false } = {}) {
    sessionToken += 1;
    cancelLoop();
    isActive = false;
    isLoading = false;
    lastHandCount = -1;
    lastVideoTime = -1;

    stopTracks(mediaStream);
    mediaStream = null;

    if (videoEl) {
      videoEl.pause();
      videoEl.srcObject = null;
    }
    clearOverlay();
    onStop?.();

    if (!silent) {
      notifyStatus({
        state: 'idle',
        badge: '未啟用攝影機',
        message: '點擊「開啟手勢魔法」啟動本機鏡像鏡頭預覽。',
        error: '',
        handCount: 0,
        delegate: activeDelegate,
      });
    }
  }

  /**
   * 單一防重入辨識迴圈（依 detectIntervalMs 降頻避免拖慢 3D 聖誕樹）
   */
  function startDetectionLoop(token) {
    cancelLoop();
    lastDetectAt = 0;
    lastVideoTime = -1;

    const tick = (now) => {
      // 若工作階段已被關閉或重啟，立刻結束舊迴圈，絕不產生多個辨識迴圈
      if (token !== sessionToken || !isActive) {
        rafId = 0;
        return;
      }

      rafId = window.requestAnimationFrame(tick);

      if (document.hidden || !videoEl || !handLandmarker) return;
      if (videoEl.readyState < 2 || videoEl.videoWidth === 0) return;

      // 控制辨識頻率，並跳過重複影格
      if (now - lastDetectAt < detectIntervalMs) return;
      if (videoEl.currentTime === lastVideoTime) return;

      lastDetectAt = now;
      lastVideoTime = videoEl.currentTime;
      const timestampMs = Math.max(Math.round(now), lastTimestampMs + 1);
      lastTimestampMs = timestampMs;

      try {
        const result = handLandmarker.detectForVideo(videoEl, timestampMs);
        const hands = result?.landmarks ?? [];
        const handedness = result?.handedness ?? [];

        const dialOutcome = onHandsResult?.({
          landmarks: hands,
          handedness,
          timestampMs,
        });
        const activeDialHandIndex = dialOutcome?.active ? dialOutcome.activeHandIndex : -1;
        drawLandmarks(hands, activeDialHandIndex);

        const handCount = hands.length;
        const summonState = dialOutcome?.summonState;
        const formationActive = dialOutcome?.formationGesture;
        const statusKey = summonState?.waiting
          ? `summon-${summonState.hasOpenPalm ? 1 : 0}-${summonState.hasIndexDial ? 1 : 0}-${handCount}`
          : formationActive
            ? `form-${formationActive}-${handCount}`
            : dialOutcome?.active
              ? `dial-${handCount}`
              : `count-${handCount}`;
        if (statusKey !== lastHandCount) {
          lastHandCount = statusKey;
          if (summonState?.waiting) {
            const readyText =
              summonState.hasOpenPalm && summonState.hasIndexDial
                ? '雙手到位！輕轉食指手腕即可召喚聖誕樹 ✨'
                : summonState.hasOpenPalm
                  ? '已偵測到張開手掌，請另一隻手豎起食指並輕轉手腕！'
                  : summonState.hasIndexDial
                    ? '已偵測到豎起食指，請另一隻手張開手掌！'
                    : '請一隻手張開手掌、另一隻手豎起食指輕轉手腕召喚聖誕樹！';
            notifyStatus({
              state: handCount > 0 ? 'detected' : 'no_hand',
              badge: summonState.hasOpenPalm && summonState.hasIndexDial ? '轉腕召喚中 ✨' : '等待召喚 🎄',
              message: readyText,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (formationActive === 'heart') {
            notifyStatus({
              state: 'detected',
              badge: '雙手愛心 💖',
              message: `偵測到雙手比愛心（${activeDelegate}）— 聖誕樹變形為立體粉紅 ASCII 愛心！`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (formationActive === 'tree') {
            notifyStatus({
              state: 'detected',
              badge: '雙手聚攏 🎄',
              message: `偵測到雙手握拳（${activeDelegate}）— 粒子聚攏回立體 ASCII 聖誕樹！`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (formationActive === 'peace') {
            notifyStatus({
              state: 'detected',
              badge: '比耶派對 ✌️',
              message: `偵測到比耶手勢（${activeDelegate}）— 換配色＋掛驚喜裝飾＋灑下派對星塵！`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (formationActive === 'shatter') {
            notifyStatus({
              state: 'detected',
              badge: '奶蛋碎掉了 💥',
              message: `偵測到拳頭變化（${activeDelegate}）— 奶蛋碎裂爆漿散成星河！`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (formationActive === 'galaxy') {
            notifyStatus({
              state: 'detected',
              badge: '星河散開 ✨',
              message: `偵測到手掌張開（${activeDelegate}）— 粒子平滑散開成星河！`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (formationActive === 'naidan') {
            notifyStatus({
              state: 'detected',
              badge: '單手奶蛋 🥚',
              message: `偵測到單手握拳（${activeDelegate}）— 變成 3D ASCII 奶蛋（換手勢就會碎掉）！`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else if (dialOutcome?.active) {
            notifyStatus({
              state: 'detected',
              badge: '旋鈕旋轉中',
              message: `食指旋鈕啟動中（${activeDelegate}）— 輕轉手腕控制正反旋轉，放下手即平順停下。`,
              error: '',
              handCount,
              dialActive: true,
              delegate: activeDelegate,
            });
          } else if (handCount > 0) {
            notifyStatus({
              state: 'detected',
              badge: `偵測到手（${handCount} 隻）`,
              message: `食指旋轉｜張掌星河｜握拳變奶蛋｜雙手比愛心（${activeDelegate}）。`,
              error: '',
              handCount,
              dialActive: false,
              delegate: activeDelegate,
            });
          } else {
            notifyStatus({
              state: 'no_hand',
              badge: '尚未看到手',
              message: `鏡頭運作中（${activeDelegate}），請舉手「食指豎起，輕轉手腕」。`,
              error: '',
              handCount: 0,
              dialActive: false,
              delegate: activeDelegate,
            });
          }
        }
      } catch (err) {
        console.warn('手部影格辨識略過：', err);
      }
    };

    rafId = window.requestAnimationFrame(tick);
  }

  /**
   * 按下「開啟手勢魔法」後啟動攝影機與手部辨識
   */
  async function start() {
    if (isLoading || isActive) return;

    // 先確保任何殘留狀態清空
    stop({ silent: true });
    const myToken = sessionToken;
    isLoading = true;

    // 1. 檢查安全環境（HTTPS 或 localhost）
    if (!window.isSecureContext || !navigator.mediaDevices?.getUserMedia) {
      isLoading = false;
      notifyStatus({
        state: 'error',
        badge: '無法啟動鏡頭',
        message: '',
        error: '攝影機需要 HTTPS 或 localhost 環境，請勿直接用 file:// 開啟網站。',
        handCount: 0,
        delegate: null,
      });
      return;
    }

    notifyStatus({
      state: 'loading',
      badge: '載入中',
      message: '正在請求攝影機權限並載入手部辨識模型…',
      error: '',
      handCount: 0,
      delegate: null,
    });

    // 2. 請求攝影機權限（僅在本機預覽與推論）
    let stream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'user',
          width: { ideal: 640 },
          height: { ideal: 480 },
        },
        audio: false,
      });
    } catch (camErr) {
      if (myToken !== sessionToken) return;
      isLoading = false;
      notifyStatus({
        state: 'error',
        badge: '鏡頭權限失敗',
        message: '',
        error: formatCameraError(camErr),
        handCount: 0,
        delegate: null,
      });
      return;
    }

    // 若使用者在等待權限期間就按下關閉，立刻釋放所有影像軌道
    if (myToken !== sessionToken) {
      stopTracks(stream);
      return;
    }

    mediaStream = stream;
    if (videoEl) {
      videoEl.srcObject = stream;
      try {
        await videoEl.play();
      } catch {
        // 部分瀏覽器需要 metadata 就緒後自動播放
      }
    }

    notifyStatus({
      state: 'loading',
      badge: '載入模型中',
      message: '鏡頭已就緒，正在初始化 MediaPipe 手部模型（優先嘗試 GPU）…',
      error: '',
      handCount: 0,
      delegate: null,
    });

    // 3. 載入 MediaPipe Hand Landmarker（GPU -> CPU 自動備援）
    try {
      await ensureLandmarker();
    } catch (modelErr) {
      if (myToken !== sessionToken) return;
      stop({ silent: true });
      notifyStatus({
        state: 'error',
        badge: '模型載入失敗',
        message: '',
        error:
          modelErr?.message === 'MODEL_LOAD_FAILED'
            ? '無法下載或初始化手部辨識模型，請確認網路連線後重試。'
            : '手部辨識初始化發生錯誤，請稍後再試。',
        handCount: 0,
        delegate: null,
      });
      return;
    }

    if (myToken !== sessionToken) {
      stop({ silent: true });
      return;
    }

    isLoading = false;
    isActive = true;
    lastHandCount = -1;

    notifyStatus({
      state: 'no_hand',
      badge: '尚未看到手',
      message: `鏡頭運作中（${activeDelegate} 本機處理），請將單手或雙手舉到鏡頭前。`,
      error: '',
      handCount: 0,
      delegate: activeDelegate,
    });

    startDetectionLoop(myToken);
  }

  function toggle() {
    if (isActive || isLoading) {
      stop();
    } else {
      start();
    }
  }

  const onPageHide = () => {
    if (isActive || isLoading) {
      stop({ silent: true });
    }
  };
  window.addEventListener('pagehide', onPageHide);

  return {
    start,
    stop,
    toggle,
    isRunning() {
      return isActive || isLoading;
    },
    destroy() {
      stop({ silent: true });
      window.removeEventListener('pagehide', onPageHide);
      handLandmarker?.close?.();
      handLandmarker = null;
    },
  };
}
