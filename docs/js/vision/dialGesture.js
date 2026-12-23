/**
 * 食指旋鈕手勢辨識與連續旋轉控制器（純邏輯模組，便於單元測試與調參）
 *
 * 玩法：豎起食指、其餘三指（中指、無名指、小指）收起，像轉小旋鈕一樣輕轉手腕，
 * 根據食指相對手腕的方向角度差連續驅動聖誕樹正反旋轉。
 */

export const DIAL_SENSITIVITY_MODES = {
  easy: {
    id: 'easy',
    label: '輕鬆',
    gain: 2.35,         // 小幅轉手腕就能明顯帶動聖誕樹
    deadzoneRad: 0.012, // ~0.7°，阻擋靜止微抖同時保持高反應度
    vectorSmooth: 0.42, // 方向向量平滑係數（越高越跟手，越低越柔順）
    deltaSmooth: 0.46,  // 角度差平滑係數
    maxOutputStep: 0.42,
  },
  standard: {
    id: 'standard',
    label: '標準',
    gain: 1.65,
    deadzoneRad: 0.016, // ~0.9°
    vectorSmooth: 0.36,
    deltaSmooth: 0.38,
    maxOutputStep: 0.34,
  },
  precise: {
    id: 'precise',
    label: '精準',
    gain: 1.05,
    deadzoneRad: 0.022, // ~1.25°，靜止更穩，適合微調角度
    vectorSmooth: 0.28,
    deltaSmooth: 0.3,
    maxOutputStep: 0.24,
  },
};

export const DEFAULT_DIAL_MODE = 'easy';

/**
 * 計算兩個角度之間的最短有向差值，正確跨過 ±π 邊界（回傳範圍 [-π, π]）
 */
export function wrapAngleDelta(currentRad, previousRad) {
  let delta = currentRad - previousRad;
  while (delta > Math.PI) delta -= Math.PI * 2;
  while (delta < -Math.PI) delta += Math.PI * 2;
  return delta;
}

function dist2D(a, b) {
  return Math.hypot((a?.x ?? 0) - (b?.x ?? 0), (a?.y ?? 0) - (b?.y ?? 0));
}

function fingerStraightness(mcp, pip, tip) {
  const v1x = pip.x - mcp.x;
  const v1y = pip.y - mcp.y;
  const v2x = tip.x - pip.x;
  const v2y = tip.y - pip.y;
  const len1 = Math.hypot(v1x, v1y);
  const len2 = Math.hypot(v2x, v2y);
  if (len1 < 1e-5 || len2 < 1e-5) return 0;
  return (v1x * v2x + v1y * v2y) / (len1 * len2);
}

/**
 * 旋轉不變的「食指豎起、其餘三指收起」姿勢判斷（任何手腕旋轉角度皆準確）
 * @param {Array<{x:number, y:number}>} landmarks - 21 點手部座標
 * @param {boolean} wasDialActive - 遲滯穩定用：上一幀已是旋鈕姿勢時門檻稍寬鬆，避免轉動途中閃斷
 */
