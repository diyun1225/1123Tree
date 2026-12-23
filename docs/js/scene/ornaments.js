import * as THREE from 'three';
import { GDG_COLOR_LIST, GDG_COLORS } from '../config.js';
import { getTreeRadiusAt } from './particleTree.js';

/**
 * 產生糖果拐杖紅白斜紋貼圖
 */
function createCandyStripeTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 64;
  canvas.height = 64;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#ffffff';
  ctx.fillRect(0, 0, 64, 64);
  ctx.fillStyle = '#EA4335';
  for (let i = -64; i < 128; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + 8, 0);
    ctx.lineTo(i - 24, 64);
    ctx.lineTo(i - 32, 64);
    ctx.closePath();
    ctx.fill();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, 3);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createStarGeo(outerR = 0.145, innerR = 0.065) {
  const shape = new THREE.Shape();
  const step = Math.PI / 5;
  for (let i = 0; i < 10; i += 1) {
    const r = i % 2 === 0 ? outerR : innerR;
    const angle = i * step + Math.PI / 2;
    const x = Math.cos(angle) * r;
    const y = Math.sin(angle) * r;
    if (i === 0) shape.moveTo(x, y);
    else shape.lineTo(x, y);
  }
  shape.closePath();
  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 0.045,
    bevelEnabled: true,
    bevelThickness: 0.016,
    bevelSize: 0.014,
    bevelSegments: 2,
  });
  geo.center();
  return geo;
}

/**
 * 3D 聖誕樹掛飾系統
 * 支援 6 種立體掛飾、點樹掛上、自動掛到合適位置、數量上限、清除與星河同步漂浮
 */
