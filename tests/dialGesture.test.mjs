import test from 'node:test';
import assert from 'node:assert/strict';
import {
  wrapAngleDelta,
  evaluateIndexDialPosture,
  createIndexDialController,
  evaluateFormationPosture,
  evaluateTwoHandFist,
  evaluateTwoHandHeart,
  createFormationGestureController,
  createSummonRitualController,
  DIAL_SENSITIVITY_MODES,
  DEFAULT_DIAL_MODE,
} from '../docs/js/vision/dialGesture.js';

/**
 * 產生合成 21 點手部座標（以手腕為原點，沿給定鏡像角度旋轉，用於測試各角度與姿勢）
 * angleMirroredRad: 預覽鏡像座標下的方向角（-π/2 為正上方，0 為正右方，π 為正左方）
 */
function makeSyntheticHand({
  wristMirroredX = 0.5,
  wristY = 0.65,
  angleMirroredRad = -Math.PI / 2,
  indexExtended = true,
  middleExtended = null,
  otherFingersCurled = true,
  scale = 0.14,
} = {}) {
  const cos = Math.cos(angleMirroredRad);
  const sin = Math.sin(angleMirroredRad);
  const perpX = -sin;
  const perpY = cos;

  const toRaw = (localForward, localSide) => {
    const mx = wristMirroredX + cos * localForward * scale + perpX * localSide * scale;
    const my = wristY + sin * localForward * scale + perpY * localSide * scale;
    return { x: 1 - mx, y: my, z: 0 };
  };

  const lm = new Array(21);
  lm[0] = toRaw(0, 0);
  lm[1] = toRaw(0.25, -0.35);
  lm[2] = toRaw(0.48, -0.45);
  lm[3] = toRaw(0.65, -0.35);
  lm[4] = toRaw(0.75, -0.2);

  lm[5] = toRaw(0.95, -0.22);
  lm[6] = toRaw(1.38, -0.22);
  lm[7] = indexExtended ? toRaw(1.72, -0.22) : toRaw(1.15, -0.18);
  lm[8] = indexExtended ? toRaw(2.05, -0.22) : toRaw(0.92, -0.14);

  const specs = [
    { base: 9, side: 0.0, isMid: true },
    { base: 13, side: 0.22, isMid: false },
    { base: 17, side: 0.42, isMid: false },
  ];
  for (const { base, side, isMid } of specs) {
    const ext = isMid && middleExtended !== null ? middleExtended : !otherFingersCurled;
    lm[base] = toRaw(0.95, side);
    lm[base + 1] = toRaw(1.32, side);
    if (!ext) {
      lm[base + 2] = toRaw(1.02, side);
      lm[base + 3] = toRaw(0.78, side);
    } else {
      lm[base + 2] = toRaw(1.66, side);
      lm[base + 3] = toRaw(1.98, side);
    }
  }
  return lm;
}

test('wrapAngleDelta 正確處理跨過 +π 與 -π 邊界而不跳變', () => {
  const cwAcrossPi = wrapAngleDelta(-Math.PI + 0.05, Math.PI - 0.05);
  assert.ok(Math.abs(cwAcrossPi - 0.1) < 1e-6, `Expected +0.1, got ${cwAcrossPi}`);

  const ccwAcrossPi = wrapAngleDelta(Math.PI - 0.05, -Math.PI + 0.05);
  assert.ok(Math.abs(ccwAcrossPi + 0.1) < 1e-6, `Expected -0.1, got ${ccwAcrossPi}`);

  const normal = wrapAngleDelta(-1.2, -1.5);
  assert.ok(Math.abs(normal - 0.3) < 1e-6);
});

test('食指旋鈕姿勢辨識具旋轉不變性，且排除張開手掌與握拳', () => {
  const testAngles = [-Math.PI / 2, -0.4, 0.2, Math.PI - 0.1, -Math.PI + 0.1];
  for (const a of testAngles) {
    const dialHand = makeSyntheticHand({ angleMirroredRad: a, indexExtended: true, otherFingersCurled: true });
    const res = evaluateIndexDialPosture(dialHand);
    assert.equal(res.isDial, true, `角度 ${a.toFixed(2)} 應被識別為食指旋鈕`);
  }

  const openPalm = makeSyntheticHand({ indexExtended: true, otherFingersCurled: false });
  assert.equal(evaluateIndexDialPosture(openPalm).isDial, false, '五指張開不應觸發旋鈕');

  const fist = makeSyntheticHand({ indexExtended: false, otherFingersCurled: true });
  assert.equal(evaluateIndexDialPosture(fist).isDial, false, '握拳不應觸發旋鈕');
});