export function evaluateIndexDialPosture(landmarks, wasDialActive = false) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return { isDial: false, score: 0, angle: 0, wrist: { x: 0, y: 0 }, tip: { x: 0, y: 0 } };
  }

  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const indexPip = landmarks[6];
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];

  const palmSize = Math.max(dist2D(wrist, middleMcp), dist2D(wrist, indexMcp), 0.02);

  // 1. 食指伸直判斷（距離手腕比例 + 相對掌長 + 關節伸直度）
  const dWristIndexTip = dist2D(wrist, indexTip);
  const dWristIndexPip = dist2D(wrist, indexPip);
  const indexSpan = dist2D(indexMcp, indexTip);
  const indexStraight = fingerStraightness(indexMcp, indexPip, indexTip);

  const indexExtRatio = dWristIndexTip / Math.max(dWristIndexPip, 1e-4);
  const indexExtended = wasDialActive
    ? indexExtRatio > 1.12 && indexSpan > palmSize * 0.62 && indexStraight > 0.35
    : indexExtRatio > 1.18 && indexSpan > palmSize * 0.72 && indexStraight > 0.48;

  // 2. 其餘三指（中指、無名指、小指）收起判斷
  const otherFingers = [
    [9, 10, 12],  // 中指
    [13, 14, 16], // 無名指
    [17, 18, 20], // 小指
  ];

  let curledCount = 0;
  for (const [mcpIdx, pipIdx, tipIdx] of otherFingers) {
    const mcp = landmarks[mcpIdx];
    const pip = landmarks[pipIdx];
    const tip = landmarks[tipIdx];

    const tipToWrist = dist2D(wrist, tip);
    const pipToWrist = dist2D(wrist, pip);
    const span = dist2D(mcp, tip);
    const straight = fingerStraightness(mcp, pip, tip);

    const ratioLimit = wasDialActive ? 1.2 : 1.14;
    const spanLimit = wasDialActive ? 0.78 : 0.68;
    const straightLimit = wasDialActive ? 0.42 : 0.32;

    const isCurled =
      tipToWrist < pipToWrist * ratioLimit ||
      span < palmSize * spanLimit ||
      straight < straightLimit;

    if (isCurled) curledCount += 1;
  }

  const isDial = indexExtended && curledCount === 3;

  // 鏡像預覽座標下的「手腕 -> 食指尖」方向角：
  // 預覽畫面已水平鏡像 (x' = 1 - x)，所以 dx = (1 - tip.x) - (1 - wrist.x) = wrist.x - tip.x
  // 手指向上時 dy < 0、向右歪（順時針轉旋鈕）時 dx > 0，atan2(dy, dx) 遞增為正值
  const mirroredDx = wrist.x - indexTip.x;
  const mirroredDy = indexTip.y - wrist.y;
  const angle = Math.atan2(mirroredDy, mirroredDx);

  const score = isDial
    ? Math.min(1, 0.5 + Math.max(0, indexStraight) * 0.35 + (indexExtRatio - 1) * 0.3)
    : 0;

  return {
    isDial,
    score,
    angle,
    wrist: { x: 1 - wrist.x, y: wrist.y },
    tip: { x: 1 - indexTip.x, y: indexTip.y },
    palmSize,
  };
}

/**
 * 連續食指旋鈕控制器
 * - 雙手同時入鏡時優先選擇正在做食指旋鈕姿勢的手
 * - 自動處理換手、姿勢改變、追蹤中斷的基準重設（絕不角度跳動）
 * - 內建單位向量平滑、柔順死區防抖、單幀異常跳變防護與可調靈敏度
 */
