import * as THREE from 'three';
import { BRIGHTNESS_LEVELS, COLOR_THEMES } from '../config.js';

/**
 * 產生 4×4 ASCII 字元圖集貼圖（純白字元＋透明底，由 Shader 著色，支援 3D 空間立體 ASCII 聖誕樹）
 */
function createAsciiAtlasTexture() {
  const glyphs = [
    '^', '*', '+', '/',
    '\\', '~', '#', ':',
    '<', '>', '{', '}',
    'o', '@', '★', '♥',
  ];
  const grid = 4;
  const cell = 128;
  const size = grid * cell;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');

  ctx.clearRect(0, 0, size, size);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = '800 84px "JetBrains Mono", "SF Mono", Menlo, Consolas, monospace';

  glyphs.forEach((ch, idx) => {
    const col = idx % grid;
    const row = Math.floor(idx / grid);
    const cx = col * cell + cell / 2;
    const cy = row * cell + cell / 2 + 4;
    ctx.fillText(ch, cx, cy);
  });

  const tex = new THREE.CanvasTexture(canvas);
  // 配合 gl_PointCoord (y=0 在上方)，關閉 flipY 讓所有 ASCII 字元正向顯示
  tex.flipY = false;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.magFilter = THREE.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}

/**
 * 產生柔和發光圓形貼圖（用於星星光暈與地面柔和陰影）
 */
function createRadialTexture(stops, size = 128) {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  const half = size / 2;
  const gradient = ctx.createRadialGradient(half, half, 0, half, half, half);

  for (const [offset, color] of stops) {
    gradient.addColorStop(offset, color);
  }

  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, size, size);

  const texture = new THREE.CanvasTexture(canvas);
  texture.needsUpdate = true;
  return texture;
}

/**
 * 建立 3D 五芒星形狀
 */
function createStarShape(outerRadius = 0.32, innerRadius = 0.14, points = 5) {
  const shape = new THREE.Shape();
  const step = Math.PI / points;

  for (let i = 0; i < points * 2; i += 1) {
    const radius = i % 2 === 0 ? outerRadius : innerRadius;
    const angle = i * step + Math.PI / 2;
    const x = Math.cos(angle) * radius;
    const y = Math.sin(angle) * radius;
    if (i === 0) {
      shape.moveTo(x, y);
    } else {
      shape.lineTo(x, y);
    }
  }
  shape.closePath();
  return shape;
}

/**
 * 取得特定高度的聖誕樹半徑（胖嘟嘟可愛手繪風寬下擺層次松枝）
 */
export function getTreeRadiusAt(heightNorm, angle = 0) {
  const maxBaseRadius = 1.88;
  const tiers = 6.2;
  const taper = Math.pow(Math.max(0, 1 - heightNorm), 0.92);
  const tierPhase = (heightNorm * tiers) % 1;
  const tierFlare = 0.8 + 0.28 * Math.pow(1 - tierPhase, 0.72);
  const lobeCount = 7;
  const lobeWave = 0.94 + 0.08 * Math.sin(angle * lobeCount + Math.floor(heightNorm * tiers) * 1.15);

  return Math.max(0.06, maxBaseRadius * taper * tierFlare * lobeWave);
}

/**
 * 產生三旋臂星河座標（讓粒子平滑散開成優雅立體星雲）
 */
function createGalaxyPoint(index, total) {
  const arms = 3;
  const armIndex = index % arms;
  const progress = Math.pow(Math.random(), 0.72);
  const radius = 0.55 + progress * 2.95;
  const baseAngle = (armIndex / arms) * Math.PI * 2;
  const spiralTwist = radius * 1.18;
  const scatterAngle = (Math.random() - 0.5) * (0.48 + progress * 0.45);
  const angle = baseAngle + spiralTwist + scatterAngle;

  let x = Math.cos(angle) * radius;
  let z = Math.sin(angle) * radius;
  // 星河中央略厚、外緣輕盈飄浮，並帶微微傾斜角度
  let y = (Math.random() - 0.5) * (1.55 - progress * 0.65) + 0.48;

  // 輕微傾斜星河平面（約 16 度）
  const tilt = 0.28;
  const cosT = Math.cos(tilt);
  const sinT = Math.sin(tilt);
  const tiltedY = y * cosT - z * sinT;
  const tiltedZ = y * sinT + z * cosT;
  y = tiltedY;
  z = tiltedZ;

  // 確保整體粒子仍舒適分佈在鏡頭視野中
  const clampScale = total > 0 ? 1 : 1;
  return [x * clampScale, y, z * clampScale];
}

/**
 * 產生純 3D ASCII 愛心點雲座標（高密度銳利心形輪廓＋澎澎立體前後曲面，無實心塊遮擋！）
 */
function createHeartPoint(index, total) {
  // 黃金角＋均勻角度分布，讓 3,200 個 ASCII 字元把整個立體愛心填得均勻又銳利
  const t = (index / Math.max(1, total)) * Math.PI * 2 + (Math.random() - 0.5) * 0.08;
  const rawX = 16 * Math.pow(Math.sin(t), 3);
  const rawY =
    13 * Math.cos(t) -
    5 * Math.cos(2 * t) -
    2 * Math.cos(3 * t) -
    Math.cos(4 * t);

  // 55% 緊密勾勒立體心形外框輪廓，45% 均勻分布於澎澎立體表面
  const isRim = Math.random() < 0.55;
  const radial = isRim ? 0.84 + Math.random() * 0.18 : 0.14 + Math.sqrt(Math.random()) * 0.72;

  const scale = 0.108;
  const x = rawX * scale * radial;
  const y = rawY * scale * radial + 0.34;

  // 澎澎立體前後厚度：越靠中心越圓潤飽滿，邊緣自然收攏成心形稜線
  const maxZ = Math.sqrt(Math.max(0.03, 1 - Math.min(1, radial * radial * 0.88))) * 0.76;
  const zSign = Math.random() < 0.5 ? 1 : -1;
  const z = isRim
    ? (Math.random() * 2 - 1) * maxZ
    : zSign * maxZ * (0.72 + Math.random() * 0.28);

  return [x, y, z];
}

/**
 * 產生純 3D ASCII 奶蛋點雲座標（68% 銳利蛋殼外輪廓＋32% 立體內層，無實心球遮擋！）
 */
function createNaidanEggPoint() {
  const u = Math.random() * Math.PI * 2;
  const v = Math.acos(2 * Math.random() - 1);
  // v=0 為蛋頂、v=π 為蛋底；上半部收窄、下半部飽滿圓潤
  const normY = Math.cos(v);
  const eggWidthProfile = 1.0 - 0.26 * Math.max(0, normY) + 0.1 * Math.max(0, -normY);
  const isShell = Math.random() < 0.68;
  const shell = isShell ? 0.88 + Math.random() * 0.14 : 0.25 + Math.sqrt(Math.random()) * 0.62;
  const rx = 1.46 * eggWidthProfile * shell;
  const ry = 1.72 * shell;
  const rz = 1.32 * eggWidthProfile * shell;

  return [
    Math.sin(v) * Math.cos(u) * rx,
    normY * ry + 0.08,
    Math.sin(v) * Math.sin(u) * rz,
  ];
}

/**
 * 依主題與粒子角色計算目標顏色
 */
function computeParticleColor(role, theme, outColor) {
  const foliageColors = theme.foliage.map((hex) => new THREE.Color(hex));
  const frostColor = new THREE.Color(theme.frost);

  if (role.isInner) {
    outColor.copy(foliageColors[role.innerIndex]);
  } else if (role.isFrost) {
    outColor.copy(frostColor).lerp(foliageColors[4], role.frostBlend);
  } else {
    outColor.copy(foliageColors[role.outerIndex]);
  }
}

