import { BRIGHTNESS_LEVELS, COLOR_THEMES, LIGHT_MODES, ORNAMENT_TYPES } from '../config.js';

/**
 * 統一且可重複呼叫的場景互動層（供按鈕與下一階段手勢控制共用）
 * 涵蓋：旋轉（rotate）、掛飾（ornaments）、風雪（snow）、點燈（lights）、形態與配色
 */
export function createTreeActions(sceneController) {
  const initialOrnamentState = sceneController.getOrnamentState();

  const state = {
    summoned: false,
    snowEnabled: true,
    brightnessIndex: 0,
    formation: 'tree', // 'tree' | 'galaxy' | 'heart' | 'naidan'
    scattered: false,
    themeId: 'classic',
    autoRotate: sceneController.getAutoRotate(),
    lightModeIndex: 0,
    selectedOrnament: ORNAMENT_TYPES[0].id,
    ornamentCount: initialOrnamentState.count,
    maxOrnaments: initialOrnamentState.max,
    lastNotice: '',
  };

  const listeners = new Set();

  function getSnapshot() {
    return {
      ...state,
      brightness: BRIGHTNESS_LEVELS[state.brightnessIndex],
      lightMode: LIGHT_MODES[state.lightModeIndex],
    };
  }

  function emit() {
    const snap = getSnapshot();
    listeners.forEach((fn) => fn(snap));
  }

  function subscribe(listener) {
    listeners.add(listener);
    listener(getSnapshot());
    return () => listeners.delete(listener);
  }

  // =========================================================================
  // 1. 旋轉控制（Rotation）
  // =========================================================================
  function rotateBy(deltaRadians) {
    sceneController.rotateBy(deltaRadians);
  }

  function spin(velocity) {
    sceneController.spin(velocity);
  }

  function setAutoRotate(enabled) {
    state.autoRotate = Boolean(enabled);
    sceneController.setAutoRotate(state.autoRotate);
    emit();
  }

  function toggleAutoRotate() {
    setAutoRotate(!state.autoRotate);
  }

  function resetRotation() {
    sceneController.resetRotation();
  }

  function applyGestureDial(payload) {
    sceneController.applyGestureDial(payload);
  }

  // =========================================================================
  // 2. 掛飾控制（Ornaments）
  // =========================================================================
  function selectOrnament(typeId) {
    const exists = ORNAMENT_TYPES.some((item) => item.id === typeId);
    if (!exists) return false;
    state.selectedOrnament = typeId;
    state.lastNotice = '';
    emit();
    return true;
  }

  function summonTree() {
    if (state.summoned) return;
    state.summoned = true;
    sceneController.setSummoned(true);
    emit();
  }

  function unsummonTree() {
    if (!state.summoned) return;
    state.summoned = false;
    sceneController.setSummoned(false);
    emit();
  }

  function hangOrnamentAt(localPos, typeId = state.selectedOrnament) {
    if (!state.summoned) return { ok: false, reason: 'unsummoned', count: state.ornamentCount, max: state.maxOrnaments };
    // 若目前處於星河或愛心／奶蛋形態，自動先聚攏回聖誕樹讓裝飾清楚呈現
    if (state.formation !== 'tree') {
      state.formation = 'tree';
      state.scattered = false;
      sceneController.setFormation('tree');
    }
    const result = sceneController.addOrnamentAt(typeId, localPos);
    state.ornamentCount = result.count;
    state.maxOrnaments = result.max;
    state.lastNotice = result.ok
      ? ''
      : `已達裝飾上限（${result.max} 個），可先清除裝飾再重新佈置`;
    emit();
    return result;
  }

  function autoHangOrnament(typeId = state.selectedOrnament) {
    if (!state.summoned) {
      summonTree();
    }
    if (state.formation !== 'tree') {
      state.formation = 'tree';
      state.scattered = false;
      sceneController.setFormation('tree');
    }
    const result = sceneController.addOrnamentAuto(typeId);
    state.ornamentCount = result.count;
    state.maxOrnaments = result.max;
    state.lastNotice = result.ok
      ? ''
      : `已達裝飾上限（${result.max} 個），可先清除裝飾再重新佈置`;
    emit();
    return result;
  }

  function clearOrnaments() {
    const result = sceneController.clearOrnaments();
    state.ornamentCount = result.count;
    state.maxOrnaments = result.max;
    state.lastNotice = '';
    emit();
    return result;
  }

  // =========================================================================
  // 3. 風雪控制（Snow）
  // =========================================================================
  function setSnow(enabled) {
    state.snowEnabled = Boolean(enabled);
    sceneController.setSnowEnabled(state.snowEnabled);
    emit();
  }

  function toggleSnow() {
    setSnow(!state.snowEnabled);
  }

  // =========================================================================
  // 4. 點燈控制（Lights）
  // =========================================================================
  function setBrightness(levelIdOrIndex) {
    let idx = state.brightnessIndex;
    if (typeof levelIdOrIndex === 'number') {
      idx = ((levelIdOrIndex % BRIGHTNESS_LEVELS.length) + BRIGHTNESS_LEVELS.length) % BRIGHTNESS_LEVELS.length;
    } else {
      const found = BRIGHTNESS_LEVELS.findIndex((item) => item.id === levelIdOrIndex);
      if (found !== -1) idx = found;
    }
    state.brightnessIndex = idx;
    sceneController.setBrightness(BRIGHTNESS_LEVELS[idx]);
    emit();
  }

  function cycleBrightness() {
    setBrightness(state.brightnessIndex + 1);
  }

  function setLightMode(modeId) {
    const idx = LIGHT_MODES.findIndex((m) => m.id === modeId);
    if (idx === -1) return;
    state.lightModeIndex = idx;
    sceneController.setLightMode(LIGHT_MODES[idx].id);
    emit();
  }

  function cycleLightMode() {
    const nextIdx = (state.lightModeIndex + 1) % LIGHT_MODES.length;
    state.lightModeIndex = nextIdx;
    sceneController.setLightMode(LIGHT_MODES[nextIdx].id);
    emit();
  }

  // =========================================================================
  // 5. 形態、配色與場景重設
  // =========================================================================
  function setFormation(formationId) {
    if (!['tree', 'galaxy', 'heart', 'naidan'].includes(formationId)) return;
    if (!state.summoned) {
      state.summoned = true;
      sceneController.setSummoned(true);
    }
    if (state.formation === formationId) {
      emit();
      return;
    }
    state.formation = formationId;
    state.scattered = formationId === 'galaxy';
    sceneController.setFormation(formationId);
    emit();
  }

  function scatterToGalaxy() {
    setFormation('galaxy');
  }

  function gatherToTree() {
    setFormation('tree');
  }

  function morphToHeart() {
    setFormation('heart');
  }

  function morphToNaidan() {
    setFormation('naidan');
  }

  function setTheme(themeId) {
    if (!themeId || state.themeId === themeId) return;
    state.themeId = themeId;
    sceneController.setTheme(themeId);
    emit();
  }

  function cycleTheme() {
    const themeIds = Object.keys(COLOR_THEMES);
    const curIdx = themeIds.indexOf(state.themeId);
    const nextId = themeIds[(curIdx + 1) % themeIds.length] || 'classic';
    setTheme(nextId);
    return nextId;
  }

  /**
   * ✌️ 比耶聖誕派對魔法：切換主題配色＋自動掛上一顆驚喜裝飾＋觸發派對星塵爆發
   */
  function triggerPartyMagic() {
    if (!state.summoned) {
      summonTree();
    }
    if (state.formation !== 'tree') {
      state.formation = 'tree';
      state.scattered = false;
      sceneController.setFormation('tree');
    }
    cycleTheme();
    const randomOrnament =
      ORNAMENT_TYPES[Math.floor(Math.random() * ORNAMENT_TYPES.length)]?.id ??
      state.selectedOrnament;
    const result = sceneController.addOrnamentAuto(randomOrnament);
    state.ornamentCount = result.count;
    state.maxOrnaments = result.max;
    sceneController.triggerBurst?.();
    state.lastNotice = result.ok
      ? '✌️ 比耶派對魔法！已切換配色並掛上驚喜裝飾 ✨'
      : '✌️ 比耶派對魔法！已切換配色並灑下派對星塵 ✨';
    emit();
    return result;
  }

  function setReducedMotion(enabled) {
    sceneController.setReducedMotion(enabled);
    if (enabled && state.autoRotate) {
      state.autoRotate = false;
      sceneController.setAutoRotate(false);
      emit();
    }
  }

  function resetScene() {
    sceneController.resetScene();
    state.summoned = false;
    state.snowEnabled = true;
    state.brightnessIndex = 0;
    state.formation = 'tree';
    state.scattered = false;
    state.themeId = 'classic';
    state.autoRotate = sceneController.getAutoRotate();
    state.lightModeIndex = 0;
    state.lastNotice = '';
    emit();
  }

  return {
    subscribe,
    getSnapshot,
    // 旋轉
    rotateBy,
    spin,
    setAutoRotate,
    toggleAutoRotate,
    resetRotation,
    applyGestureDial,
    // 掛飾
    selectOrnament,
    hangOrnamentAt,
    autoHangOrnament,
    clearOrnaments,
    // 風雪
    setSnow,
    toggleSnow,
    // 點燈
    setBrightness,
    cycleBrightness,
    setLightMode,
    cycleLightMode,
    // 召喚與形態
    summonTree,
    unsummonTree,
    setFormation,
    scatterToGalaxy,
    gatherToTree,
    morphToHeart,
    morphToNaidan,
    setTheme,
    cycleTheme,
    triggerPartyMagic,
    setReducedMotion,
    resetScene,
    // 匯出 3D 樹快照
    captureTreeSnapshot: (w, h) => sceneController.captureTreeSnapshot(w, h),
  };
}