export function createIndexDialController({
  mode = DEFAULT_DIAL_MODE,
  enterFrames = 2,
  releaseGraceFrames = 2,
  trackingGapMs = 340,
  handJumpThreshold = 0.24,
  maxRawFrameJumpRad = 1.15,
} = {}) {
  let currentMode = DIAL_SENSITIVITY_MODES[mode] ?? DIAL_SENSITIVITY_MODES[DEFAULT_DIAL_MODE];

  let isActive = false;
  let activeHandKey = null;
  let lastWristPos = null;
  let lastTimestampMs = null;

  let consecutiveDialFrames = 0;
  let missingFrames = 0;

  let smoothDirX = 0;
  let smoothDirY = 0;
  let hasSmoothDir = false;
  let prevAngle = null;
  let smoothedDelta = 0;

  function resetTrackingBaseline() {
    hasSmoothDir = false;
    prevAngle = null;
    smoothedDelta = 0;
  }

  function resetAll() {
    isActive = false;
    activeHandKey = null;
    lastWristPos = null;
    lastTimestampMs = null;
    consecutiveDialFrames = 0;
    missingFrames = 0;
    resetTrackingBaseline();
  }

  function setMode(modeId) {
    const next = DIAL_SENSITIVITY_MODES[modeId];
    if (!next) return false;
    currentMode = next;
    // 切換靈敏度時平滑歸零殘留加速度，不跳動角度
    smoothedDelta = 0;
    return true;
  }

  function getHandKey(handednessEntry, index) {
    const label = handednessEntry?.[0]?.categoryName || handednessEntry?.categoryName;
    return label ? `${label}` : `hand-${index}`;
  }

  /**
   * 餵入每一幀 MediaPipe 偵測結果，回傳這一幀應旋轉的弧度增量與狀態
   */
  function update({ landmarks = [], handedness = [], timestampMs = 0 } = {}) {
    const wasActive = isActive;

    // 1. 偵測追蹤時間中斷（例如切分頁、鏡頭卡頓或暫停過久）→ 重新建立基準
    const timeGap = lastTimestampMs !== null ? timestampMs - lastTimestampMs : 0;
    const hadTrackingInterruption = lastTimestampMs !== null && timeGap > trackingGapMs;
    if (hadTrackingInterruption) {
      resetTrackingBaseline();
      consecutiveDialFrames = 0;
    }
    lastTimestampMs = timestampMs;

    // 2. 評估畫面中所有手（最多 2 隻），優先挑選正在做食指旋鈕姿勢的手
    const candidates = landmarks.map((lm, idx) => {
      const key = getHandKey(handedness[idx], idx);
      const isSameAsActive = isActive && activeHandKey === key;
      const evalResult = evaluateIndexDialPosture(lm, isSameAsActive);
      return {
        index: idx,
        key,
        ...evalResult,
      };
    });

    const dialCandidates = candidates.filter((c) => c.isDial);

    if (dialCandidates.length === 0) {
      consecutiveDialFrames = 0;
      if (isActive) {
        missingFrames += 1;
        if (missingFrames > releaseGraceFrames) {
          // 放下手或姿勢已解除：平順釋放控制權並清空基準
          isActive = false;
          activeHandKey = null;
          lastWristPos = null;
          missingFrames = 0;
          resetTrackingBaseline();
          return {
            active: false,
            justReleased: true,
            rebased: false,
            activeHandIndex: -1,
            deltaRad: 0,
            mode: currentMode.id,
          };
        }
        // 短暫漏幀寬限內保持不亂轉、等待重新銜接
        return {
          active: true,
          justReleased: false,
          rebased: false,
          activeHandIndex: -1,
          deltaRad: 0,
          mode: currentMode.id,
        };
      }

      return {
        active: false,
        justReleased: false,
        rebased: false,
        activeHandIndex: -1,
        deltaRad: 0,
        mode: currentMode.id,
      };
    }

    missingFrames = 0;

    // 3. 雙手同時做旋鈕時，優先維持目前控制中的手避免來回切換；否則選分數最高者
    let chosen = dialCandidates.find((c) => c.key === activeHandKey) ?? null;
    if (!chosen) {
      dialCandidates.sort((a, b) => b.score - a.score);
      chosen = dialCandidates[0];
    }

    // 4. 偵測換手或手腕位置突然跳躍 → 強制重設基準避免角度暴衝
    const switchedHand = activeHandKey !== null && chosen.key !== activeHandKey;
    const wristJumped =
      lastWristPos !== null && dist2D(chosen.wrist, lastWristPos) > handJumpThreshold;

    activeHandKey = chosen.key;
    lastWristPos = chosen.wrist;

    if (switchedHand || wristJumped || hadTrackingInterruption) {
      resetTrackingBaseline();
    }

    // 5. 進場防抖（需連續 enterFrames 幀穩定維持食指旋鈕才正式啟動）
    if (!isActive) {
      consecutiveDialFrames += 1;
      // 預熱基準方向，啟動那一幀即可零跳動銜接
      smoothDirX = Math.cos(chosen.angle);
      smoothDirY = Math.sin(chosen.angle);
      hasSmoothDir = true;
      prevAngle = chosen.angle;

      if (consecutiveDialFrames < enterFrames) {
        return {
          active: false,
          justReleased: false,
          rebased: true,
          activeHandIndex: chosen.index,
          deltaRad: 0,
          mode: currentMode.id,
        };
      }

      isActive = true;
      smoothedDelta = 0;
      return {
        active: true,
        justReleased: false,
        rebased: true,
        activeHandIndex: chosen.index,
        deltaRad: 0,
        mode: currentMode.id,
      };
    }

    // 6. 方向單位向量 EMA 平滑（天然免疫 ±π 不連續跳變）
    const rawUx = Math.cos(chosen.angle);
    const rawUy = Math.sin(chosen.angle);

    if (!hasSmoothDir || prevAngle === null) {
      smoothDirX = rawUx;
      smoothDirY = rawUy;
      hasSmoothDir = true;
      prevAngle = chosen.angle;
      smoothedDelta = 0;
      return {
        active: true,
        justReleased: false,
        rebased: true,
        activeHandIndex: chosen.index,
        deltaRad: 0,
        mode: currentMode.id,
      };
    }

    // 若單幀原始角度差異常過大（偵測瞬間誤判），直接重建基準不亂甩
    const rawInstantDelta = wrapAngleDelta(chosen.angle, prevAngle);
    if (Math.abs(rawInstantDelta) > maxRawFrameJumpRad) {
      smoothDirX = rawUx;
      smoothDirY = rawUy;
      prevAngle = chosen.angle;
      smoothedDelta = 0;
      return {
        active: true,
        justReleased: false,
        rebased: true,
        activeHandIndex: chosen.index,
        deltaRad: 0,
        mode: currentMode.id,
      };
    }

    const alpha = currentMode.vectorSmooth;
    smoothDirX += (rawUx - smoothDirX) * alpha;
    smoothDirY += (rawUy - smoothDirY) * alpha;
    const smoothAngle = Math.atan2(smoothDirY, smoothDirX);

    const frameDelta = wrapAngleDelta(smoothAngle, prevAngle);
    prevAngle = smoothAngle;

    // 7. 柔順死區（靜止噪音歸零，超過死區平順起轉無階躍）
    const absDelta = Math.abs(frameDelta);
    let filteredDelta = 0;
    if (absDelta > currentMode.deadzoneRad) {
      filteredDelta = Math.sign(frameDelta) * (absDelta - currentMode.deadzoneRad);
    }

    // 8. 輸出速度平滑與增益縮放
    smoothedDelta += (filteredDelta - smoothedDelta) * currentMode.deltaSmooth;
    if (Math.abs(smoothedDelta) < 0.0005 && filteredDelta === 0) {
      smoothedDelta = 0;
    }

    let outputRad = smoothedDelta * currentMode.gain;
    if (Math.abs(outputRad) > currentMode.maxOutputStep) {
      outputRad = Math.sign(outputRad) * currentMode.maxOutputStep;
    }

    return {
      active: true,
      justReleased: wasActive && !isActive,
      rebased: switchedHand || wristJumped || hadTrackingInterruption,
      activeHandIndex: chosen.index,
      deltaRad: outputRad,
      angleRad: smoothAngle,
      mode: currentMode.id,
    };
  }

  return {
    update,
    setMode,
    getMode: () => currentMode.id,
    reset: resetAll,
  };
}