/**
 * 建立立體粒子聖誕樹、頂部發光星星、螺旋燈串與雪地底座
 * 支援：星河散開/聚攏、燈光亮度切換、三種配色平滑漸變、reduced-motion 降強度
 */
export function createParticleTree(profile) {
  const root = new THREE.Group();
  // 樹本體群組（未召喚前隱藏，召喚瞬間從雪地旋轉綻放冒出！）
  const treeBody = new THREE.Group();
  root.add(treeBody);

  const baseY = -1.62;
  const treeHeight = 3.92;
  const topY = baseY + treeHeight;

  let activeTheme = COLOR_THEMES.classic;
  let activeBrightness = BRIGHTNESS_LEVELS[0];

  // =========================================================================
  // 1. 雪地底座（永遠保留作為召喚舞台）與樹幹
  // =========================================================================
  const snowMoundGeo = new THREE.CylinderGeometry(1.92, 2.18, 0.24, 48);
  const snowMoundMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(activeTheme.moundColor),
    roughness: 0.92,
    metalness: 0.02,
  });
  const snowMound = new THREE.Mesh(snowMoundGeo, snowMoundMat);
  snowMound.position.y = baseY - 0.36;
  root.add(snowMound);

  const shadowTex = createRadialTexture([
    [0, 'rgba(186, 86, 134, 0.2)'],
    [0.45, 'rgba(219, 118, 166, 0.1)'],
    [0.78, 'rgba(244, 164, 197, 0.04)'],
    [1, 'rgba(244, 164, 197, 0)'],
  ]);
  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: shadowTex,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  });
  const contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 4.3), contactShadowMat);
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = baseY - 0.235;
  root.add(contactShadow);

  const trunkGeo = new THREE.CylinderGeometry(0.16, 0.25, 0.78, 18);
  const trunkMat = new THREE.MeshStandardMaterial({
    color: 0xb5836b,
    roughness: 0.84,
    metalness: 0.04,
    transparent: true,
    opacity: 1,
  });
  const trunk = new THREE.Mesh(trunkGeo, trunkMat);
  trunk.position.y = baseY + 0.06;
  treeBody.add(trunk);

  // 移除厚重實心綠錐，改由純粹立體 3D ASCII 字元粒子構成清爽可愛的復古 BBS 聖誕樹
  const plushCoreGroup = new THREE.Group();
  const plushCoreMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(activeTheme.coreColor || activeTheme.foliage[2]),
    transparent: true,
    opacity: 0,
  });
  plushCoreGroup.visible = false;

  // =========================================================================
  // 2. 粒子松針主體（同時具備樹形與星河座標 + 雙色屬性供 GPU 平滑漸變）
  // =========================================================================
  const count = profile.treeParticleCount;
  const positions = new Float32Array(count * 3);
  const galaxyPositions = new Float32Array(count * 3);
  const heartPositions = new Float32Array(count * 3);
  const naidanPositions = new Float32Array(count * 3);
  const colorsFrom = new Float32Array(count * 3);
  const colorsTo = new Float32Array(count * 3);
  const galaxyAccentFrom = new Float32Array(count * 3);
  const galaxyAccentTo = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const phases = new Float32Array(count);
  const heightNorms = new Float32Array(count);
  const glyphIndices = new Float32Array(count);
  const particleRoles = new Array(count);

  const tmpColor = new THREE.Color();
  const initialAccentColors = activeTheme.galaxyAccent.map((hex) => new THREE.Color(hex));
  const asciiAtlasTex = createAsciiAtlasTexture();

  // 提高 ASCII 層數與外殼密度，讓立體 ASCII 聖誕樹更飽滿豐厚
  const asciiRows = 28;

  for (let i = 0; i < count; i += 1) {
    // 82% 排成層次分明的立體 ASCII 橫列，18% 散佈內部增加 3D 厚度
    const isStructuredRow = Math.random() < 0.82;
    const rowIdx = Math.floor(Math.random() * asciiRows);
    const u = Math.random();
    const h = isStructuredRow
      ? Math.min(0.98, Math.max(0.02, (rowIdx + (Math.random() - 0.5) * 0.25) / asciiRows))
      : 1 - Math.pow(1 - u, 0.68);
    const angle = Math.random() * Math.PI * 2;
    const outerR = getTreeRadiusAt(h, angle);

    const isOuterShell = isStructuredRow || Math.random() < 0.75;
    const radialFactor = isOuterShell
      ? 0.82 + Math.random() * 0.2
      : 0.24 + Math.random() * 0.56;
    const radius = outerR * radialFactor;

    const y = baseY + 0.24 + h * (treeHeight - 0.28);

    positions[i * 3] = Math.cos(angle) * radius;
    positions[i * 3 + 1] = y;
    positions[i * 3 + 2] = Math.sin(angle) * radius;

    const [gx, gy, gz] = createGalaxyPoint(i, count);
    galaxyPositions[i * 3] = gx;
    galaxyPositions[i * 3 + 1] = gy;
    galaxyPositions[i * 3 + 2] = gz;

    const [hx, hy, hz] = createHeartPoint(i, count);
    heartPositions[i * 3] = hx;
    heartPositions[i * 3 + 1] = hy;
    heartPositions[i * 3 + 2] = hz;

    const [nx, ny, nz] = createNaidanEggPoint();
    naidanPositions[i * 3] = nx;
    naidanPositions[i * 3 + 1] = ny;
    naidanPositions[i * 3 + 2] = nz;

    // 依角色挑選可愛 ASCII 符號：大部分為 ^ * + / \ ~，點綴 < > { } 與 ♥ ★ @ o
    const rPick = Math.random();
    let glyphIdx;
    let isCuteAccent = false;
    if (rPick < 0.62) {
      glyphIdx = Math.floor(Math.random() * 7); // ^ * + / \ ~ #
    } else if (rPick < 0.80) {
      glyphIdx = 7 + Math.floor(Math.random() * 5); // : < > { }
      isCuteAccent = Math.random() < 0.45;
    } else {
      glyphIdx = 12 + Math.floor(Math.random() * 4); // o @ ★ ♥
      isCuteAccent = true;
    }
    glyphIndices[i] = glyphIdx;

    const role = {
      isInner: !isOuterShell,
      innerIndex: Math.random() < 0.5 ? 0 : 1,
      isFrost: isCuteAccent,
      frostBlend: 0,
      outerIndex: Math.min(5, 1 + Math.floor((h * 0.55 + Math.random() * 0.55) * 3.6)),
      accentIndex: i % 4,
    };
    particleRoles[i] = role;

    const acc = initialAccentColors[role.accentIndex];
    if (isCuteAccent) {
      // 裝飾符號（♥ ★ @ o <>）直接用可愛馬卡龍粉/黃/藍/薄荷色，字元清晰繽紛！
      tmpColor.copy(acc);
    } else {
      computeParticleColor(role, activeTheme, tmpColor);
    }
    colorsFrom[i * 3] = tmpColor.r;
    colorsFrom[i * 3 + 1] = tmpColor.g;
    colorsFrom[i * 3 + 2] = tmpColor.b;
    colorsTo[i * 3] = tmpColor.r;
    colorsTo[i * 3 + 1] = tmpColor.g;
    colorsTo[i * 3 + 2] = tmpColor.b;

    galaxyAccentFrom[i * 3] = acc.r;
    galaxyAccentFrom[i * 3 + 1] = acc.g;
    galaxyAccentFrom[i * 3 + 2] = acc.b;
    galaxyAccentTo[i * 3] = acc.r;
    galaxyAccentTo[i * 3 + 1] = acc.g;
    galaxyAccentTo[i * 3 + 2] = acc.b;

    const baseSize = profile.isSmallScreen ? 23.0 : 21.5;
    sizes[i] = (baseSize + Math.random() * 11.5) * (isCuteAccent ? 1.15 : 1.0);
    phases[i] = Math.random() * Math.PI * 2;
    heightNorms[i] = h;
  }

  const foliageGeo = new THREE.BufferGeometry();
  foliageGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  foliageGeo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(galaxyPositions, 3));
  foliageGeo.setAttribute('aHeartPos', new THREE.BufferAttribute(heartPositions, 3));
  foliageGeo.setAttribute('aNaidanPos', new THREE.BufferAttribute(naidanPositions, 3));
  foliageGeo.setAttribute('aColorFrom', new THREE.BufferAttribute(colorsFrom, 3));
  foliageGeo.setAttribute('aColorTo', new THREE.BufferAttribute(colorsTo, 3));
  foliageGeo.setAttribute('aAccentFrom', new THREE.BufferAttribute(galaxyAccentFrom, 3));
  foliageGeo.setAttribute('aAccentTo', new THREE.BufferAttribute(galaxyAccentTo, 3));
  foliageGeo.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  foliageGeo.setAttribute('aPhase', new THREE.BufferAttribute(phases, 1));
  foliageGeo.setAttribute('aHeightNorm', new THREE.BufferAttribute(heightNorms, 1));
  foliageGeo.setAttribute('aGlyph', new THREE.BufferAttribute(glyphIndices, 1));

  const foliageMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: profile.pixelRatio },
      uScatter: { value: 0 },
      uHeart: { value: 0 },
      uNaidan: { value: 0 },
      uColorMix: { value: 1 },
      uMotionScale: { value: profile.reducedMotion ? 0.2 : 1.0 },
      uSwirlStrength: { value: profile.reducedMotion ? 0.25 : 1.55 },
      uBrightness: { value: 1.0 },
      uAtlas: { value: asciiAtlasTex },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aGalaxyPos;
      attribute vec3 aHeartPos;
      attribute vec3 aNaidanPos;
      attribute vec3 aColorFrom;
      attribute vec3 aColorTo;
      attribute vec3 aAccentFrom;
      attribute vec3 aAccentTo;
      attribute float aSize;
      attribute float aPhase;
      attribute float aHeightNorm;
      attribute float aGlyph;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uScatter;
      uniform float uHeart;
      uniform float uNaidan;
      uniform float uColorMix;
      uniform float uMotionScale;
      uniform float uSwirlStrength;
      uniform float uBrightness;

      varying vec3 vColor;
      varying float vAlpha;
      varying float vGlyph;

      void main() {
        float s = clamp(uScatter, 0.0, 1.0);
        float h = clamp(uHeart, 0.0, 1.0);
        float n = clamp(uNaidan, 0.0, 1.0);
        float smoothS = s * s * (3.0 - 2.0 * s);
        float smoothH = h * h * (3.0 - 2.0 * h);
        float smoothN = n * n * (3.0 - 2.0 * n);

        vec3 basePos = mix(position, aGalaxyPos, smoothS);
        basePos = mix(basePos, aHeartPos, smoothH);
        vec3 pos = mix(basePos, aNaidanPos, smoothN);

        // 愛心形態加入溫暖心跳律動
        float heartbeat = 1.0 + sin(uTime * 3.8) * 0.03 * smoothH * uMotionScale;
        pos *= heartbeat;

        float swirlAmount = max(
          sin(smoothS * 3.14159265),
          max(sin(smoothH * 3.14159265), sin(smoothN * 3.14159265)) * 0.82
        );
        float swirl = swirlAmount * uSwirlStrength * (0.45 + 0.55 * (1.0 - aHeightNorm));
        float cs = cos(swirl);
        float sn = sin(swirl);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

        float solidMorph = max(smoothH, smoothN);
        float driftScale = mix(0.012, 0.055, smoothS) * (1.0 - solidMorph * 0.55) * uMotionScale;
        pos.x += sin(uTime * 1.25 + aPhase + pos.y * 1.2) * driftScale;
        pos.y += sin(uTime * 0.9 + aPhase * 1.3) * driftScale * 0.7;
        pos.z += cos(uTime * 1.05 + aPhase) * driftScale;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float twinkle = sin(uTime * (2.0 + smoothS * 1.1) + aPhase);
        float pulse = 0.94 + 0.1 * twinkle * uMotionScale;
        float shapeScale = mix(mix(1.0, 0.92, smoothS), 0.96, solidMorph);
        gl_PointSize = aSize * pulse * shapeScale * uPixelRatio * (5.3 / max(1.5, -mvPosition.z));

        vec3 baseCol = mix(aColorFrom, aColorTo, uColorMix);
        vec3 accentCol = mix(aAccentFrom, aAccentTo, uColorMix);
        float cosmicBlend = smoothS * (0.38 + 0.18 * (0.5 + 0.5 * twinkle));
        vec3 col = mix(baseCol, accentCol, cosmicBlend);

        // 純 ASCII 愛心（莓果草莓粉）與純 ASCII 奶蛋（濃郁焦糖金黃，淡粉底上超清晰！）
        vec3 heartTint = mix(vec3(0.84, 0.11, 0.42), vec3(1.0, 0.36, 0.66), clamp((pos.y + 1.4) / 3.2, 0.0, 1.0));
        vec3 naidanTint = mix(vec3(0.82, 0.48, 0.02), vec3(0.98, 0.72, 0.08), clamp((pos.y + 1.6) / 3.4, 0.0, 1.0));
        col = mix(col, heartTint, smoothH * 0.78);
        col = mix(col, naidanTint, smoothN * 0.86);

        vColor = clamp(col + vec3(0.05) * max(smoothS, solidMorph) * uBrightness, 0.0, 1.0);
        vAlpha = mix(0.95, 0.86, smoothS);
        vGlyph = aGlyph;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uAtlas;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vGlyph;

      void main() {
        float idx = floor(vGlyph + 0.5);
        float col = mod(idx, 4.0);
        float row = floor(idx / 4.0);
        vec2 cellUv = (vec2(col, row) + gl_PointCoord) / 4.0;
        vec4 texel = texture2D(uAtlas, cellUv);
        if (texel.a < 0.12) discard;

        gl_FragColor = vec4(vColor, texel.a * vAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const foliagePoints = new THREE.Points(foliageGeo, foliageMat);
  treeBody.add(foliagePoints);

  // =========================================================================
  // 3. 螺旋燈串（細緻燈線 + 實體燈泡 + 柔光光暈，可同步散開成星河亮星）
  // =========================================================================
  const spiralCurvePoints = [];
  const spiralTurns = 4.65;
  const curveSteps = 140;

  for (let i = 0; i <= curveSteps; i += 1) {
    const t = i / curveSteps;
    const h = 0.05 + t * 0.9;
    const angle = t * Math.PI * 2 * spiralTurns;
    const r = getTreeRadiusAt(h, angle) + 0.075;
    const y = baseY + 0.24 + h * (treeHeight - 0.34);
    spiralCurvePoints.push(new THREE.Vector3(Math.cos(angle) * r, y, Math.sin(angle) * r));
  }

  const spiralCurve = new THREE.CatmullRomCurve3(spiralCurvePoints);
  const wireGeo = new THREE.TubeGeometry(spiralCurve, 130, 0.011, 6, false);
  const wireMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(activeTheme.wireColor),
    roughness: 0.55,
    metalness: 0.25,
    transparent: true,
    opacity: 0.55,
  });
  const spiralWire = new THREE.Mesh(wireGeo, wireMat);
  treeBody.add(spiralWire);

  const bulbCount = profile.spiralBulbCount;
  const bulbGeo = new THREE.SphereGeometry(0.052, 12, 10);
  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffffff });
  const bulbInstances = new THREE.InstancedMesh(bulbGeo, bulbMat, bulbCount);

  const haloPositions = new Float32Array(bulbCount * 3);
  const haloGalaxyPositions = new Float32Array(bulbCount * 3);
  const haloHeartPositions = new Float32Array(bulbCount * 3);
  const haloNaidanPositions = new Float32Array(bulbCount * 3);
  const haloColorsFrom = new Float32Array(bulbCount * 3);
  const haloColorsTo = new Float32Array(bulbCount * 3);
  const haloPhases = new Float32Array(bulbCount);
  const haloOrder = new Float32Array(bulbCount);

  const bulbData = [];
  const dummy = new THREE.Object3D();

  for (let i = 0; i < bulbCount; i += 1) {
    const t = i / (bulbCount - 1);
    const treePos = spiralCurve.getPointAt(t);
    const radialOut = new THREE.Vector3(treePos.x, 0, treePos.z).normalize().multiplyScalar(0.032);
    treePos.add(radialOut);

    const [gx, gy, gz] = createGalaxyPoint(i * 3 + 1, bulbCount);
    const galaxyPos = new THREE.Vector3(gx * 1.04, gy + 0.1, gz * 1.04);

    const [hx, hy, hz] = createHeartPoint(i, bulbCount);
    const heartPos = new THREE.Vector3(hx * 1.05, hy, hz * 1.05);

    const [nx, ny, nz] = createNaidanEggPoint();
    const naidanPos = new THREE.Vector3(nx * 1.05, ny, nz * 1.05);

    dummy.position.copy(treePos);
    dummy.scale.setScalar(1);
    dummy.updateMatrix();
    bulbInstances.setMatrixAt(i, dummy.matrix);

    const colorHex = activeTheme.bulbs[i % activeTheme.bulbs.length];
    const bulbColor = new THREE.Color(colorHex);
    bulbInstances.setColorAt(i, bulbColor);

    haloPositions[i * 3] = treePos.x;
    haloPositions[i * 3 + 1] = treePos.y;
    haloPositions[i * 3 + 2] = treePos.z;

    haloGalaxyPositions[i * 3] = galaxyPos.x;
    haloGalaxyPositions[i * 3 + 1] = galaxyPos.y;
    haloGalaxyPositions[i * 3 + 2] = galaxyPos.z;

    haloHeartPositions[i * 3] = heartPos.x;
    haloHeartPositions[i * 3 + 1] = heartPos.y;
    haloHeartPositions[i * 3 + 2] = heartPos.z;

    haloNaidanPositions[i * 3] = naidanPos.x;
    haloNaidanPositions[i * 3 + 1] = naidanPos.y;
    haloNaidanPositions[i * 3 + 2] = naidanPos.z;

    haloColorsFrom[i * 3] = bulbColor.r;
    haloColorsFrom[i * 3 + 1] = bulbColor.g;
    haloColorsFrom[i * 3 + 2] = bulbColor.b;
    haloColorsTo[i * 3] = bulbColor.r;
    haloColorsTo[i * 3 + 1] = bulbColor.g;
    haloColorsTo[i * 3 + 2] = bulbColor.b;

    const phase = i * 0.72 + (i % 4) * 1.1;
    haloPhases[i] = phase;
    haloOrder[i] = t;

    bulbData.push({
      treePos,
      galaxyPos,
      heartPos,
      naidanPos,
      phase,
      order: t,
      currentColor: bulbColor.clone(),
      targetColor: bulbColor.clone(),
      colorSlot: i % 4,
    });
  }

  bulbInstances.instanceMatrix.needsUpdate = true;
  if (bulbInstances.instanceColor) {
    bulbInstances.instanceColor.needsUpdate = true;
  }
  treeBody.add(bulbInstances);

  const haloGeo = new THREE.BufferGeometry();
  haloGeo.setAttribute('position', new THREE.BufferAttribute(haloPositions, 3));
  haloGeo.setAttribute('aGalaxyPos', new THREE.BufferAttribute(haloGalaxyPositions, 3));
  haloGeo.setAttribute('aHeartPos', new THREE.BufferAttribute(haloHeartPositions, 3));
  haloGeo.setAttribute('aNaidanPos', new THREE.BufferAttribute(haloNaidanPositions, 3));
  haloGeo.setAttribute('aColorFrom', new THREE.BufferAttribute(haloColorsFrom, 3));
  haloGeo.setAttribute('aColorTo', new THREE.BufferAttribute(haloColorsTo, 3));
  haloGeo.setAttribute('aPhase', new THREE.BufferAttribute(haloPhases, 1));
  haloGeo.setAttribute('aOrder', new THREE.BufferAttribute(haloOrder, 1));

  const haloMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uMode: { value: 0 },
      uPixelRatio: { value: profile.pixelRatio },
      uScatter: { value: 0 },
      uHeart: { value: 0 },
      uNaidan: { value: 0 },
      uColorMix: { value: 1 },
      uHaloOpacity: { value: activeBrightness.haloOpacity },
      uMotionScale: { value: profile.reducedMotion ? 0.2 : 1.0 },
      uSwirlStrength: { value: profile.reducedMotion ? 0.25 : 1.55 },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aGalaxyPos;
      attribute vec3 aHeartPos;
      attribute vec3 aNaidanPos;
      attribute vec3 aColorFrom;
      attribute vec3 aColorTo;
      attribute float aPhase;
      attribute float aOrder;

      uniform float uTime;
      uniform float uMode;
      uniform float uPixelRatio;
      uniform float uScatter;
      uniform float uHeart;
      uniform float uNaidan;
      uniform float uColorMix;
      uniform float uMotionScale;
      uniform float uSwirlStrength;

      varying vec3 vColor;
      varying float vStrength;

      void main() {
        float s = clamp(uScatter, 0.0, 1.0);
        float h = clamp(uHeart, 0.0, 1.0);
        float n = clamp(uNaidan, 0.0, 1.0);
        float smoothS = s * s * (3.0 - 2.0 * s);
        float smoothH = h * h * (3.0 - 2.0 * h);
        float smoothN = n * n * (3.0 - 2.0 * n);

        vec3 basePos = mix(position, aGalaxyPos, smoothS);
        basePos = mix(basePos, aHeartPos, smoothH);
        vec3 pos = mix(basePos, aNaidanPos, smoothN);

        float swirlAmount = max(
          sin(smoothS * 3.14159265),
          max(sin(smoothH * 3.14159265), sin(smoothN * 3.14159265)) * 0.82
        );
        float swirl = swirlAmount * uSwirlStrength * (0.45 + 0.55 * (1.0 - aOrder));
        float cs = cos(swirl);
        float sn = sin(swirl);
        pos.xz = mat2(cs, -sn, sn, cs) * pos.xz;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float t = uTime * mix(0.28, 1.0, uMotionScale);
        float strength = 0.85;
        if (uMode < 0.5) {
          strength = 0.45 + 0.55 * (0.5 + 0.5 * sin(t * 3.1 + aPhase));
        } else if (uMode < 1.5) {
          float wave = sin(aOrder * 18.0 - t * 4.4);
          strength = 0.35 + 0.65 * smoothstep(-0.2, 0.95, wave);
        } else {
          strength = 0.84 + 0.1 * sin(t * 1.5 + aPhase);
        }

        gl_PointSize = (30.0 + 20.0 * strength) * uPixelRatio * (5.2 / max(1.5, -mvPosition.z));
        vColor = mix(aColorFrom, aColorTo, uColorMix);
        vStrength = strength;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uHaloOpacity;
      varying vec3 vColor;
      varying float vStrength;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;

        float glow = pow(1.0 - d * 2.0, 2.2);
        vec3 tinted = mix(vColor, vec3(1.0), 0.25 * glow);
        gl_FragColor = vec4(tinted, glow * uHaloOpacity * vStrength);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.NormalBlending,
  });

  const bulbHalos = new THREE.Points(haloGeo, haloMat);
  treeBody.add(bulbHalos);

  // =========================================================================
  // 4. 頂部發光立體十字五芒星 + 環繞星塵粒子
  // =========================================================================
  const starGroup = new THREE.Group();
  const baseStarY = topY + 0.14;
  starGroup.position.set(0, baseStarY, 0);

  const starGeo = new THREE.ExtrudeGeometry(createStarShape(0.32, 0.14, 5), {
    depth: 0.1,
    bevelEnabled: true,
    bevelThickness: 0.04,
    bevelSize: 0.035,
    bevelSegments: 3,
  });
  starGeo.center();

  const starMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(activeTheme.starColor),
    emissive: new THREE.Color(activeTheme.starEmissive),
    emissiveIntensity: activeBrightness.starEmissive,
    roughness: 0.22,
    metalness: 0.36,
  });

  const starMesh = new THREE.Group();
  const starPrimary = new THREE.Mesh(starGeo, starMat);
  const starCross = new THREE.Mesh(starGeo, starMat);
  starCross.rotation.y = Math.PI / 2;
  starMesh.add(starPrimary, starCross);
  starGroup.add(starMesh);

  // 星星白色暖光貼圖搭配 SpriteMaterial.color，方便隨配色平滑變色
  const starGlowTex = createRadialTexture([
    [0, 'rgba(255, 255, 255, 0.95)'],
    [0.28, 'rgba(255, 255, 255, 0.52)'],
    [0.64, 'rgba(255, 255, 255, 0.14)'],
    [1, 'rgba(255, 255, 255, 0)'],
  ]);
  const starGlowMat = new THREE.SpriteMaterial({
    map: starGlowTex,
    color: new THREE.Color(activeTheme.starColor),
    transparent: true,
    opacity: activeBrightness.starGlowOpacity,
    depthWrite: false,
  });
  const starGlowSprite = new THREE.Sprite(starGlowMat);
  starGlowSprite.scale.set(activeBrightness.starGlowScale, activeBrightness.starGlowScale, 1);
  starGroup.add(starGlowSprite);

  const starPointLight = new THREE.PointLight(
    new THREE.Color(activeTheme.starLight),
    activeBrightness.starLightIntensity,
    6,
  );
  starPointLight.position.set(0, 0.05, 0.35);
  starGroup.add(starPointLight);

  const sparkleCount = profile.starSparkleCount;
  const sparklePos = new Float32Array(sparkleCount * 3);
  const sparklePhase = new Float32Array(sparkleCount);
  for (let i = 0; i < sparkleCount; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 0.32 + Math.random() * 0.44;
    sparklePos[i * 3] = Math.sin(phi) * Math.cos(theta) * r;
    sparklePos[i * 3 + 1] = Math.cos(phi) * r;
    sparklePos[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * r;
    sparklePhase[i] = Math.random() * Math.PI * 2;
  }

  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePos, 3));
  sparkleGeo.setAttribute('aPhase', new THREE.BufferAttribute(sparklePhase, 1));

  const sparkleMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: profile.pixelRatio },
      uColor: { value: new THREE.Color(activeTheme.sparkleColor) },
      uOpacity: { value: activeBrightness.sparkleOpacity },
      uMotionScale: { value: profile.reducedMotion ? 0.2 : 1.0 },
    },
    vertexShader: /* glsl */ `
      attribute float aPhase;
      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMotionScale;
      varying float vAlpha;

      void main() {
        vec3 pos = position;
        pos.y += sin(uTime * 1.8 + aPhase) * 0.04 * uMotionScale;
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;
        float tw = 0.4 + 0.6 * (0.5 + 0.5 * sin(uTime * 3.4 * mix(0.3, 1.0, uMotionScale) + aPhase));
        gl_PointSize = (8.0 + 9.0 * tw) * uPixelRatio * (5.2 / max(1.5, -mvPosition.z));
        vAlpha = tw;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uOpacity;
      varying float vAlpha;

      void main() {
        float d = length(gl_PointCoord - vec2(0.5));
        if (d > 0.5) discard;
        float core = smoothstep(0.5, 0.05, d);
        gl_FragColor = vec4(uColor, core * vAlpha * uOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const starSparkles = new THREE.Points(sparkleGeo, sparkleMat);
  starGroup.add(starSparkles);
  treeBody.add(starGroup);

  // 愛心形態完全由 3D ASCII 字元粒子與發光燈泡構成（不加實心塊，呈現純粹 ASCII 心形！）

  // =========================================================================
  // 6. 純 3D ASCII 奶蛋的招牌表情（不加實心蛋殼，保留大綠眼高光與微笑點綴在 ASCII 蛋身上！）
  // =========================================================================
  const naidanSculptGroup = new THREE.Group();

  // 奶蛋兩顆招牌綠瞳大眼＋黑色瞳孔＋白色反光點＋微笑小嘴
  const irisMat = new THREE.MeshStandardMaterial({
    color: 0x5da13d,
    roughness: 0.3,
    transparent: true,
    opacity: 0,
  });
  const pupilMat = new THREE.MeshBasicMaterial({
    color: 0x111111,
    transparent: true,
    opacity: 0,
  });
  const catchlightMat = new THREE.MeshBasicMaterial({
    color: 0xffffff,
    transparent: true,
    opacity: 0,
  });
  const mouthMat = new THREE.MeshStandardMaterial({
    color: 0x6b3e26,
    roughness: 0.5,
    transparent: true,
    opacity: 0,
  });

  const addNaidanEye = (side) => {
    const eyeGroup = new THREE.Group();
    eyeGroup.position.set(side * 0.44, 0.78, 1.06);
    eyeGroup.rotation.y = side * 0.28;
    eyeGroup.rotation.x = -0.18;

    const iris = new THREE.Mesh(new THREE.SphereGeometry(0.19, 16, 12), irisMat);
    iris.scale.set(1, 1.08, 0.45);

    const pupil = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 10), pupilMat);
    pupil.scale.set(1, 1.08, 0.45);
    pupil.position.z = 0.055;

    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.042, 10, 8), catchlightMat);
    glint.position.set(-0.05, 0.06, 0.095);

    eyeGroup.add(iris, pupil, glint);
    naidanSculptGroup.add(eyeGroup);
  };
  addNaidanEye(-1);
  addNaidanEye(1);

  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 8, 18, Math.PI * 0.7), mouthMat);
  mouth.position.set(0, 0.62, 1.19);
  mouth.rotation.z = Math.PI * 1.15;
  mouth.rotation.x = 0.2;
  naidanSculptGroup.add(mouth);

  naidanSculptGroup.visible = false;
  treeBody.add(naidanSculptGroup);

  // =========================================================================
  // 7. 奶蛋碎裂爆漿＆派對星塵特效（從奶蛋切換成別的形態時，噴出蛋殼碎片與濃郁金黃爆漿！）
  // =========================================================================
  const burstCount = profile.isSmallScreen ? 150 : 260;
  const burstOrigins = new Float32Array(burstCount * 3);
  const burstVels = new Float32Array(burstCount * 3);
  const burstColors = new Float32Array(burstCount * 3);
  const burstSizes = new Float32Array(burstCount);

  const custardPalette = [
    new THREE.Color('#ffffff'), // 白色蛋殼碎片
    new THREE.Color('#fff5d6'), // 奶油蛋殼碎片
    new THREE.Color('#ffe047'), // 濃郁奶油蛋黃
    new THREE.Color('#ffbe1a'), // 金黃流沙
    new THREE.Color('#ff9d00'), // 焦糖蛋黃漿
  ];

  for (let i = 0; i < burstCount; i += 1) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const startR = 0.15 + Math.random() * 0.55;
    burstOrigins[i * 3] = Math.sin(phi) * Math.cos(theta) * startR;
    burstOrigins[i * 3 + 1] = Math.cos(phi) * startR + 0.18;
    burstOrigins[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * startR;

    // 放射狀爆漿初速（帶微微向上噴發感）
    const speed = 1.9 + Math.random() * 3.4;
    burstVels[i * 3] = Math.sin(phi) * Math.cos(theta) * speed;
    burstVels[i * 3 + 1] = Math.cos(phi) * speed + 1.55;
    burstVels[i * 3 + 2] = Math.sin(phi) * Math.sin(theta) * speed;

    const c = custardPalette[i % custardPalette.length];
    burstColors[i * 3] = c.r;
    burstColors[i * 3 + 1] = c.g;
    burstColors[i * 3 + 2] = c.b;

    burstSizes[i] = (profile.isSmallScreen ? 22 : 20) + Math.random() * 28;
  }

  const burstGeo = new THREE.BufferGeometry();
  burstGeo.setAttribute('position', new THREE.BufferAttribute(burstOrigins, 3));
  burstGeo.setAttribute('aVel', new THREE.BufferAttribute(burstVels, 3));
  burstGeo.setAttribute('aColor', new THREE.BufferAttribute(burstColors, 3));
  burstGeo.setAttribute('aSize', new THREE.BufferAttribute(burstSizes, 1));

  const burstMat = new THREE.ShaderMaterial({
    uniforms: {
      uBurstTime: { value: 0 },
      uBurstAlpha: { value: 0 },
      uPixelRatio: { value: profile.pixelRatio },
    },
    vertexShader: /* glsl */ `
      attribute vec3 aVel;
      attribute vec3 aColor;
      attribute float aSize;

      uniform float uBurstTime;
      uniform float uPixelRatio;

      varying vec3 vColor;

      void main() {
        float t = uBurstTime;
        // 物理拋物線噴濺 + 重力下墜感
        vec3 pos = position + aVel * t + vec3(0.0, -2.85 * t * t, 0.0);
        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        float expand = 0.65 + smoothstep(0.0, 0.25, t) * 0.6 - smoothstep(0.75, 1.45, t) * 0.4;
        gl_PointSize = aSize * max(0.2, expand) * uPixelRatio * (5.2 / max(1.5, -mvPosition.z));
        vColor = aColor;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform float uBurstAlpha;
      varying vec3 vColor;

      void main() {
        vec2 p = gl_PointCoord - vec2(0.5);
        float d = length(p);
        if (d > 0.5) discard;

        // 濃稠亮面卡士達漿液滴質感（中央亮澤＋飽滿邊緣）
        float body = smoothstep(0.5, 0.22, d);
        float specular = smoothstep(0.18, 0.0, length(p + vec2(0.13, 0.14))) * 0.55;
        vec3 col = clamp(vColor + vec3(specular), 0.0, 1.0);
        gl_FragColor = vec4(col, body * uBurstAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const custardBurstPoints = new THREE.Points(burstGeo, burstMat);
  custardBurstPoints.visible = false;
  root.add(custardBurstPoints);

  // =========================================================================
  // 平滑狀態控制（星河散開/聚攏、亮度、配色、reduced-motion）
  // =========================================================================
  let currentLightMode = 'twinkle';
  const modeToIndex = { twinkle: 0, wave: 1, steady: 2 };

  let currentSummon = 0;
  let targetSummon = 0;
  treeBody.visible = false;
  treeBody.scale.setScalar(0.001);

  let currentScatter = 0;
  let targetScatter = 0;
  let currentHeart = 0;
  let targetHeart = 0;
  let currentNaidan = 0;
  let targetNaidan = 0;
  let burstActive = false;
  let burstTime = 0;
  const BURST_DURATION = 1.55;
  let colorMix = 1;
  let motionScale = profile.reducedMotion ? 0.2 : 1.0;
  let targetMotionScale = motionScale;

  // 亮度平滑狀態
  const liveBright = {
    bulbStrength: activeBrightness.bulbStrength,
    haloOpacity: activeBrightness.haloOpacity,
    starEmissive: activeBrightness.starEmissive,
    starGlowScale: activeBrightness.starGlowScale,
    starGlowOpacity: activeBrightness.starGlowOpacity,
    starLightIntensity: activeBrightness.starLightIntensity,
    sparkleOpacity: activeBrightness.sparkleOpacity,
  };

  // 目標配色物件
  const targetColors = {
    mound: new THREE.Color(activeTheme.moundColor),
    wire: new THREE.Color(activeTheme.wireColor),
    core: new THREE.Color(activeTheme.coreColor || activeTheme.foliage[2]),
    star: new THREE.Color(activeTheme.starColor),
    starEmissive: new THREE.Color(activeTheme.starEmissive),
    starLight: new THREE.Color(activeTheme.starLight),
    sparkle: new THREE.Color(activeTheme.sparkleColor),
  };

  const liveColor = new THREE.Color();
  const brightWhite = new THREE.Color(0xffffff);
  const dimTint = new THREE.Color(0x526478);
  const lerpedPos = new THREE.Vector3();

  function setLightMode(modeId) {
    currentLightMode = modeId;
    haloMat.uniforms.uMode.value = modeToIndex[modeId] ?? 0;
  }

  function setBrightness(levelConfig) {
    if (!levelConfig) return;
    activeBrightness = levelConfig;
  }

  function triggerBurst() {
    burstActive = true;
    burstTime = 0;
    custardBurstPoints.visible = true;
  }

  function setSummoned(summoned) {
    const next = summoned ? 1 : 0;
    if (next === 1 && targetSummon === 0) {
      // 召喚瞬間從雪地旋轉冒出並觸發金色魔法星塵爆發
      triggerBurst();
    }
    targetSummon = next;
  }

  function setFormation(formationId) {
    // 若正處於奶蛋形態，從拳頭變成任何其他形態時，奶蛋都會立刻碎掉爆漿！
    if (formationId !== 'naidan' && (targetNaidan > 0.5 || currentNaidan > 0.35)) {
      triggerBurst();
    }
    targetScatter = formationId === 'galaxy' ? 1 : 0;
    targetHeart = formationId === 'heart' ? 1 : 0;
    targetNaidan = formationId === 'naidan' ? 1 : 0;
  }

  function setScattered(scattered) {
    setFormation(scattered ? 'galaxy' : 'tree');
  }

  function setReducedMotion(reduced) {
    targetMotionScale = reduced ? 0.2 : 1.0;
  }

  function setTheme(themeId) {
    const nextTheme = COLOR_THEMES[themeId];
    if (!nextTheme) return;
    activeTheme = nextTheme;

    // 1. 將目前顯示中的粒子顏色烘焙回 aColorFrom，並寫入新配色到 aColorTo（零跳動漸變）
    const curMix = Math.min(1, Math.max(0, colorMix));
    const fromAttr = foliageGeo.getAttribute('aColorFrom');
    const toAttr = foliageGeo.getAttribute('aColorTo');
    const accFromAttr = foliageGeo.getAttribute('aAccentFrom');
    const accToAttr = foliageGeo.getAttribute('aAccentTo');
    const nextAccents = nextTheme.galaxyAccent.map((hex) => new THREE.Color(hex));

    for (let i = 0; i < count; i += 1) {
      const idx = i * 3;
      fromAttr.array[idx] += (toAttr.array[idx] - fromAttr.array[idx]) * curMix;
      fromAttr.array[idx + 1] += (toAttr.array[idx + 1] - fromAttr.array[idx + 1]) * curMix;
      fromAttr.array[idx + 2] += (toAttr.array[idx + 2] - fromAttr.array[idx + 2]) * curMix;

      const acc = nextAccents[particleRoles[i].accentIndex];
      if (particleRoles[i].isFrost) {
        tmpColor.copy(acc);
      } else {
        computeParticleColor(particleRoles[i], nextTheme, tmpColor);
      }
      toAttr.array[idx] = tmpColor.r;
      toAttr.array[idx + 1] = tmpColor.g;
      toAttr.array[idx + 2] = tmpColor.b;

      accFromAttr.array[idx] += (accToAttr.array[idx] - accFromAttr.array[idx]) * curMix;
      accFromAttr.array[idx + 1] += (accToAttr.array[idx + 1] - accFromAttr.array[idx + 1]) * curMix;
      accFromAttr.array[idx + 2] += (accToAttr.array[idx + 2] - accFromAttr.array[idx + 2]) * curMix;

      accToAttr.array[idx] = acc.r;
      accToAttr.array[idx + 1] = acc.g;
      accToAttr.array[idx + 2] = acc.b;
    }

    fromAttr.needsUpdate = true;
    toAttr.needsUpdate = true;
    accFromAttr.needsUpdate = true;
    accToAttr.needsUpdate = true;

    // 2. 更新燈泡與光暈目標色
    const hFromAttr = haloGeo.getAttribute('aColorFrom');
    const hToAttr = haloGeo.getAttribute('aColorTo');
    const nextBulbColors = nextTheme.bulbs.map((hex) => new THREE.Color(hex));

    for (let i = 0; i < bulbCount; i += 1) {
      const idx = i * 3;
      hFromAttr.array[idx] += (hToAttr.array[idx] - hFromAttr.array[idx]) * curMix;
      hFromAttr.array[idx + 1] += (hToAttr.array[idx + 1] - hFromAttr.array[idx + 1]) * curMix;
      hFromAttr.array[idx + 2] += (hToAttr.array[idx + 2] - hFromAttr.array[idx + 2]) * curMix;

      const c = nextBulbColors[bulbData[i].colorSlot];
      hToAttr.array[idx] = c.r;
      hToAttr.array[idx + 1] = c.g;
      hToAttr.array[idx + 2] = c.b;
      bulbData[i].targetColor.copy(c);
    }

    hFromAttr.needsUpdate = true;
    hToAttr.needsUpdate = true;

    colorMix = 0;
    foliageMat.uniforms.uColorMix.value = 0;
    haloMat.uniforms.uColorMix.value = 0;

    // 3. 更新其他元素目標色
    targetColors.mound.set(nextTheme.moundColor);
    targetColors.wire.set(nextTheme.wireColor);
    targetColors.core.set(nextTheme.coreColor || nextTheme.foliage[2]);
    targetColors.star.set(nextTheme.starColor);
    targetColors.starEmissive.set(nextTheme.starEmissive);
    targetColors.starLight.set(nextTheme.starLight);
    targetColors.sparkle.set(nextTheme.sparkleColor);
  }

  function update(elapsed, dt = 0.016) {
    const smoothRate = 1 - Math.exp(-3.4 * dt);
    const colorRate = 1 - Math.exp(-4.6 * dt);
    const brightRate = 1 - Math.exp(-5.0 * dt);

    // 0. 召喚聖誕樹平滑綻放動畫（一開始沒有樹，達成雙手手勢後從雪地旋轉冒出！）
    const summonSpeed = targetSummon > currentSummon ? 3.2 : 5.2;
    currentSummon += (targetSummon - currentSummon) * (1 - Math.exp(-summonSpeed * dt));
    if (Math.abs(targetSummon - currentSummon) < 0.002) {
      currentSummon = targetSummon;
    }

    const sEase = currentSummon * currentSummon * (3 - 2 * currentSummon);
    treeBody.visible = sEase > 0.01;
    if (treeBody.visible) {
      // 帶一點點回彈的優雅破雪冒出感
      const overshoot = sEase < 1 ? 1 + Math.sin(sEase * Math.PI) * 0.08 : 1;
      const scaleVal = Math.max(0.01, sEase * overshoot);
      treeBody.scale.set(scaleVal, scaleVal, scaleVal);
      treeBody.position.y = (1 - sEase) * -1.45;
      treeBody.rotation.y = (1 - sEase) * 2.2;
    }

    // 1. 平滑更新星河／愛心／奶蛋／樹形切換與動態強度
    const morphSpeed = targetMotionScale < 0.5 ? 2.1 : 3.1;
    const morphRate = 1 - Math.exp(-morphSpeed * dt);
    currentScatter += (targetScatter - currentScatter) * morphRate;
    if (Math.abs(targetScatter - currentScatter) < 0.0008) {
      currentScatter = targetScatter;
    }
    currentHeart += (targetHeart - currentHeart) * morphRate;
    if (Math.abs(targetHeart - currentHeart) < 0.0008) {
      currentHeart = targetHeart;
    }
    currentNaidan += (targetNaidan - currentNaidan) * morphRate;
    if (Math.abs(targetNaidan - currentNaidan) < 0.0008) {
      currentNaidan = targetNaidan;
    }

    motionScale += (targetMotionScale - motionScale) * smoothRate;
    const swirlStrength = motionScale < 0.5 ? 0.25 : 1.55;

    if (colorMix < 1) {
      colorMix = Math.min(1, colorMix + dt * 1.65);
    }

    // 2. 平滑更新亮度參數
    liveBright.bulbStrength += (activeBrightness.bulbStrength - liveBright.bulbStrength) * brightRate;
    liveBright.haloOpacity += (activeBrightness.haloOpacity - liveBright.haloOpacity) * brightRate;
    liveBright.starEmissive += (activeBrightness.starEmissive - liveBright.starEmissive) * brightRate;
    liveBright.starGlowScale += (activeBrightness.starGlowScale - liveBright.starGlowScale) * brightRate;
    liveBright.starGlowOpacity += (activeBrightness.starGlowOpacity - liveBright.starGlowOpacity) * brightRate;
    liveBright.starLightIntensity +=
      (activeBrightness.starLightIntensity - liveBright.starLightIntensity) * brightRate;
    liveBright.sparkleOpacity += (activeBrightness.sparkleOpacity - liveBright.sparkleOpacity) * brightRate;

    // 3. 平滑更新材質顏色
    snowMoundMat.color.lerp(targetColors.mound, colorRate);
    wireMat.color.lerp(targetColors.wire, colorRate);
    plushCoreMat.color.lerp(targetColors.core, colorRate);
    starMat.color.lerp(targetColors.star, colorRate);
    starMat.emissive.lerp(targetColors.starEmissive, colorRate);
    starGlowMat.color.lerp(targetColors.star, colorRate);
    starPointLight.color.lerp(targetColors.starLight, colorRate);
    sparkleMat.uniforms.uColor.value.lerp(targetColors.sparkle, colorRate);

    // 4. 更新 Shader Uniforms
    foliageMat.uniforms.uTime.value = elapsed;
    foliageMat.uniforms.uScatter.value = currentScatter;
    foliageMat.uniforms.uHeart.value = currentHeart;
    foliageMat.uniforms.uNaidan.value = currentNaidan;
    foliageMat.uniforms.uColorMix.value = colorMix;
    foliageMat.uniforms.uMotionScale.value = motionScale;
    foliageMat.uniforms.uSwirlStrength.value = swirlStrength;
    foliageMat.uniforms.uBrightness.value = liveBright.bulbStrength;

    haloMat.uniforms.uTime.value = elapsed;
    haloMat.uniforms.uScatter.value = currentScatter;
    haloMat.uniforms.uHeart.value = currentHeart;
    haloMat.uniforms.uNaidan.value = currentNaidan;
    haloMat.uniforms.uColorMix.value = colorMix;
    haloMat.uniforms.uHaloOpacity.value = liveBright.haloOpacity;
    haloMat.uniforms.uMotionScale.value = motionScale;
    haloMat.uniforms.uSwirlStrength.value = swirlStrength;

    sparkleMat.uniforms.uTime.value = elapsed;
    sparkleMat.uniforms.uOpacity.value = liveBright.sparkleOpacity;
    sparkleMat.uniforms.uMotionScale.value = motionScale;

    // 5. 依形態平滑顯示／淡出燈線、樹幹、立體 3D 愛心與巨型 3D 奶蛋
    const smoothS = currentScatter * currentScatter * (3 - 2 * currentScatter);
    const smoothH = currentHeart * currentHeart * (3 - 2 * currentHeart);
    const smoothN = currentNaidan * currentNaidan * (3 - 2 * currentNaidan);
    const nonTree = Math.min(1, Math.max(smoothS, smoothH, smoothN));

    wireMat.opacity = 0.55 * (1 - nonTree);
    spiralWire.visible = wireMat.opacity > 0.015;

    trunkMat.opacity = Math.max(0.02, 1 - nonTree * 0.98);
    trunk.visible = trunkMat.opacity > 0.04;
    contactShadowMat.opacity = (0.35 + 0.65 * sEase) * (1 - smoothS * 0.45);

    // 純 3D ASCII 奶蛋表情（爆漿瞬間會先膨脹「啵！」一聲炸開！）
    naidanSculptGroup.visible = smoothN > 0.04;
    if (naidanSculptGroup.visible) {
      const bounce = 1 + Math.sin(elapsed * 2.8) * 0.025 * motionScale;
      const burstPuff = burstActive && burstTime < 0.28 ? 1 + Math.sin((burstTime / 0.28) * Math.PI) * 0.24 : 1;
      const nScale = (0.55 + 0.45 * smoothN) * bounce * burstPuff;
      naidanSculptGroup.scale.setScalar(nScale);
      irisMat.opacity = smoothN;
      pupilMat.opacity = smoothN;
      catchlightMat.opacity = smoothN;
      mouthMat.opacity = smoothN;
    }

    // 奶蛋爆漿粒子更新
    if (burstActive) {
      burstTime += dt * (motionScale < 0.5 ? 0.65 : 1.0);
      if (burstTime >= BURST_DURATION) {
        burstActive = false;
        custardBurstPoints.visible = false;
        burstMat.uniforms.uBurstAlpha.value = 0;
      } else {
        const progress = burstTime / BURST_DURATION;
        const fadeIn = Math.min(1, burstTime / 0.08);
        const fadeOut = 1 - Math.max(0, (progress - 0.42) / 0.58);
        burstMat.uniforms.uBurstTime.value = burstTime;
        burstMat.uniforms.uBurstAlpha.value = fadeIn * fadeOut * 0.96;
      }
    }

    // 6. 星星呼吸與頂部位置微調（愛心與奶蛋時優雅停在頂端上方！）
    const starPulse = 1 + Math.sin(elapsed * 2.4) * 0.045 * motionScale;
    starGroup.position.y = baseStarY + smoothS * 0.22 - smoothH * 0.28 - smoothN * 0.36;
    starMesh.rotation.y = Math.sin(elapsed * 0.9 * motionScale) * 0.28;
    const glowSize = liveBright.starGlowScale * starPulse * (1 + nonTree * 0.14);
    starGlowSprite.scale.set(glowSize, glowSize, 1);
    starGlowMat.opacity = liveBright.starGlowOpacity;
    starMat.emissiveIntensity =
      liveBright.starEmissive + Math.sin(elapsed * 2.6) * 0.12 * motionScale * (liveBright.starEmissive > 0.1 ? 1 : 0);
    starPointLight.intensity = liveBright.starLightIntensity;
    starSparkles.rotation.y = elapsed * 0.35 * motionScale;

    // 7. 同步更新實體燈泡位置、配色、亮度與星河／愛心／奶蛋變形
    const animT = elapsed * (0.28 + 0.72 * motionScale);
    const swirlAmt = Math.max(
      Math.sin(smoothS * Math.PI),
      Math.max(Math.sin(smoothH * Math.PI), Math.sin(smoothN * Math.PI)) * 0.82,
    );
    for (let i = 0; i < bulbCount; i += 1) {
      const item = bulbData[i];
      item.currentColor.lerp(item.targetColor, colorRate);

      lerpedPos.lerpVectors(item.treePos, item.galaxyPos, smoothS);
      if (smoothH > 0.001) {
        lerpedPos.lerp(item.heartPos, smoothH);
      }
      if (smoothN > 0.001) {
        lerpedPos.lerp(item.naidanPos, smoothN);
      }
      if (swirlAmt > 0.001) {
        const swirl = swirlAmt * swirlStrength * (0.45 + 0.55 * (1 - item.order));
        const cs = Math.cos(swirl);
        const sn = Math.sin(swirl);
        const rx = lerpedPos.x * cs - lerpedPos.z * sn;
        const rz = lerpedPos.x * sn + lerpedPos.z * cs;
        lerpedPos.x = rx;
        lerpedPos.z = rz;
      }

      let waveStrength = 0.85;
      if (currentLightMode === 'twinkle') {
        waveStrength = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(animT * 3.1 + item.phase));
      } else if (currentLightMode === 'wave') {
        const w = Math.sin(item.order * 18.0 - animT * 4.4);
        waveStrength = 0.32 + 0.68 * Math.max(0, Math.min(1, (w + 0.2) / 1.15));
      } else {
        waveStrength = 0.84 + 0.1 * Math.sin(animT * 1.5 + item.phase);
      }

      const combinedBright = waveStrength * liveBright.bulbStrength;
      if (combinedBright < 0.45) {
        liveColor.copy(item.currentColor).lerp(dimTint, (0.45 - combinedBright) * 1.25);
      } else {
        liveColor.copy(item.currentColor).lerp(brightWhite, Math.min(0.42, (combinedBright - 0.45) * 0.42));
      }
      bulbInstances.setColorAt(i, liveColor);

      dummy.position.copy(lerpedPos);
      const bulbScale = (0.78 + Math.min(1.2, combinedBright) * 0.26) * (1 - smoothS * 0.16);
      dummy.scale.setScalar(bulbScale);
      dummy.updateMatrix();
      bulbInstances.setMatrixAt(i, dummy.matrix);
    }

    bulbInstances.instanceMatrix.needsUpdate = true;
    if (bulbInstances.instanceColor) {
      bulbInstances.instanceColor.needsUpdate = true;
    }
  }

  return {
    group: root,
    treeBody,
    baseY,
    setSummoned,
    triggerBurst,
    getSummonProgress: () => currentSummon,
    setLightMode,
    setBrightness,
    setFormation,
    setScattered,
    setTheme,
    setReducedMotion,
    update,
  };
}