export function createOrnamentManager({ baseY = -1.62, treeHeight = 3.92, maxOrnaments = 24 }) {
  const group = new THREE.Group();
  const candyTex = createCandyStripeTexture();

  // 提高掛飾的飽和度、微自發光與對比度，掛在 3D ASCII 樹上清楚又搶眼
  const shared = {
    hookMat: new THREE.MeshStandardMaterial({
      color: 0xffd54f,
      emissive: 0xb87400,
      emissiveIntensity: 0.25,
      metalness: 0.55,
      roughness: 0.22,
    }),
    whiteMat: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      emissive: 0xfff5f8,
      emissiveIntensity: 0.18,
      roughness: 0.38,
      metalness: 0.04,
    }),
    redMat: new THREE.MeshStandardMaterial({
      color: 0xff2e55,
      emissive: 0xb80f35,
      emissiveIntensity: 0.28,
      roughness: 0.28,
      metalness: 0.14,
    }),
    goldMat: new THREE.MeshStandardMaterial({
      color: 0xffd026,
      emissive: 0xf59e0b,
      emissiveIntensity: 0.42,
      metalness: 0.42,
      roughness: 0.2,
    }),
    cookieMat: new THREE.MeshStandardMaterial({
      color: 0xd47d34,
      emissive: 0x7a3d0f,
      emissiveIntensity: 0.24,
      roughness: 0.55,
      metalness: 0.04,
    }),
    candyMat: new THREE.MeshStandardMaterial({
      map: candyTex,
      emissive: 0x4a1018,
      emissiveIntensity: 0.18,
      roughness: 0.24,
      metalness: 0.08,
    }),
    baubleGeo: new THREE.SphereGeometry(0.155, 18, 16),
    capGeo: new THREE.CylinderGeometry(0.042, 0.048, 0.052, 10),
    ringGeo: new THREE.TorusGeometry(0.032, 0.01, 6, 12),
    starGeo: createStarGeo(0.165, 0.074),
  };

  let baubleColorCursor = 0;

  function addHangingLoop(target, yPos) {
    const ring = new THREE.Mesh(shared.ringGeo, shared.hookMat);
    ring.position.y = yPos;
    target.add(ring);
  }

  function buildOrnamentMesh(typeId) {
    const ornament = new THREE.Group();

    if (typeId === 'bauble') {
      const vividColors = ['#ff2e63', '#2575fc', '#ffbe0b', '#16c47f'];
      const hex = vividColors[baubleColorCursor % vividColors.length];
      baubleColorCursor += 1;
      const mat = new THREE.MeshStandardMaterial({
        color: hex,
        emissive: hex,
        emissiveIntensity: 0.26,
        roughness: 0.18,
        metalness: 0.28,
      });
      const sphere = new THREE.Mesh(shared.baubleGeo, mat);
      const cap = new THREE.Mesh(shared.capGeo, shared.hookMat);
      cap.position.y = 0.158;
      ornament.add(sphere, cap);
      addHangingLoop(ornament, 0.195);
    } else if (typeId === 'star') {
      const s1 = new THREE.Mesh(shared.starGeo, shared.goldMat);
      const s2 = new THREE.Mesh(shared.starGeo, shared.goldMat);
      s2.rotation.y = Math.PI / 2;
      ornament.add(s1, s2);
      addHangingLoop(ornament, 0.155);
    } else if (typeId === 'bell') {
      const bellBody = new THREE.Mesh(
        new THREE.CylinderGeometry(0.052, 0.118, 0.16, 16),
        shared.goldMat,
      );
      const bellRim = new THREE.Mesh(
        new THREE.TorusGeometry(0.114, 0.018, 8, 18),
        shared.goldMat,
      );
      bellRim.rotation.x = Math.PI / 2;
      bellRim.position.y = -0.078;
      const clapper = new THREE.Mesh(new THREE.SphereGeometry(0.028, 10, 8), shared.hookMat);
      clapper.position.y = -0.095;
      const bow = new THREE.Mesh(new THREE.TorusGeometry(0.036, 0.012, 6, 12), shared.redMat);
      bow.position.set(0, 0.09, 0.02);
      ornament.add(bellBody, bellRim, clapper, bow);
      addHangingLoop(ornament, 0.115);
    } else if (typeId === 'candyCane') {
      const curve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -0.15, 0),
        new THREE.Vector3(0, 0.06, 0),
        new THREE.Vector3(0.025, 0.135, 0),
        new THREE.Vector3(0.095, 0.13, 0),
        new THREE.Vector3(0.115, 0.065, 0),
      ]);
      const cane = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 18, 0.028, 8, false),
        shared.candyMat,
      );
      cane.position.x = -0.04;
      ornament.add(cane);
    } else if (typeId === 'gingerbread') {
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), shared.cookieMat);
      head.scale.set(1, 1, 0.45);
      head.position.y = 0.095;

      const torso = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.12, 0.045), shared.cookieMat);
      torso.position.y = -0.01;

      const arms = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.04, 0.04), shared.cookieMat);
      arms.position.y = 0.02;

      const leftLeg = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.09, 0.042), shared.cookieMat);
      leftLeg.position.set(-0.034, -0.105, 0);
      leftLeg.rotation.z = -0.12;

      const rightLeg = new THREE.Mesh(new THREE.BoxGeometry(0.044, 0.09, 0.042), shared.cookieMat);
      rightLeg.position.set(0.034, -0.105, 0);
      rightLeg.rotation.z = 0.12;

      const eyeGeo = new THREE.SphereGeometry(0.01, 6, 6);
      const eyeL = new THREE.Mesh(eyeGeo, shared.whiteMat);
      eyeL.position.set(-0.022, 0.105, 0.03);
      const eyeR = new THREE.Mesh(eyeGeo, shared.whiteMat);
      eyeR.position.set(0.022, 0.105, 0.03);

      const btn1 = new THREE.Mesh(new THREE.SphereGeometry(0.014, 8, 8), shared.redMat);
      btn1.position.set(0, 0.01, 0.026);
      const btn2 = new THREE.Mesh(
        new THREE.SphereGeometry(0.014, 8, 8),
        new THREE.MeshStandardMaterial({ color: GDG_COLORS.green, roughness: 0.4 }),
      );
      btn2.position.set(0, -0.035, 0.026);

      ornament.add(head, torso, arms, leftLeg, rightLeg, eyeL, eyeR, btn1, btn2);
      addHangingLoop(ornament, 0.165);
    } else {
      // 小襪子 stocking
      const leg = new THREE.Mesh(
        new THREE.CylinderGeometry(0.056, 0.052, 0.16, 12),
        shared.redMat,
      );
      leg.position.set(0, 0.01, 0);

      const foot = new THREE.Mesh(new THREE.CapsuleGeometry(0.048, 0.075, 6, 10), shared.redMat);
      foot.rotation.z = Math.PI / 2;
      foot.position.set(0.045, -0.07, 0);

      const cuff = new THREE.Mesh(
        new THREE.CylinderGeometry(0.068, 0.066, 0.052, 12),
        shared.whiteMat,
      );
      cuff.position.set(0, 0.098, 0);

      const toe = new THREE.Mesh(new THREE.SphereGeometry(0.048, 10, 8), shared.whiteMat);
      toe.position.set(0.092, -0.07, 0);

      ornament.add(leg, foot, cuff, toe);
      addHangingLoop(ornament, 0.14);
    }

    return ornament;
  }

  // 隱形聖誕樹錐體碰撞器，讓點選樹身任意位置都能精準掛上立體裝飾
  const colliderGeo = new THREE.ConeGeometry(1.64, treeHeight - 0.12, 24, 1, false);
  const colliderMat = new THREE.MeshBasicMaterial({
    visible: false,
    side: THREE.DoubleSide,
  });
  const hitMesh = new THREE.Mesh(colliderGeo, colliderMat);
  hitMesh.position.y = baseY + 0.2 + (treeHeight - 0.12) / 2;
  group.add(hitMesh);

  const items = [];
  let autoSlotIndex = 0;
  let scatterCurrent = 0;
  let scatterTarget = 0;
  let motionScale = 1;
  const tmpVec = new THREE.Vector3();

  function addAtLocalPosition(typeId, localPos) {
    if (items.length >= maxOrnaments) {
      return { ok: false, reason: 'limit', count: items.length, max: maxOrnaments };
    }

    // 計算貼合樹面略往外浮出的立體座標，讓掛飾不被 ASCII 字元蓋住、一眼就很明顯
    const clampedY = Math.max(baseY + 0.38, Math.min(baseY + treeHeight - 0.38, localPos.y));
    const hNorm = (clampedY - (baseY + 0.22)) / (treeHeight - 0.25);
    const angle = Math.atan2(localPos.z, localPos.x);
    const surfaceR = getTreeRadiusAt(Math.max(0.04, Math.min(0.95, hNorm)), angle) + 0.18;

    const treePos = new THREE.Vector3(
      Math.cos(angle) * surfaceR,
      clampedY,
      Math.sin(angle) * surfaceR,
    );

    // 星河狀態下的柔和外擴目標座標
    const galaxyR = 1.65 + Math.random() * 1.6;
    const galaxyAngle = angle + (Math.random() - 0.5) * 0.9;
    const galaxyPos = new THREE.Vector3(
      Math.cos(galaxyAngle) * galaxyR,
      clampedY + (Math.random() - 0.5) * 0.85,
      Math.sin(galaxyAngle) * galaxyR,
    );

    const mesh = buildOrnamentMesh(typeId);
    mesh.position.copy(treePos);
    // 面向樹外側，立體擺放更自然
    mesh.rotation.y = Math.atan2(treePos.x, treePos.z);
    mesh.scale.setScalar(0.01);
    group.add(mesh);

    items.push({
      typeId,
      mesh,
      treePos,
      galaxyPos,
      baseRotY: mesh.rotation.y,
      appear: 0,
      phase: Math.random() * Math.PI * 2,
    });

    return { ok: true, count: items.length, max: maxOrnaments };
  }

  /**
   * 使用黃金角分層演算法，自動挑選不重疊且均衡的樹面位置掛上裝飾
   */
  function addAuto(typeId) {
    if (items.length >= maxOrnaments) {
      return { ok: false, reason: 'limit', count: items.length, max: maxOrnaments };
    }

    const goldenAngle = 2.39996323;
    let chosenPos = null;

    for (let attempt = 0; attempt < 28; attempt += 1) {
      const idx = autoSlotIndex + attempt;
      // 均勻分佈於下中上層，稍微偏向視覺最豐富的中下段
      const tier = ((idx * 0.6180339887) % 1) * 0.78 + 0.1;
      const angle = idx * goldenAngle + (attempt * 0.31);
      const r = getTreeRadiusAt(tier, angle) + 0.08;
      const y = baseY + 0.28 + tier * (treeHeight - 0.58);
      const candidate = new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r);

      const tooClose = items.some((item) => item.treePos.distanceTo(candidate) < 0.56);
      if (!tooClose) {
        chosenPos = candidate;
        autoSlotIndex = idx + 1;
        break;
      }
    }

    if (!chosenPos) {
      const h = 0.15 + Math.random() * 0.7;
      const angle = Math.random() * Math.PI * 2;
      const r = getTreeRadiusAt(h, angle) + 0.08;
      chosenPos = new THREE.Vector3(
        Math.cos(angle) * r,
        baseY + 0.28 + h * (treeHeight - 0.58),
        Math.sin(angle) * r,
      );
    }

    return addAtLocalPosition(typeId, chosenPos);
  }

  function clearAll() {
    while (items.length > 0) {
      const entry = items.pop();
      group.remove(entry.mesh);
    }
    autoSlotIndex = 0;
    return { count: 0, max: maxOrnaments };
  }

  function setScattered(scattered) {
    scatterTarget = scattered ? 1 : 0;
  }

  function setReducedMotion(reduced) {
    motionScale = reduced ? 0.2 : 1.0;
  }

  const ORNAMENT_DISPLAY_SCALE = 1.62;

  function update(elapsed, dt = 0.016) {
    const scatterRate = 1 - Math.exp(-2.8 * dt);
    scatterCurrent += (scatterTarget - scatterCurrent) * scatterRate;
    const smoothS = scatterCurrent * scatterCurrent * (3 - 2 * scatterCurrent);

    for (const item of items) {
      if (item.appear < 1) {
        item.appear = Math.min(1, item.appear + dt * 4.2);
        const t = item.appear;
        const easeOutBack = 1 + 2.1 * Math.pow(t - 1, 3) + 1.1 * Math.pow(t - 1, 2);
        item.mesh.scale.setScalar(Math.max(0.01, easeOutBack * ORNAMENT_DISPLAY_SCALE));
      }

      tmpVec.lerpVectors(item.treePos, item.galaxyPos, smoothS);
      item.mesh.position.copy(tmpVec);
      item.mesh.position.y += Math.sin(elapsed * 1.8 + item.phase) * 0.012 * motionScale;
      item.mesh.rotation.z = Math.sin(elapsed * 1.4 + item.phase) * 0.06 * motionScale;
    }
  }

  return {
    group,
    hitMesh,
    addAtLocalPosition,
    addAuto,
    clearAll,
    setScattered,
    setReducedMotion,
    getState() {
      return { count: items.length, max: maxOrnaments };
    },
    update,
  };
}