/**
 * 判斷單手形態手勢（旋轉不變，與食指旋鈕完全互斥不衝突）：
 * - 手掌張開（四指全伸直）       -> galaxy（星河）
 * - 比耶／剪刀手（食指＋中指伸直） -> peace（聖誕派對魔法：換配色＋掛驚喜裝飾）
 * - 握拳（四指全收起）           -> naidan（單手變奶蛋；雙手皆握拳則聚攏成聖誕樹）
 */
export function evaluateFormationPosture(landmarks) {
  if (!Array.isArray(landmarks) || landmarks.length < 21) {
    return { gesture: 'none' };
  }

  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const palmSize = Math.max(dist2D(wrist, middleMcp), dist2D(wrist, indexMcp), 0.02);

  const checkFinger = (mcpIdx, pipIdx, tipIdx) => {
    const mcp = landmarks[mcpIdx];
    const pip = landmarks[pipIdx];
    const tip = landmarks[tipIdx];
    const tipToWrist = dist2D(wrist, tip);
    const pipToWrist = dist2D(wrist, pip);
    const span = dist2D(mcp, tip);
    const straight = fingerStraightness(mcp, pip, tip);
    const extRatio = tipToWrist / Math.max(pipToWrist, 1e-4);

    const extended = extRatio > 1.16 && span > palmSize * 0.68 && straight > 0.45;
    const curled =
      tipToWrist < pipToWrist * 1.14 ||
      span < palmSize * 0.66 ||
      straight < 0.3;

    return { extended, curled, tipToWrist };
  };

  const index = checkFinger(5, 6, 8);
  const middle = checkFinger(9, 10, 12);
  const ring = checkFinger(13, 14, 16);
  const pinky = checkFinger(17, 18, 20);

  // 1. 手掌張開：四指同時伸直 -> 星河
  if (index.extended && middle.extended && ring.extended && pinky.extended) {
    return { gesture: 'galaxy' };
  }

  // 2. 比耶／剪刀手（✌️）：食指＋中指伸直，無名指＋小指收起 -> 聖誕派對魔法
  if (
    index.extended &&
    middle.extended &&
    ring.curled &&
    pinky.curled &&
    !ring.extended &&
    !pinky.extended
  ) {
    return { gesture: 'peace' };
  }

  // 3. 握拳：四指全收且指尖緊收於掌心附近 -> 單手奶蛋（雙手握拳則聚攏聖誕樹）
  const maxTipDist = Math.max(
    index.tipToWrist,
    middle.tipToWrist,
    ring.tipToWrist,
    pinky.tipToWrist,
  );
  if (
    index.curled &&
    middle.curled &&
    ring.curled &&
    pinky.curled &&
    !index.extended &&
    !middle.extended &&
    maxTipDist < palmSize * 1.42
  ) {
    return { gesture: 'naidan' };
  }

  return { gesture: 'none' };
}

