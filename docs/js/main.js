import { getPerformanceProfile, WISH_MAX_CHARS } from './config.js';
import { createTreeScene } from './scene/treeScene.js';
import { createTreeActions } from './controller/treeActions.js';
import { initAmbientDecor } from './ui/ambientDecor.js';
import { loadSavedWish, normalizeWishText, saveWish } from './features/wishStore.js';
import { renderChristmasCard, triggerPngDownload } from './features/cardExporter.js';
import { createFortuneDrawer, FORTUNE_META } from './features/fortuneBox.js';
import { createHandTracker } from './vision/handTracker.js';
import {
  createIndexDialController,
  createFormationGestureController,
  createSummonRitualController,
  DEFAULT_DIAL_MODE,
} from './vision/dialGesture.js';

const DEFAULT_WISH_PREVIEW = '尚未輸入願望，卡片將顯示預設聖誕祝福 ✨';
const DEFAULT_MARQUEE_TEXT = '還沒寫願望喔～快到右邊「寄一個願望」寫下你的聖誕心願吧 ✨🎄';

function bootstrap() {
  const profile = getPerformanceProfile();
  const ambientDecor = initAmbientDecor(profile);

  const stageEl = document.getElementById('tree-stage');
  const loadingEl = document.getElementById('stage-loading');
  const controlsBar = document.querySelector('.stage-controls');

  // 雙手召喚聖誕樹覆蓋層
  const summonOverlay = document.getElementById('summon-overlay');
  const summonStepPalm = document.getElementById('summon-step-palm');
  const summonStepDial = document.getElementById('summon-step-dial');
  const summonProgressBar = document.getElementById('summon-progress-bar');
  const btnSummonOpenCam = document.getElementById('btn-summon-open-cam');
  const btnSummonDirect = document.getElementById('btn-summon-direct');

  // 場景控制按鈕
  const btnSnow = document.getElementById('btn-snow');
  const snowStateEl = document.getElementById('snow-state');
  const btnLights = document.getElementById('btn-lights');
  const lightsStateEl = document.getElementById('lights-state');
  const btnGalaxy = document.getElementById('btn-galaxy');
  const btnGather = document.getElementById('btn-gather');
  const btnNaidan = document.getElementById('btn-naidan');
  const btnHeart = document.getElementById('btn-heart');
  const btnResetScene = document.getElementById('btn-reset-scene');
  const btnAutoRotate = document.getElementById('btn-autorotate');
  const btnLightMode = document.getElementById('btn-light-mode');
  const lightModeLabel = document.getElementById('light-mode-label');
  const themeButtons = Array.from(document.querySelectorAll('[data-theme-btn]'));

  // 裝飾盤元件
  const ornamentButtons = Array.from(document.querySelectorAll('[data-ornament]'));
  const ornamentCountBadge = document.getElementById('ornament-count-badge');
  const ornamentNotice = document.getElementById('ornament-notice');
  const btnAutoHang = document.getElementById('btn-auto-hang');
  const btnClearOrnaments = document.getElementById('btn-clear-ornaments');

  // 手勢預覽（MediaPipe Hand Landmarker，內嵌於聖誕樹舞台右上角）元件
  const gesturePip = document.getElementById('stage-gesture-pip');
  const btnCollapseGesture = document.getElementById('btn-collapse-gesture');
  const gestureStage = document.getElementById('gesture-camera-stage');
  const gestureVideo = document.getElementById('gesture-video');
  const gestureOverlay = document.getElementById('gesture-overlay');
  const gestureBadge = document.getElementById('gesture-status-badge');
  const gestureStatusMsg = document.getElementById('gesture-status-msg');
  const gestureErrorMsg = document.getElementById('gesture-error-msg');
  const btnToggleGesture = document.getElementById('btn-toggle-gesture');
  const dialModeButtons = Array.from(document.querySelectorAll('[data-dial-mode]'));

  // 寄一個願望 & 聖誕卡元件
  const wishInput = document.getElementById('wish-input');
  const wishCounter = document.getElementById('wish-counter');
  const wishSavedHint = document.getElementById('wish-saved-hint');
  const wishPreviewText = document.getElementById('wish-preview-text');
  const wishMarqueeTextA = document.getElementById('wish-marquee-text-a');
  const wishMarqueeTextB = document.getElementById('wish-marquee-text-b');
  const btnClearWish = document.getElementById('btn-clear-wish');
  const btnSaveCard = document.getElementById('btn-save-card');

  const cardModal = document.getElementById('card-modal');
  const cardModalBackdrop = document.getElementById('card-modal-backdrop');
  const cardPreviewImg = document.getElementById('card-preview-img');
  const btnDownloadCard = document.getElementById('btn-download-card');
  const btnCloseModal = document.getElementById('btn-close-modal');
  const btnCancelModal = document.getElementById('btn-cancel-modal');

  // 研究生渡劫籤（可愛無害求籤桶）元件
  const fortuneTubeWrap = document.getElementById('fortune-tube-wrap');
  const btnDrawFortune = document.getElementById('btn-draw-fortune');
  const fortuneBucketHint = document.getElementById('fortune-bucket-hint');
  const fortuneModal = document.getElementById('fortune-modal');
  const fortuneModalBackdrop = document.getElementById('fortune-modal-backdrop');
  const fortuneModalDialog = document.getElementById('fortune-modal-dialog');
  const fortuneNumberEl = document.getElementById('fortune-number');
  const fortuneLevelStampEl = document.getElementById('fortune-level-stamp');
  const fortuneSubtitleEl = document.getElementById('fortune-modal-heading');
  const fortunePoemTextEl = document.getElementById('fortune-poem-text');
  const fortuneRibbonWrap = document.getElementById('fortune-ribbon-wrap');
  const btnRevealExplain = document.getElementById('btn-reveal-explain');
  const fortuneExplainCard = document.getElementById('fortune-explain-card');
  const fortuneExplainTextEl = document.getElementById('fortune-explain-text');
  const fortuneStatsPillEl = document.getElementById('fortune-stats-pill');
  const fortuneModalMetaEl = document.getElementById('fortune-modal-meta');
  const btnRedrawFortune = document.getElementById('btn-redraw-fortune');
  const btnCloseFortune = document.getElementById('btn-close-fortune');
  const btnDismissFortune = document.getElementById('btn-dismiss-fortune');

  if (!stageEl) return;

  controlsBar?.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
  });

  // 避免點擊舞台手勢預覽或可愛求籤桶時誤觸拖曳旋轉或掛飾
  gesturePip?.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
  });
  btnDrawFortune?.addEventListener('pointerdown', (event) => {
    event.stopPropagation();
  });

  function setGesturePipCollapsed(collapsed) {
    if (!gesturePip || !btnCollapseGesture) return;
    gesturePip.classList.toggle('is-collapsed', collapsed);
    btnCollapseGesture.setAttribute('aria-expanded', String(!collapsed));
    btnCollapseGesture.textContent = collapsed ? '+' : '−';
    btnCollapseGesture.title = collapsed ? '展開手勢預覽' : '收合手勢預覽';
  }

  btnCollapseGesture?.addEventListener('click', () => {
    const willCollapse = !gesturePip?.classList.contains('is-collapsed');
    setGesturePipCollapsed(willCollapse);
  });

  // =========================================================================
  // 初始化 3D 場景與可重複呼叫的動作控制層（未來手勢模組可直接呼叫 actions）
  // =========================================================================
  let actions = null;
  let sceneController;

  try {
    sceneController = createTreeScene(stageEl, {
      onTreeTap(localPoint) {
        actions?.hangOrnamentAt(localPoint);
      },
    });
  } catch (error) {
    console.error('無法初始化 3D 聖誕樹場景：', error);
    if (loadingEl) {
      loadingEl.textContent = '目前瀏覽器不支援 WebGL，無法顯示 3D 互動聖誕樹。';
    }
    return;
  }

  actions = createTreeActions(sceneController);
  window.gestureTreeActions = actions;

  const dialController = createIndexDialController({ mode: DEFAULT_DIAL_MODE });
  const formationController = createFormationGestureController();
  const summonController = createSummonRitualController();

  function updateSummonChecklistUI({ hasOpenPalm = false, hasIndexDial = false, progress = 0 } = {}) {
    if (summonStepPalm) {
      summonStepPalm.classList.toggle('is-ready', hasOpenPalm);
      const check = summonStepPalm.querySelector('.summon-check');
      if (check) check.textContent = hasOpenPalm ? '✓' : '○';
    }
    if (summonStepDial) {
      summonStepDial.classList.toggle('is-ready', hasIndexDial);
      const check = summonStepDial.querySelector('.summon-check');
      if (check) check.textContent = hasIndexDial ? '✓' : '○';
    }
    if (summonProgressBar) {
      summonProgressBar.style.width = `${Math.round(progress * 100)}%`;
    }
  }

  window.requestAnimationFrame(() => {
    loadingEl?.classList.add('is-hidden');
  });

  // =========================================================================
  // 訂閱狀態更新所有 UI 顯示
  // =========================================================================
  actions.subscribe((snap) => {
    // 召喚狀態同步（已召喚時平滑淡出魔法陣提示）
    if (snap.summoned) {
      summonController.markSummoned();
      updateSummonChecklistUI({ hasOpenPalm: true, hasIndexDial: true, progress: 1 });
    } else {
      summonController.reset();
      updateSummonChecklistUI({ hasOpenPalm: false, hasIndexDial: false, progress: 0 });
    }
    summonOverlay?.classList.toggle('is-hidden', snap.summoned);
    // 下雪
    btnSnow?.classList.toggle('is-active', snap.snowEnabled);
    btnSnow?.setAttribute('aria-pressed', String(snap.snowEnabled));
    if (snowStateEl) snowStateEl.textContent = snap.snowEnabled ? '開' : '關';
    document.body.classList.toggle('snow-off', !snap.snowEnabled);

    // 點燈亮度
    btnLights?.classList.toggle('is-active', snap.brightness.isLit);
    btnLights?.setAttribute('aria-pressed', String(snap.brightness.isLit));
    if (lightsStateEl) lightsStateEl.textContent = snap.brightness.label;
    document.body.dataset.brightness = snap.brightness.id;

    // 星河／聚攏／奶蛋／愛心形態
    btnGalaxy?.classList.toggle('is-active', snap.formation === 'galaxy');
    btnGalaxy?.setAttribute('aria-pressed', String(snap.formation === 'galaxy'));
    btnGather?.classList.toggle('is-active', snap.formation === 'tree');
    btnGather?.setAttribute('aria-pressed', String(snap.formation === 'tree'));
    btnNaidan?.classList.toggle('is-active', snap.formation === 'naidan');
    btnNaidan?.setAttribute('aria-pressed', String(snap.formation === 'naidan'));
    btnHeart?.classList.toggle('is-active', snap.formation === 'heart');
    btnHeart?.setAttribute('aria-pressed', String(snap.formation === 'heart'));

    // 三種配色
    document.body.dataset.theme = snap.themeId;
    ambientDecor.setTheme(snap.themeId);
    themeButtons.forEach((btn) => {
      const isSelected = btn.dataset.themeBtn === snap.themeId;
      btn.classList.toggle('is-active', isSelected);
      btn.setAttribute('aria-checked', String(isSelected));
    });

    // 自動旋轉與燈串節奏
    btnAutoRotate?.classList.toggle('is-active', snap.autoRotate);
    btnAutoRotate?.setAttribute('aria-pressed', String(snap.autoRotate));
    if (btnLightMode) btnLightMode.dataset.mode = snap.lightMode.id;
    if (lightModeLabel) lightModeLabel.textContent = snap.lightMode.label;

    // 裝飾盤狀態與數量上限
    ornamentButtons.forEach((btn) => {
      const selected = btn.dataset.ornament === snap.selectedOrnament;
      btn.classList.toggle('is-selected', selected);
      btn.setAttribute('aria-pressed', String(selected));
    });

    if (ornamentCountBadge) {
      ornamentCountBadge.textContent = `${snap.ornamentCount} / ${snap.maxOrnaments}`;
    }
    if (btnAutoHang) {
      btnAutoHang.disabled = snap.ornamentCount >= snap.maxOrnaments;
    }
    if (btnClearOrnaments) {
      btnClearOrnaments.disabled = snap.ornamentCount === 0;
    }
    if (ornamentNotice) {
      ornamentNotice.textContent = snap.lastNotice;
    }
  });

  // =========================================================================
  // 場景按鈕綁定（全部呼叫統一 actions）
  // =========================================================================
  btnSnow?.addEventListener('click', () => actions.toggleSnow());
  btnLights?.addEventListener('click', () => actions.cycleBrightness());
  btnGalaxy?.addEventListener('click', () => actions.scatterToGalaxy());
  btnGather?.addEventListener('click', () => actions.gatherToTree());
  btnNaidan?.addEventListener('click', () => actions.morphToNaidan());
  btnHeart?.addEventListener('click', () => actions.morphToHeart());
  btnAutoRotate?.addEventListener('click', () => actions.toggleAutoRotate());
  btnLightMode?.addEventListener('click', () => actions.cycleLightMode());
  btnResetScene?.addEventListener('click', () => {
    dialController.reset();
    formationController.reset();
    summonController.reset();
    actions.resetScene();
  });

  btnSummonDirect?.addEventListener('click', () => actions.summonTree());

  themeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.themeBtn) actions.setTheme(btn.dataset.themeBtn);
    });
  });

  // 裝飾盤綁定
  ornamentButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.ornament) actions.selectOrnament(btn.dataset.ornament);
    });
  });

  btnAutoHang?.addEventListener('click', () => actions.autoHangOrnament());
  btnClearOrnaments?.addEventListener('click', () => actions.clearOrnaments());

  // =========================================================================
  // 寄一個願望（最多 60 字、支援繁中與 Emoji、安全純文字呈現與 localStorage）
  // =========================================================================
  let currentWish = loadSavedWish();

  function syncWishUI(raw, { persist = false } = {}) {
    const normalized = persist ? saveWish(raw) : normalizeWishText(raw);
    currentWish = normalized.text;

    if (wishInput && wishInput.value !== normalized.text) {
      wishInput.value = normalized.text;
    }
    if (wishCounter) {
      wishCounter.textContent = `${normalized.count} / ${WISH_MAX_CHARS}`;
      wishCounter.classList.toggle('is-max', normalized.count >= WISH_MAX_CHARS);
    }
    if (wishPreviewText) {
      // 只使用 textContent，絕不將使用者輸入當作 HTML 執行
      wishPreviewText.textContent = currentWish.trim() ? currentWish : DEFAULT_WISH_PREVIEW;
    }
    const singleLineWish = currentWish.replace(/\s*\n+\s*/g, ' ').trim();
    const marqueeDisplay = singleLineWish
      ? `★ ♥ 聖誕願望：${singleLineWish} ♥ ★ 🎄`
      : `★ ♥ ${DEFAULT_MARQUEE_TEXT} ♥ ★`;
    if (wishMarqueeTextA) wishMarqueeTextA.textContent = marqueeDisplay;
    if (wishMarqueeTextB) wishMarqueeTextB.textContent = marqueeDisplay;
    if (wishSavedHint) {
      wishSavedHint.textContent = currentWish.trim() ? '已自動保存於本機' : '輸入後自動保存';
    }
  }

  syncWishUI(currentWish, { persist: false });

  let isComposing = false;
  wishInput?.addEventListener('compositionstart', () => {
    isComposing = true;
  });
  wishInput?.addEventListener('compositionend', () => {
    isComposing = false;
    syncWishUI(wishInput.value, { persist: true });
  });
  wishInput?.addEventListener('input', () => {
    if (isComposing) return;
    syncWishUI(wishInput.value, { persist: true });
  });

  btnClearWish?.addEventListener('click', () => {
    syncWishUI('', { persist: true });
    wishInput?.focus();
  });

  // =========================================================================
  // 保存聖誕卡（1200 × 1500 直式 PNG 預覽與下載）
  // =========================================================================
  let latestCardDataUrl = '';

  function closeCardModal() {
    if (cardModal) cardModal.hidden = true;
  }

  function openCardPreview() {
    const snap = actions.getSnapshot();
    const treeSnapshotCanvas = actions.captureTreeSnapshot(960, 980);
    const result = renderChristmasCard({
      treeSnapshotCanvas,
      wishText: currentWish,
      themeId: snap.themeId,
    });
    latestCardDataUrl = result.dataUrl;

    if (cardPreviewImg) {
      cardPreviewImg.src = latestCardDataUrl;
    }
    if (cardModal) {
      cardModal.hidden = false;
    }
  }

  btnSaveCard?.addEventListener('click', openCardPreview);
  btnDownloadCard?.addEventListener('click', () => {
    if (!latestCardDataUrl) return;
    triggerPngDownload(latestCardDataUrl, 'gesture-tree-card-1200x1500.png');
  });
  btnCloseModal?.addEventListener('click', closeCardModal);
  btnCancelModal?.addEventListener('click', closeCardModal);
  cardModalBackdrop?.addEventListener('click', closeCardModal);

  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape') {
      if (cardModal && !cardModal.hidden) {
        closeCardModal();
      }
      if (fortuneModal && !fortuneModal.hidden) {
        closeFortuneModal();
      }
    }
  });

  // =========================================================================
  // 研究生渡劫籤（位於聖誕初音正上方，100% 只抽出凶籤）
  // =========================================================================
  const fortuneDrawer = createFortuneDrawer();
  let isDrawingFortune = false;

  function renderDrawnFortune({ fortune, drawCount }) {
    if (fortuneNumberEl) fortuneNumberEl.textContent = fortune.number;
    if (fortuneLevelStampEl) {
      fortuneLevelStampEl.textContent = fortune.level;
      fortuneLevelStampEl.dataset.severity = fortune.severity;
    }
    if (fortuneSubtitleEl) fortuneSubtitleEl.textContent = fortune.subtitle;
    if (fortunePoemTextEl) {
      // 兩句對仗古典排布，呈現粉色聖誕籤詩的雅緻對稱感
      fortunePoemTextEl.textContent = fortune.poem
        .replace(/。$/, '')
        .replace('，', '\n');
    }
    if (fortuneExplainTextEl) fortuneExplainTextEl.textContent = fortune.explain;

    // 先呈現仙氣飄飄籤詩與粉紅緞帶，保留「翻開神明解籤」的破功反差感
    if (fortuneRibbonWrap) fortuneRibbonWrap.hidden = false;
    if (fortuneExplainCard) fortuneExplainCard.hidden = true;

    if (fortuneStatsPillEl) {
      fortuneStatsPillEl.textContent = `已求籤 ${drawCount} 次 ｜ 凶運率 100%`;
    }
    if (fortuneModalMetaEl) {
      fortuneModalMetaEl.textContent = FORTUNE_META.notice;
    }

    if (fortuneModalDialog) {
      fortuneModalDialog.classList.remove('is-shuffling');
      void fortuneModalDialog.offsetWidth;
      fortuneModalDialog.classList.add('is-shuffling');
    }
  }

  function openFortuneDraw() {
    if (isDrawingFortune) return;
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      renderDrawnFortune(fortuneDrawer.draw());
      if (fortuneModal) fortuneModal.hidden = false;
      return;
    }

    isDrawingFortune = true;
    fortuneTubeWrap?.classList.add('is-shaking');
    if (btnDrawFortune) btnDrawFortune.disabled = true;
    if (fortuneBucketHint) fortuneBucketHint.textContent = '搖一搖求好運中…✨';

    window.setTimeout(() => {
      fortuneTubeWrap?.classList.remove('is-shaking');
      if (btnDrawFortune) btnDrawFortune.disabled = false;
      if (fortuneBucketHint) fortuneBucketHint.textContent = '點我搖一搖 ✨';
      isDrawingFortune = false;
      renderDrawnFortune(fortuneDrawer.draw());
      if (fortuneModal) fortuneModal.hidden = false;
    }, 520);
  }

  function closeFortuneModal() {
    if (fortuneModal) fortuneModal.hidden = true;
  }

  btnDrawFortune?.addEventListener('click', openFortuneDraw);
  btnRevealExplain?.addEventListener('click', () => {
    if (fortuneRibbonWrap) fortuneRibbonWrap.hidden = true;
    if (fortuneExplainCard) fortuneExplainCard.hidden = false;
  });
  btnRedrawFortune?.addEventListener('click', () => {
    renderDrawnFortune(fortuneDrawer.draw());
  });
  btnCloseFortune?.addEventListener('click', closeFortuneModal);
  btnDismissFortune?.addEventListener('click', closeFortuneModal);
  fortuneModalBackdrop?.addEventListener('click', closeFortuneModal);

  // =========================================================================
  // MediaPipe Hand Landmarker + 雙手召喚儀式 + 旋轉／星河／奶蛋／愛心
  // =========================================================================
  function syncDialModeUI(modeId) {
    dialModeButtons.forEach((btn) => {
      const selected = btn.dataset.dialMode === modeId;
      btn.classList.toggle('is-active', selected);
      btn.setAttribute('aria-checked', String(selected));
    });
  }
  syncDialModeUI(dialController.getMode());

  dialModeButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextMode = btn.dataset.dialMode;
      if (!nextMode) return;
      if (dialController.setMode(nextMode)) {
        syncDialModeUI(nextMode);
      }
    });
  });

  const handTracker = createHandTracker({
    videoEl: gestureVideo,
    canvasEl: gestureOverlay,
    detectIntervalMs: profile.handDetectIntervalMs,
    onHandsResult({ landmarks, handedness, timestampMs }) {
      // 1. 尚未召喚聖誕樹前：專注偵測「一隻手掌張開＋另一隻手豎起食指輕轉手腕」
      if (!actions.getSnapshot().summoned) {
        const ritual = summonController.update({ landmarks });
        updateSummonChecklistUI(ritual);

        if (ritual.justSummoned) {
          actions.summonTree();
          // 剛召喚完成先重置形態防抖，避免召喚那隻張開手掌立刻把剛冒出的樹炸成星河
          formationController.reset();
          dialController.reset();
          return {
            active: false,
            activeHandIndex: ritual.dialHandIndex,
            formationGesture: null,
            summonState: { waiting: false },
          };
        }

        return {
          active: ritual.hasOpenPalm && ritual.hasIndexDial,
          activeHandIndex: ritual.dialHandIndex,
          formationGesture: null,
          summonState: {
            waiting: true,
            hasOpenPalm: ritual.hasOpenPalm,
            hasIndexDial: ritual.hasIndexDial,
          },
        };
      }

      // 2. 聖誕樹已召喚後：正常啟用所有手勢魔法
      const currentFormation = actions.getSnapshot().formation;
      const formation = formationController.update({
        landmarks,
        timestampMs,
        currentFormation,
      });
      if (formation.triggered === 'tree') {
        actions.gatherToTree();
      } else if (formation.triggered === 'galaxy' || formation.triggered === 'shatter') {
        actions.scatterToGalaxy();
      } else if (formation.triggered === 'naidan') {
        actions.morphToNaidan();
      } else if (formation.triggered === 'heart') {
        actions.morphToHeart();
      } else if (formation.triggered === 'peace') {
        actions.triggerPartyMagic();
      }

      let outcome = { active: false, deltaRad: 0, justReleased: false, activeHandIndex: -1 };
      if (
        formation.heldGesture === 'heart' ||
        formation.heldGesture === 'tree' ||
        formation.heldGesture === 'peace'
      ) {
        dialController.reset();
        actions.applyGestureDial({ active: false, deltaRad: 0, justReleased: true });
      } else {
        outcome = dialController.update({ landmarks, handedness, timestampMs });
        actions.applyGestureDial(outcome);
      }

      return {
        ...outcome,
        formationGesture:
          formation.heldGesture !== 'none' ? formation.heldGesture : null,
      };
    },
    onStop() {
      dialController.reset();
      formationController.reset();
      if (!actions.getSnapshot().summoned) {
        summonController.reset();
        updateSummonChecklistUI({ hasOpenPalm: false, hasIndexDial: false, progress: 0 });
      }
      actions.applyGestureDial({ active: false, deltaRad: 0, justReleased: true });
    },
    onStatusChange(status) {
      if (gestureStage) {
        gestureStage.dataset.state = status.state;
      }

      if (gestureBadge) {
        gestureBadge.textContent = status.badge;
        gestureBadge.className = 'panel-badge';
        if (status.state === 'loading') {
          gestureBadge.classList.add('badge-loading');
        } else if (status.state === 'detected') {
          gestureBadge.classList.add('badge-detected');
        } else if (status.state === 'error') {
          gestureBadge.classList.add('badge-error');
        } else {
          gestureBadge.classList.add('badge-standby');
        }
      }

      if (btnToggleGesture) {
        const running = status.state === 'loading' || status.state === 'no_hand' || status.state === 'detected';
        btnToggleGesture.classList.toggle('is-active', running);
        btnToggleGesture.setAttribute('aria-pressed', String(running));
        if (status.state === 'loading') {
          btnToggleGesture.textContent = '取消載入';
        } else if (running) {
          btnToggleGesture.textContent = '關閉攝影機';
        } else {
          btnToggleGesture.textContent = '✨ 開啟手勢魔法';
        }
      }

      if (gestureStatusMsg) {
        gestureStatusMsg.hidden = Boolean(status.error);
        if (status.message) {
          gestureStatusMsg.textContent = status.message;
        }
      }

      if (gestureErrorMsg) {
        gestureErrorMsg.hidden = !status.error;
        gestureErrorMsg.textContent = status.error || '';
      }
    },
  });

  btnToggleGesture?.addEventListener('click', () => {
    handTracker.toggle();
  });

  btnSummonOpenCam?.addEventListener('click', () => {
    setGesturePipCollapsed(false);
    if (!handTracker.isRunning()) {
      handTracker.start();
    }
  });

  // 即時監聽 prefers-reduced-motion
  const motionQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
  motionQuery.addEventListener?.('change', (event) => {
    actions.setReducedMotion(event.matches);
  });
}

bootstrap();