test('小幅轉動手腕即可連續正反旋轉，不需畫完整圓圈，且跨 ±π 方向正確', () => {
  const ctrl = createIndexDialController({ mode: 'easy' });
  let t = 0;

  // 進場穩定 2 幀（從接近 +π 開始測試跨界）
  let angle = Math.PI - 0.06;
  ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: angle })], handedness: [[{ categoryName: 'Right' }]], timestampMs: (t += 50) });
  const entered = ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: angle })], handedness: [[{ categoryName: 'Right' }]], timestampMs: (t += 50) });
  assert.equal(entered.active, true);
  assert.equal(entered.deltaRad, 0, '剛啟動建立基準時不應跳動');

  // 連續順時針小幅轉動並跨過 +π -> -π
  let totalClockwise = 0;
  for (let step = 0; step < 5; step += 1) {
    angle += 0.05;
    if (angle > Math.PI) angle -= Math.PI * 2;
    const out = ctrl.update({
      landmarks: [makeSyntheticHand({ angleMirroredRad: angle })],
      handedness: [[{ categoryName: 'Right' }]],
      timestampMs: (t += 50),
    });
    assert.equal(out.active, true);
    assert.ok(out.deltaRad >= 0, `跨 ±π 順時針應持續為正，第 ${step} 步得到 ${out.deltaRad}`);
    totalClockwise += out.deltaRad;
  }
  assert.ok(totalClockwise > 0.15, `小幅順時針轉動應有明顯正旋轉回饋，實際 ${totalClockwise}`);

  // 反向逆時針微轉（跨回 -π -> +π）
  let totalCcw = 0;
  for (let step = 0; step < 5; step += 1) {
    angle -= 0.06;
    if (angle < -Math.PI) angle += Math.PI * 2;
    const out = ctrl.update({
      landmarks: [makeSyntheticHand({ angleMirroredRad: angle })],
      handedness: [[{ categoryName: 'Right' }]],
      timestampMs: (t += 50),
    });
    totalCcw += out.deltaRad;
  }
  assert.ok(totalCcw < -0.1, `逆時針轉動應反轉為負值，實際 ${totalCcw}`);
});

test('靜止時微小追蹤噪音落在死區內，不會讓聖誕樹亂轉', () => {
  const ctrl = createIndexDialController({ mode: 'easy' });
  let t = 0;
  const baseAngle = -Math.PI / 2;

  for (let i = 0; i < 3; i += 1) {
    ctrl.update({
      landmarks: [makeSyntheticHand({ angleMirroredRad: baseAngle })],
      handedness: [[{ categoryName: 'Right' }]],
      timestampMs: (t += 50),
    });
  }

  // 模擬 ±0.008 rad (~0.45°) 追蹤雜訊
  const noisePattern = [0.006, -0.007, 0.005, -0.006, 0.008, -0.005, 0.004, -0.004];
  let totalDrift = 0;
  for (const n of noisePattern) {
    const out = ctrl.update({
      landmarks: [makeSyntheticHand({ angleMirroredRad: baseAngle + n })],
      handedness: [[{ categoryName: 'Right' }]],
      timestampMs: (t += 50),
    });
    totalDrift += Math.abs(out.deltaRad);
  }
  assert.equal(totalDrift, 0, `靜止噪音不應產生旋轉飄移，實際 ${totalDrift}`);
});

test('三種靈敏度模式預設輕鬆，且增益關係符合 輕鬆 > 標準 > 精準', () => {
  assert.equal(DEFAULT_DIAL_MODE, 'easy');
  assert.ok(DIAL_SENSITIVITY_MODES.easy.gain > DIAL_SENSITIVITY_MODES.standard.gain);
  assert.ok(DIAL_SENSITIVITY_MODES.standard.gain > DIAL_SENSITIVITY_MODES.precise.gain);

  function measureTurn(mode) {
    const ctrl = createIndexDialController({ mode });
    let t = 0;
    let angle = -Math.PI / 2;
    for (let i = 0; i < 2; i += 1) {
      ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: angle })], handedness: [[{ categoryName: 'Right' }]], timestampMs: (t += 50) });
    }
    let sum = 0;
    for (let i = 0; i < 4; i += 1) {
      angle += 0.08;
      sum += ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: angle })], handedness: [[{ categoryName: 'Right' }]], timestampMs: (t += 50) }).deltaRad;
    }
    return sum;
  }

  const easySum = measureTurn('easy');
  const stdSum = measureTurn('standard');
  const preciseSum = measureTurn('precise');
  assert.ok(easySum > stdSum && stdSum > preciseSum, `Expected easy(${easySum}) > standard(${stdSum}) > precise(${preciseSum})`);
});