/**
 * 判斷「雙手比拳頭 ✊✊」手勢（兩隻手同時握拳 -> 聚攏聖誕樹）
 */
export function evaluateTwoHandFist(landmarksList) {
  if (!Array.isArray(landmarksList) || landmarksList.length < 2) {
    return false;
  }
  let fistCount = 0;
  for (let i = 0; i < landmarksList.length; i += 1) {
    if (evaluateFormationPosture(landmarksList[i]).gesture === 'naidan') {
      fistCount += 1;
    }
  }
  return fistCount >= 2;
}

/**
 * 判斷「雙手比愛心 🫶」手勢（兩隻手的食指尖相靠形成上方愛心弧、大拇指尖在下方相靠成尖端）
 */
export function evaluateTwoHandHeart(landmarksList) {
  if (!Array.isArray(landmarksList) || landmarksList.length < 2) {
    return false;
  }

  const handA = landmarksList[0];
  const handB = landmarksList[1];
  if (!Array.isArray(handA) || handA.length < 21 || !Array.isArray(handB) || handB.length < 21) {
    return false;
  }

  const palmA = Math.max(dist2D(handA[0], handA[9]), dist2D(handA[0], handA[5]), 0.02);
  const palmB = Math.max(dist2D(handB[0], handB[9]), dist2D(handB[0], handB[5]), 0.02);
  const avgPalm = (palmA + palmB) * 0.5;

  // 兩手食指尖靠攏（或中指尖靠近），兩手拇指尖也在下方靠攏
  const indexTipDist = dist2D(handA[8], handB[8]);
  const thumbTipDist = dist2D(handA[4], handB[4]);

  const indexClose = indexTipDist < avgPalm * 1.18;
  const thumbClose = thumbTipDist < avgPalm * 1.18;

  // 大拇指尖位於食指尖下方（符合愛心尖端朝下的自然造型）
  const avgIndexY = (handA[8].y + handB[8].y) * 0.5;
  const avgThumbY = (handA[4].y + handB[4].y) * 0.5;
  const heartVerticalOrder = avgThumbY > avgIndexY + avgPalm * 0.12;

  // 兩隻手腕左右拉開形成愛心兩側，避免兩手單純疊在一起誤觸
  const wristSpreadX = Math.abs(handA[0].x - handB[0].x);
  const wristsSeparated = wristSpreadX > avgPalm * 0.6;

  return indexClose && thumbClose && heartVerticalOrder && wristsSeparated;
}

