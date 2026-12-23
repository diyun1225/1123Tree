import * as THREE from 'three';
import { BRIGHTNESS_LEVELS, getPerformanceProfile } from '../config.js';
import { createParticleTree } from './particleTree.js';
import { createTreeGifts } from './gifts.js';
import { createSnowAtmosphere } from './snowAtmosphere.js';
import { createOrnamentManager } from './ornaments.js';

/**
 * 主 3D 聖誕樹互動場景控制器
 * 支援拖曳旋轉、下雪開關、點燈亮度、星河散開／聚攏、三種配色、3D 掛飾點擊／自動掛上與快照匯出
 */
export function createTreeScene(container, { onFirstInteract, onTreeTap } = {}) {
  const profile = getPerformanceProfile();

  const scene = new THREE.Scene();

  const width = Math.max(container.clientWidth, 1);
  const height = Math.max(container.clientHeight, 1);

  const camera = new THREE.PerspectiveCamera(40, width / height, 0.1, 40);
  camera.position.set(0, 0.62, 8.45);
  camera.lookAt(0, 0.26, 0);

  const renderer = new THREE.WebGLRenderer({
    antialias: !profile.isSmallScreen,
    alpha: true,
    preserveDrawingBuffer: false,
    powerPreference: 'high-performance',
  });
  renderer.setPixelRatio(profile.pixelRatio);
  renderer.setSize(width, height, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.06;

  container.appendChild(renderer.domElement);

  // =========================================================================
  // 柔和冬季燈光配置（隨配色微調環境色溫）
  // =========================================================================
  const hemiLight = new THREE.HemisphereLight(0xf8fcff, 0xcbe3fa, 1.45);
  scene.add(hemiLight);

  const keyLight = new THREE.DirectionalLight(0xffffff, 1.15);
  keyLight.position.set(3.8, 5.5, 4.8);
  scene.add(keyLight);

  const rimLight = new THREE.DirectionalLight(0xcfe6ff, 0.65);
  rimLight.position.set(-4.2, 3.2, -3.5);
  scene.add(rimLight);

  const themeLightTargets = {
    classic: { sky: 0xf8fcff, ground: 0xcbe3fa, rim: 0xcfe6ff },
    champagne: { sky: 0xfffaf0, ground: 0xe9d8be, rim: 0xffe5b8 },
    aurora: { sky: 0xdff5ff, ground: 0x26486e, rim: 0x7ae8ff },
  };
  const targetSky = new THREE.Color(themeLightTargets.classic.sky);
  const targetGround = new THREE.Color(themeLightTargets.classic.ground);
  const targetRim = new THREE.Color(themeLightTargets.classic.rim);

  // =========================================================================
  // 組合聖誕樹群組（後續階段可直接把掛飾掛到 treePivot 上）
  // =========================================================================
  const treePivot = new THREE.Group();
  const particleTree = createParticleTree(profile);
  const gifts = createTreeGifts(particleTree.baseY);
  const ornaments = createOrnamentManager({
    baseY: particleTree.baseY,
    maxOrnaments: profile.maxOrnaments,
  });

  treePivot.add(particleTree.group);
  // 樹下吉伊卡哇家族與掛飾一起掛載在 treeBody 裡，未召喚時隱藏，召喚瞬間跟聖誕樹一起冒出來！
  particleTree.treeBody.add(gifts.group);
  particleTree.treeBody.add(ornaments.group);
  scene.add(treePivot);

  const snow = createSnowAtmosphere(profile);
  scene.add(snow.points);

  const raycaster = new THREE.Raycaster();
  const ndcPointer = new THREE.Vector2();

  // 依據容器寬高微調相機距離，讓全寬大舞台的聖誕樹更氣派飽滿
  function updateCameraFraming(w, h) {
    const aspect = w / Math.max(h, 1);
    camera.aspect = aspect;
    if (aspect < 0.78) {
      camera.position.set(0, 0.54, 9.6);
    } else if (aspect < 1.05) {
      camera.position.set(0, 0.58, 8.8);
    } else if (aspect > 1.55) {
      camera.position.set(0, 0.52, 7.35);
    } else {
      camera.position.set(0, 0.58, 7.95);
    }
    camera.lookAt(0, 0.24, 0);
    camera.updateProjectionMatrix();
  }

  updateCameraFraming(width, height);

  // =========================================================================
  // 平順拖曳旋轉與慣性阻尼（保留手機上下滑動頁面流暢度）
  // =========================================================================
  const DEFAULT_ROTATION_Y = 0.0;
  let currentRotationY = DEFAULT_ROTATION_Y;
  let angularVelocity = 0;
  let reducedMotion = profile.reducedMotion;
  let autoRotate = !reducedMotion;
  let isResetting = false;
  let hasInteracted = false;
  let idleSwayPhase = 0;

  // 手勢旋鈕控制狀態（操作時暫停自動旋轉，放手後平順減速）
  let isGestureControlling = false;
  let gestureReleaseVelocity = 0;
  let gestureCooldown = 0;

  let activePointerId = null;
  let pointerStartX = 0;
  let pointerStartY = 0;
  let lastPointerX = 0;
  let totalDragDistance = 0;
  let dragIntent = null; // null | 'rotate' | 'scroll'

  function markInteracted() {
    if (!hasInteracted) {
      hasInteracted = true;
      onFirstInteract?.();
    }
  }

  function pickTreeLocalPoint(clientX, clientY) {
    const rect = container.getBoundingClientRect();
    if (rect.width <= 0 || rect.height <= 0) return null;
    ndcPointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
    ndcPointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;

    treePivot.updateMatrixWorld(true);
    raycaster.setFromCamera(ndcPointer, camera);
    const hits = raycaster.intersectObject(ornaments.hitMesh, false);
    if (!hits.length) return null;

    return treePivot.worldToLocal(hits[0].point.clone());
  }

  function onPointerDown(event) {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    if (event.target instanceof Element && event.target.closest('button, a, [role="button"]')) {
      return;
    }

    activePointerId = event.pointerId;
    pointerStartX = event.clientX;
    pointerStartY = event.clientY;
    lastPointerX = event.clientX;
    totalDragDistance = 0;
    dragIntent = event.pointerType === 'mouse' ? 'rotate' : null;
    isResetting = false;

    if (dragIntent === 'rotate') {
      container.classList.add('is-dragging');
      container.setPointerCapture(event.pointerId);
    }
  }

  function onPointerMove(event) {
    if (activePointerId !== event.pointerId) return;

    const totalDx = event.clientX - pointerStartX;
    const totalDy = event.clientY - pointerStartY;
    totalDragDistance = Math.hypot(totalDx, totalDy);

    if (dragIntent === null) {
      if (Math.abs(totalDx) > 8 || Math.abs(totalDy) > 8) {
        if (Math.abs(totalDx) >= Math.abs(totalDy)) {
          dragIntent = 'rotate';
          container.classList.add('is-dragging');
          try {
            container.setPointerCapture(event.pointerId);
          } catch {
            // 忽略少數瀏覽器 capture 限制
          }
        } else {
          dragIntent = 'scroll';
          return;
        }
      } else {
        return;
      }
    }

    if (dragIntent !== 'rotate') return;

    const dx = event.clientX - lastPointerX;
    lastPointerX = event.clientX;

    if (totalDragDistance < 5) return;

    const sensitivity = event.pointerType === 'touch' ? 0.0095 : 0.0075;
    const deltaAngle = dx * sensitivity;
    currentRotationY += deltaAngle;
    angularVelocity = deltaAngle * 0.72;
    markInteracted();
  }

  function endDrag(event) {
    if (activePointerId !== event.pointerId) return;
    const wasTap = event.type === 'pointerup' && totalDragDistance < 10 && dragIntent !== 'scroll';

    if (dragIntent === 'rotate' && container.hasPointerCapture?.(event.pointerId)) {
      container.releasePointerCapture(event.pointerId);
    }
    activePointerId = null;
    dragIntent = null;
    container.classList.remove('is-dragging');

    if (wasTap && onTreeTap) {
      const localPoint = pickTreeLocalPoint(event.clientX, event.clientY);
      if (localPoint) {
        onTreeTap(localPoint);
        markInteracted();
      }
    }
  }

  function onKeyDown(event) {
    if (event.key === 'ArrowLeft') {
      event.preventDefault();
      isResetting = false;
      angularVelocity -= 0.045;
      markInteracted();
    } else if (event.key === 'ArrowRight') {
      event.preventDefault();
      isResetting = false;
      angularVelocity += 0.045;
      markInteracted();
    }
  }

  container.addEventListener('pointerdown', onPointerDown);
  container.addEventListener('pointermove', onPointerMove);
  container.addEventListener('pointerup', endDrag);
  container.addEventListener('pointercancel', endDrag);
  container.addEventListener('keydown', onKeyDown);

  // =========================================================================
  // 響應式縮放與分頁節能
  // =========================================================================
  let lastViewportW = width;
  let lastViewportH = height;
  let pendingResizeRaf = 0;

  const resizeObserver = new ResizeObserver((entries) => {
    const entry = entries[0];
    if (!entry) return;
    const nextW = Math.max(Math.floor(entry.contentRect.width), 1);
    const nextH = Math.max(Math.floor(entry.contentRect.height), 1);
    if (nextW === lastViewportW && nextH === lastViewportH) return;

    lastViewportW = nextW;
    lastViewportH = nextH;

    if (pendingResizeRaf) {
      window.cancelAnimationFrame(pendingResizeRaf);
    }
    pendingResizeRaf = window.requestAnimationFrame(() => {
      pendingResizeRaf = 0;
      renderer.setSize(nextW, nextH, false);
      updateCameraFraming(nextW, nextH);
    });
  });
  resizeObserver.observe(container);

  // =========================================================================
  // 動畫主迴圈
  // =========================================================================
  let rafId = 0;
  let lastTimestamp = performance.now();
  let elapsedSeconds = 0;
  let isPaused = document.hidden;

  function renderFrame(now) {
    rafId = window.requestAnimationFrame(renderFrame);
    if (isPaused) {
      lastTimestamp = now;
      return;
    }

    const dt = Math.min((now - lastTimestamp) / 1000, 0.05);
    lastTimestamp = now;
    elapsedSeconds += dt;

    const lightColorRate = 1 - Math.exp(-4.2 * dt);
    hemiLight.color.lerp(targetSky, lightColorRate);
    hemiLight.groundColor.lerp(targetGround, lightColorRate);
    rimLight.color.lerp(targetRim, lightColorRate);

    if (gestureCooldown > 0) {
      gestureCooldown = Math.max(0, gestureCooldown - dt);
    }

    if (isResetting) {
      const diff = Math.atan2(
        Math.sin(DEFAULT_ROTATION_Y - currentRotationY),
        Math.cos(DEFAULT_ROTATION_Y - currentRotationY),
      );
      currentRotationY += diff * Math.min(1, dt * 6.0);
      angularVelocity *= 0.8;
      if (Math.abs(diff) < 0.004) {
        currentRotationY = DEFAULT_ROTATION_Y;
        isResetting = false;
      }
    } else if (dragIntent !== 'rotate') {
      if (isGestureControlling) {
        // 手勢操作期間，完全暫停展示用自動旋轉與慣性干擾；若靜止微衰減釋放速度
        gestureReleaseVelocity *= Math.pow(0.08, dt);
      } else {
        // 滑鼠放開或手勢放開後的平順減速阻尼
        currentRotationY += angularVelocity;
        angularVelocity *= Math.pow(0.06, dt);
        if (Math.abs(angularVelocity) < 0.0001) {
          angularVelocity = 0;
        }

        if (autoRotate && gestureCooldown <= 0 && Math.abs(angularVelocity) < 0.006) {
          // 可愛正面輕輕搖擺展示 3D 立體感（仍可用滑鼠/觸控自由 360 度拖曳旋轉）
          const swaySpeed = reducedMotion ? 0.32 : 0.95;
          idleSwayPhase += dt * swaySpeed;
          const targetSway = Math.sin(idleSwayPhase) * (reducedMotion ? 0.14 : 0.34);
          const swayDiff = targetSway - currentRotationY;
          if (Math.abs(swayDiff) < 0.9) {
            currentRotationY += swayDiff * Math.min(1, dt * 2.4);
          } else {
            currentRotationY += dt * (reducedMotion ? 0.08 : 0.28);
          }
        }
      }
    }

    treePivot.rotation.y = currentRotationY;
    particleTree.update(elapsedSeconds, dt);
    gifts.update(dt);
    ornaments.update(elapsedSeconds, dt);
    snow.update(elapsedSeconds, dt);

    renderer.render(scene, camera);
  }

  function onVisibilityChange() {
    isPaused = document.hidden;
    if (!isPaused) {
      lastTimestamp = performance.now();
    }
  }

  document.addEventListener('visibilitychange', onVisibilityChange);
  rafId = window.requestAnimationFrame(renderFrame);

  // =========================================================================
  // 公開場景控制 API
  // =========================================================================
  function setTheme(themeId) {
    const lights = themeLightTargets[themeId];
    if (lights) {
      targetSky.setHex(lights.sky);
      targetGround.setHex(lights.ground);
      targetRim.setHex(lights.rim);
    }
    particleTree.setTheme(themeId);
    gifts.setTheme(themeId);
    snow.setTheme(themeId);
  }

  function setReducedMotion(enabled) {
    reducedMotion = Boolean(enabled);
    particleTree.setReducedMotion(reducedMotion);
    ornaments.setReducedMotion(reducedMotion);
    snow.setReducedMotion(reducedMotion);
  }

  /**
   * 輸出目前 3D 聖誕樹與掛飾的純淨快照（僅含 WebGL 場景，不含任何按鈕或 UI）
   */
  function captureTreeSnapshot(targetWidth = 960, targetHeight = 980) {
    const prevAspect = camera.aspect;
    const prevPos = camera.position.clone();
    const prevWidth = lastViewportW;
    const prevHeight = lastViewportH;
    const prevDpr = renderer.getPixelRatio();

    renderer.setPixelRatio(1);
    renderer.setSize(targetWidth, targetHeight, false);
    camera.aspect = targetWidth / targetHeight;
    camera.position.set(0, 0.52, 8.2);
    camera.lookAt(0, 0.22, 0);
    camera.updateProjectionMatrix();

    renderer.render(scene, camera);

    const snapshotCanvas = document.createElement('canvas');
    snapshotCanvas.width = targetWidth;
    snapshotCanvas.height = targetHeight;
    const ctx = snapshotCanvas.getContext('2d');
    ctx.drawImage(renderer.domElement, 0, 0, targetWidth, targetHeight);

    // 立即還原原本畫布尺寸與相機
    renderer.setPixelRatio(prevDpr);
    renderer.setSize(prevWidth, prevHeight, false);
    camera.aspect = prevAspect;
    camera.position.copy(prevPos);
    camera.lookAt(0, 0.26, 0);
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);

    return snapshotCanvas;
  }

  return {
    getAutoRotate() {
      return autoRotate;
    },
    setAutoRotate(enabled) {
      autoRotate = Boolean(enabled);
    },
    rotateBy(deltaRadians) {
      isResetting = false;
      currentRotationY += deltaRadians;
    },
    spin(velocity) {
      isResetting = false;
      angularVelocity += velocity;
    },
    resetRotation() {
      angularVelocity = 0;
      gestureReleaseVelocity = 0;
      isGestureControlling = false;
      isResetting = true;
    },
    applyGestureDial({ active = false, deltaRad = 0, justReleased = false } = {}) {
      // 若使用者正用滑鼠拖曳，不互相搶奪旋轉權
      if (dragIntent === 'rotate') return;

      if (active) {
        isGestureControlling = true;
        isResetting = false;
        gestureCooldown = 1.6;
        angularVelocity = 0;

        if (deltaRad !== 0) {
          currentRotationY += deltaRad;
          // 記錄柔和末速度（每幀步長折算為 60fps 慣性速度），放手時自然平順滑停
          const targetReleaseVel = Math.max(-0.075, Math.min(0.075, deltaRad * 0.28));
          gestureReleaseVelocity += (targetReleaseVel - gestureReleaseVelocity) * 0.45;
          markInteracted();
        }
      } else {
        if (isGestureControlling || justReleased) {
          angularVelocity = Math.max(-0.075, Math.min(0.075, gestureReleaseVelocity));
          gestureCooldown = 1.6;
        }
        isGestureControlling = false;
        gestureReleaseVelocity = 0;
      }
    },
    setSnowEnabled(enabled) {
      snow.setEnabled(Boolean(enabled));
    },
    setBrightness(levelConfig) {
      particleTree.setBrightness(levelConfig);
    },
    setLightMode(modeId) {
      particleTree.setLightMode(modeId);
    },
    setFormation(formationId) {
      particleTree.setFormation(formationId);
      ornaments.setScattered(formationId !== 'tree');
    },
    setSummoned(summoned) {
      particleTree.setSummoned(Boolean(summoned));
    },
    triggerBurst() {
      particleTree.triggerBurst();
    },
    setScattered(scattered) {
      particleTree.setFormation(scattered ? 'galaxy' : 'tree');
      ornaments.setScattered(Boolean(scattered));
    },
    addOrnamentAt(typeId, localPos) {
      return ornaments.addAtLocalPosition(typeId, localPos);
    },
    addOrnamentAuto(typeId) {
      return ornaments.addAuto(typeId);
    },
    clearOrnaments() {
      return ornaments.clearAll();
    },
    getOrnamentState() {
      return ornaments.getState();
    },
    setTheme,
    setReducedMotion,
    captureTreeSnapshot,
    resetScene() {
      angularVelocity = 0;
      isResetting = true;
      autoRotate = !reducedMotion;
      snow.setEnabled(true);
      particleTree.setSummoned(false);
      particleTree.setBrightness(BRIGHTNESS_LEVELS[0]);
      particleTree.setLightMode('twinkle');
      particleTree.setFormation('tree');
      ornaments.setScattered(false);
      setTheme('classic');
    },
    destroy() {
      window.cancelAnimationFrame(rafId);
      if (pendingResizeRaf) {
        window.cancelAnimationFrame(pendingResizeRaf);
      }
      resizeObserver.disconnect();
      document.removeEventListener('visibilitychange', onVisibilityChange);
      container.removeEventListener('pointerdown', onPointerDown);
      container.removeEventListener('pointermove', onPointerMove);
      container.removeEventListener('pointerup', endDrag);
      container.removeEventListener('pointercancel', endDrag);
      container.removeEventListener('keydown', onKeyDown);
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