test('換手、姿勢中斷、追蹤中斷皆會重建基準，不產生角度跳動', () => {
  const ctrl = createIndexDialController({ mode: 'easy', trackingGapMs: 300 });
  let t = 0;

  // 右手啟動
  ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: -1.5, wristMirroredX: 0.65 })], handedness: [[{ categoryName: 'Right' }]], timestampMs: (t += 50) });
  ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: -1.5, wristMirroredX: 0.65 })], handedness: [[{ categoryName: 'Right' }]], timestampMs: (t += 50) });

  // 1) 突然換成左手且角度大幅不同
  const switched = ctrl.update({
    landmarks: [makeSyntheticHand({ angleMirroredRad: 0.8, wristMirroredX: 0.3 })],
    handedness: [[{ categoryName: 'Left' }]],
    timestampMs: (t += 50),
  });
  assert.equal(switched.rebased, true, '換手必須重建基準');
  assert.equal(switched.deltaRad, 0, '換手瞬間不可角度跳動');

  // 2) 追蹤中斷 600ms 後在不同角度恢復
  const afterGap = ctrl.update({
    landmarks: [makeSyntheticHand({ angleMirroredRad: -0.6, wristMirroredX: 0.3 })],
    handedness: [[{ categoryName: 'Left' }]],
    timestampMs: (t += 600),
  });
  assert.equal(afterGap.rebased, true, '追蹤中斷後必須重建基準');
  assert.equal(afterGap.deltaRad, 0, '追蹤中斷恢復瞬間不可角度跳動');

  // 3) 放下手 / 改變成張開手掌超過寬限幀後解除，再以新角度舉回食指
  const openPalm = makeSyntheticHand({ indexExtended: true, otherFingersCurled: false });
  let releaseEvt = null;
  for (let i = 0; i < 4; i += 1) {
    const out = ctrl.update({ landmarks: [openPalm], handedness: [[{ categoryName: 'Left' }]], timestampMs: (t += 50) });
    if (out.justReleased) releaseEvt = out;
  }
  assert.ok(releaseEvt?.justReleased, '放下姿勢後應觸發 justReleased 以平順減速');

  // 重新舉起食指於新角度
  const re1 = ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: 1.2 })], handedness: [[{ categoryName: 'Left' }]], timestampMs: (t += 50) });
  const re2 = ctrl.update({ landmarks: [makeSyntheticHand({ angleMirroredRad: 1.2 })], handedness: [[{ categoryName: 'Left' }]], timestampMs: (t += 50) });
  assert.equal(re1.deltaRad, 0);
  assert.equal(re2.deltaRad, 0, '重新進場建立基準不應角度跳動');
  assert.equal(re2.active, true);
});

test('雙手同時入鏡時，優先選擇正在做食指旋鈕姿勢的那一隻手', () => {
  const ctrl = createIndexDialController({ mode: 'easy' });
  let t = 0;

  const openLeft = makeSyntheticHand({ wristMirroredX: 0.25, indexExtended: true, otherFingersCurled: false });
  const dialRight1 = makeSyntheticHand({ wristMirroredX: 0.72, angleMirroredRad: -1.5, indexExtended: true, otherFingersCurled: true });
  const dialRight2 = makeSyntheticHand({ wristMirroredX: 0.72, angleMirroredRad: -1.35, indexExtended: true, otherFingersCurled: true });

  ctrl.update({
    landmarks: [openLeft, dialRight1],
    handedness: [[{ categoryName: 'Left' }], [{ categoryName: 'Right' }]],
    timestampMs: (t += 50),
  });
  const active = ctrl.update({
    landmarks: [openLeft, dialRight1],
    handedness: [[{ categoryName: 'Left' }], [{ categoryName: 'Right' }]],
    timestampMs: (t += 50),
  });
  assert.equal(active.active, true);
  assert.equal(active.activeHandIndex, 1, '應優先選擇第 2 隻（正在做食指旋鈕）的手');

  const turned = ctrl.update({
    landmarks: [openLeft, dialRight2],
    handedness: [[{ categoryName: 'Left' }], [{ categoryName: 'Right' }]],
    timestampMs: (t += 50),
  });
  assert.ok(turned.deltaRad > 0, '另一隻手自然入鏡時仍可流暢旋鈕旋轉');
});