/**
 * 形態手勢防抖控制器：
 * - 雙手比愛心 (heart) > 雙手握拳聚攏聖誕樹 (tree) > 比耶派對魔法 (peace) > 張掌星河 (galaxy) > 單手握拳奶蛋 (naidan)
 * - 若目前處於「奶蛋 (naidan)」狀態，使用者從拳頭變成任何其他手勢（場內有手且沒有任何拳頭），自動觸發奶蛋碎裂 (shatter)！
 */
export function createFormationGestureController({
  holdFrames = 3,
  cooldownMs = 700,
} = {}) {
  let pendingGesture = 'none';
  let holdCount = 0;
  let lastTriggeredGesture = 'none';
  let lastTriggerAt = -Infinity;
  let nonFistFrames = 0;

  function reset() {
    pendingGesture = 'none';
    holdCount = 0;
    lastTriggeredGesture = 'none';
    lastTriggerAt = -Infinity;
    nonFistFrames = 0;
  }

  function update({ landmarks = [], timestampMs = 0, currentFormation = 'tree' } = {}) {
    let detected = 'none';
    let handIndex = -1;
    let fistCount = 0;

    for (let i = 0; i < landmarks.length; i += 1) {
      if (evaluateFormationPosture(landmarks[i]).gesture === 'naidan') {
        fistCount += 1;
      }
    }

    // 1. 優先偵測雙手手勢：雙手比愛心 > 雙手握拳聚攏聖誕樹
    if (evaluateTwoHandHeart(landmarks)) {
      detected = 'heart';
      handIndex = 0;
    } else if (fistCount >= 2) {
      detected = 'tree';
      handIndex = 0;
    } else {
      const priority = { peace: 3, galaxy: 2, naidan: 1, none: 0 };
      for (let i = 0; i < landmarks.length; i += 1) {
        const res = evaluateFormationPosture(landmarks[i]);
        if (priority[res.gesture] > priority[detected]) {
          detected = res.gesture;
          handIndex = i;
        }
      }
    }

    // 2. 若目前正處於奶蛋狀態，且畫面有手但已不再握拳（從拳頭鬆開或改成食指等其他手勢）→ 奶蛋碎掉！
    if (currentFormation === 'naidan' && landmarks.length > 0 && fistCount === 0 && detected === 'none') {
      nonFistFrames += 1;
      pendingGesture = 'none';
      holdCount = 0;
      if (nonFistFrames >= holdFrames && timestampMs - lastTriggerAt >= cooldownMs) {
        nonFistFrames = 0;
        lastTriggeredGesture = 'shatter';
        lastTriggerAt = timestampMs;
        return { triggered: 'shatter', heldGesture: 'shatter', handIndex: 0 };
      }
      return { triggered: null, heldGesture: 'none', handIndex: -1 };
    }
    nonFistFrames = 0;

    if (detected === 'none') {
      pendingGesture = 'none';
      holdCount = 0;
      lastTriggeredGesture = 'none';
      return { triggered: null, heldGesture: 'none', handIndex: -1 };
    }

    if (detected === pendingGesture) {
      holdCount += 1;
    } else {
      pendingGesture = detected;
      holdCount = 1;
    }

    const canTrigger =
      holdCount >= holdFrames &&
      detected !== lastTriggeredGesture &&
      timestampMs - lastTriggerAt >= cooldownMs;

    if (canTrigger) {
      lastTriggeredGesture = detected;
      lastTriggerAt = timestampMs;
      return { triggered: detected, heldGesture: detected, handIndex };
    }

    return { triggered: null, heldGesture: detected, handIndex };
  }

  return { update, reset };
}

/**
 * 雙手召喚聖誕樹儀式控制器：
 * 一隻手「手掌張開」＋ 另一隻手「食指豎起並輕轉手腕」，兩項同時達成即召喚出 3D 聖誕樹！
 */
export function createSummonRitualController({
  requiredTurnRad = 0.36, // 約 20° 輕轉手腕即可輕鬆召喚
  deadzoneRad = 0.018,
  maxFrameJumpRad = 1.0,
  graceFrames = 5,
} = {}) {
  let isSummoned = false;
  let accumulatedTurn = 0;
  let prevDialAngle = null;
  let missedFrames = 0;

  function reset() {
    isSummoned = false;
    accumulatedTurn = 0;
    prevDialAngle = null;
    missedFrames = 0;
  }

  function markSummoned() {
    isSummoned = true;
    accumulatedTurn = requiredTurnRad;
    prevDialAngle = null;
    missedFrames = 0;
  }

  function update({ landmarks = [] } = {}) {
    if (isSummoned) {
      return {
        summoned: true,
        justSummoned: false,
        hasOpenPalm: false,
        hasIndexDial: false,
        progress: 1,
        dialHandIndex: -1,
      };
    }

    let openPalmIndex = -1;
    let dialEval = null;
    let dialHandIndex = -1;

    // 掃描畫面中的所有手（不限左右手，任一隻張掌＋另一隻食指旋鈕皆成立）
    for (let i = 0; i < landmarks.length; i += 1) {
      const lm = landmarks[i];
      if (openPalmIndex === -1 && evaluateFormationPosture(lm).gesture === 'galaxy') {
        openPalmIndex = i;
        continue;
      }
      if (dialHandIndex === -1) {
        const res = evaluateIndexDialPosture(lm, prevDialAngle !== null);
        if (res.isDial) {
          dialEval = res;
          dialHandIndex = i;
        }
      }
    }

    // 若第 1 隻被當作 dial，再檢查剩餘的手是否有張掌
    if (openPalmIndex === -1 && dialHandIndex !== -1) {
      for (let i = 0; i < landmarks.length; i += 1) {
        if (i === dialHandIndex) continue;
        if (evaluateFormationPosture(landmarks[i]).gesture === 'galaxy') {
          openPalmIndex = i;
          break;
        }
      }
    }

    const hasOpenPalm = openPalmIndex !== -1;
    const hasIndexDial = dialHandIndex !== -1 && dialEval !== null;
    const bothReady = hasOpenPalm && hasIndexDial;

    if (!bothReady) {
      missedFrames += 1;
      prevDialAngle = null;
      if (missedFrames > graceFrames) {
        accumulatedTurn = Math.max(0, accumulatedTurn - 0.04);
      }
      return {
        summoned: false,
        justSummoned: false,
        hasOpenPalm,
        hasIndexDial,
        progress: Math.min(1, accumulatedTurn / requiredTurnRad),
        dialHandIndex,
      };
    }

    missedFrames = 0;

    if (prevDialAngle === null) {
      prevDialAngle = dialEval.angle;
      return {
        summoned: false,
        justSummoned: false,
        hasOpenPalm: true,
        hasIndexDial: true,
        progress: Math.min(1, accumulatedTurn / requiredTurnRad),
        dialHandIndex,
      };
    }

    const delta = wrapAngleDelta(dialEval.angle, prevDialAngle);
    prevDialAngle = dialEval.angle;

    const absDelta = Math.abs(delta);
    if (absDelta > deadzoneRad && absDelta < maxFrameJumpRad) {
      accumulatedTurn += absDelta - deadzoneRad;
    }

    const progress = Math.min(1, accumulatedTurn / requiredTurnRad);
    if (accumulatedTurn >= requiredTurnRad) {
      isSummoned = true;
      return {
        summoned: true,
        justSummoned: true,
        hasOpenPalm: true,
        hasIndexDial: true,
        progress: 1,
        dialHandIndex,
      };
    }

    return {
      summoned: false,
      justSummoned: false,
      hasOpenPalm: true,
      hasIndexDial: true,
      progress,
      dialHandIndex,
    };
  }

  return {
    update,
    reset,
    markSummoned,
    isSummoned: () => isSummoned,
  };
}