/**
 * 產生合成「雙手比愛心 🫶」座標（兩手腕左右展開，食指尖在上方相靠、大拇指尖在下方相靠）
 */
function makeTwoHandHeart({ centerX = 0.5, centerY = 0.55, spread = 0.14 } = {}) {
  const buildSide = (dir) => {
    const lm = Array.from({ length: 21 }, () => ({ x: centerX + dir * spread, y: centerY, z: 0 }));
    // 手腕在左右外側偏下
    lm[0] = { x: centerX + dir * spread * 1.1, y: centerY + 0.12, z: 0 };
    // 中指掌骨決定掌長約 0.12
    lm[5] = { x: centerX + dir * spread * 0.65, y: centerY - 0.02, z: 0 };
    lm[9] = { x: centerX + dir * spread * 0.78, y: centerY, z: 0 };
    // 兩手食指尖在正上方靠攏成心形凹角
    lm[8] = { x: centerX + dir * 0.015, y: centerY - 0.09, z: 0 };
    // 兩手大拇指尖在正下方靠攏成愛心尖端
    lm[4] = { x: centerX + dir * 0.015, y: centerY + 0.07, z: 0 };
    return lm;
  };
  return [buildSide(-1), buildSide(1)];
}

test('雙手握拳聚攏聖誕樹、單手握拳變奶蛋（換手勢碎蛋）、雙手比愛心、比耶派對魔法與張掌星河皆正確辨識', () => {
  const openPalmHand = makeSyntheticHand({
    indexExtended: true,
    middleExtended: true,
    otherFingersCurled: false,
  });
  const peaceHand = makeSyntheticHand({
    indexExtended: true,
    middleExtended: true,
    otherFingersCurled: true,
  });
  const middleFingerHand = makeSyntheticHand({
    indexExtended: false,
    middleExtended: true,
    otherFingersCurled: true,
  });
  const fistHand = makeSyntheticHand({
    indexExtended: false,
    middleExtended: false,
    otherFingersCurled: true,
  });
  const fistHand2 = makeSyntheticHand({
    wristMirroredX: 0.72,
    indexExtended: false,
    middleExtended: false,
    otherFingersCurled: true,
  });
  const dialHand = makeSyntheticHand({
    indexExtended: true,
    middleExtended: false,
    otherFingersCurled: true,
  });
  const heartHands = makeTwoHandHeart();

  assert.equal(evaluateFormationPosture(openPalmHand).gesture, 'galaxy');
  assert.equal(evaluateFormationPosture(peaceHand).gesture, 'peace', '比耶（食指＋中指伸直）應觸發 peace');
  assert.equal(evaluateFormationPosture(fistHand).gesture, 'naidan');
  assert.equal(evaluateFormationPosture(middleFingerHand).gesture, 'none', '中指手勢應已完全移除');
  assert.equal(evaluateFormationPosture(dialHand).gesture, 'none', '食指旋鈕不應誤觸形態手勢');
  assert.equal(evaluateTwoHandFist([fistHand, fistHand2]), true, '雙手握拳應正確辨識');
  assert.equal(evaluateTwoHandFist([fistHand, openPalmHand]), false, '單手握拳不應誤判為雙手握拳');
  assert.equal(evaluateTwoHandHeart(heartHands), true, '雙手比愛心應正確辨識');
  assert.equal(evaluateTwoHandHeart([openPalmHand, fistHand]), false, '非愛心雙手不應誤觸');

  // 防抖驗證：單手握拳 -> 奶蛋；從拳頭變成食指（非拳頭）-> 奶蛋碎裂 (shatter)；雙手握拳 -> 聚攏聖誕樹 (tree)；雙手愛心 -> 愛心；比耶 -> 派對魔法 (peace)
  const formCtrl = createFormationGestureController({ holdFrames: 3, cooldownMs: 500 });
  let t = 0;
  assert.equal(formCtrl.update({ landmarks: [fistHand], timestampMs: (t += 50), currentFormation: 'tree' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [fistHand], timestampMs: (t += 50), currentFormation: 'tree' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [fistHand], timestampMs: (t += 50), currentFormation: 'tree' }).triggered, 'naidan');

  // 正在奶蛋形態時，把手從拳頭鬆開成食指 -> 奶蛋碎掉 (shatter)！
  t += 600;
  assert.equal(formCtrl.update({ landmarks: [dialHand], timestampMs: (t += 50), currentFormation: 'naidan' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [dialHand], timestampMs: (t += 50), currentFormation: 'naidan' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [dialHand], timestampMs: (t += 50), currentFormation: 'naidan' }).triggered, 'shatter');

  // 雙手握拳 -> 聚攏回聖誕樹 (tree)
  t += 600;
  assert.equal(formCtrl.update({ landmarks: [fistHand, fistHand2], timestampMs: (t += 50), currentFormation: 'galaxy' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [fistHand, fistHand2], timestampMs: (t += 50), currentFormation: 'galaxy' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [fistHand, fistHand2], timestampMs: (t += 50), currentFormation: 'galaxy' }).triggered, 'tree');

  // 雙手比愛心 -> 愛心
  t += 600;
  assert.equal(formCtrl.update({ landmarks: heartHands, timestampMs: (t += 50), currentFormation: 'tree' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: heartHands, timestampMs: (t += 50), currentFormation: 'tree' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: heartHands, timestampMs: (t += 50), currentFormation: 'tree' }).triggered, 'heart');

  // 比耶 ✌️ -> 派對魔法 (peace)
  t += 600;
  assert.equal(formCtrl.update({ landmarks: [peaceHand], timestampMs: (t += 50), currentFormation: 'heart' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [peaceHand], timestampMs: (t += 50), currentFormation: 'heart' }).triggered, null);
  assert.equal(formCtrl.update({ landmarks: [peaceHand], timestampMs: (t += 50), currentFormation: 'heart' }).triggered, 'peace');
});

test('雙手召喚儀式：一隻手掌張開＋另一隻手食指豎起並輕轉手腕，兩項同時滿足才召喚聖誕樹', () => {
  const ritual = createSummonRitualController({ requiredTurnRad: 0.35 });

  const openPalm = makeSyntheticHand({
    wristMirroredX: 0.28,
    indexExtended: true,
    middleExtended: true,
    otherFingersCurled: false,
  });

  // 1) 只有一隻手掌張開 -> 不召喚
  const onlyPalm = ritual.update({ landmarks: [openPalm] });
  assert.equal(onlyPalm.summoned, false);
  assert.equal(onlyPalm.hasOpenPalm, true);
  assert.equal(onlyPalm.hasIndexDial, false);

  // 2) 只有一隻手食指豎起並轉手腕 -> 不召喚
  let angle = -Math.PI / 2;
  for (let i = 0; i < 6; i += 1) {
    angle += 0.12;
    const onlyDial = ritual.update({
      landmarks: [makeSyntheticHand({ wristMirroredX: 0.72, angleMirroredRad: angle })],
    });
    assert.equal(onlyDial.summoned, false, '缺少另一隻張開的手掌時不應召喚');
  }

  // 3) 兩隻手都到位，但食指手靜止不動（只有微小雜訊）-> 不召喚
  angle = -Math.PI / 2;
  ritual.update({
    landmarks: [openPalm, makeSyntheticHand({ wristMirroredX: 0.72, angleMirroredRad: angle })],
  });
  const stillCheck = ritual.update({
    landmarks: [openPalm, makeSyntheticHand({ wristMirroredX: 0.72, angleMirroredRad: angle + 0.008 })],
  });
  assert.equal(stillCheck.summoned, false);
  assert.equal(stillCheck.hasOpenPalm, true);
  assert.equal(stillCheck.hasIndexDial, true);
  assert.equal(stillCheck.progress, 0);

  // 4) 兩隻手都到位（即使左右順序對調）並輕轉手腕 -> 成功召喚！
  let summonedEvent = null;
  for (let i = 0; i < 6; i += 1) {
    angle += 0.1;
    const dial = makeSyntheticHand({ wristMirroredX: 0.28, angleMirroredRad: angle });
    const palmRight = makeSyntheticHand({
      wristMirroredX: 0.72,
      indexExtended: true,
      middleExtended: true,
      otherFingersCurled: false,
    });
    const out = ritual.update({ landmarks: [dial, palmRight] });
    if (out.justSummoned) summonedEvent = out;
  }
  assert.ok(summonedEvent?.justSummoned, '雙手滿足條件並輕轉手腕後應觸發 justSummoned');
  assert.equal(ritual.isSummoned(), true);
});
