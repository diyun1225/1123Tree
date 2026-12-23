import * as THREE from 'three';

/**
 * 3D 場景中的飄落奶蛋粒子（取代雪花）
 * 使用去背後的 ./assets/naidan.png 貼圖，支援柔和搖曳、平滑開關與 prefers-reduced-motion 降速
 */
export function createSnowAtmosphere(profile) {
  const count = profile.snowCount;
  const positions = new Float32Array(count * 3);
  const sizes = new Float32Array(count);
  const speeds = new Float32Array(count);
  const seeds = new Float32Array(count);

  const spreadX = 8.4;
  const spreadY = 7.6;
  const spreadZ = 6.8;

  for (let i = 0; i < count; i += 1) {
    positions[i * 3] = (Math.random() - 0.5) * spreadX;
    positions[i * 3 + 1] = (Math.random() - 0.5) * spreadY + 0.3;
    positions[i * 3 + 2] = (Math.random() - 0.5) * spreadZ;

    // 讓每個飄落奶蛋大小有層次感且可愛清晰
    sizes[i] = (profile.isSmallScreen ? 28 : 26) + Math.random() * 22;
    speeds[i] = 0.24 + Math.random() * 0.36;
    seeds[i] = Math.random() * Math.PI * 2;
  }

  const loader = new THREE.TextureLoader();
  const naidanTexture = loader.load('./assets/naidan.png');
  // gl_PointCoord 的 y=0 在上方，關閉 flipY 確保奶蛋保持正向直立
  naidanTexture.flipY = false;
  naidanTexture.minFilter = THREE.LinearMipmapLinearFilter;
  naidanTexture.magFilter = THREE.LinearFilter;

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aSpeed', new THREE.BufferAttribute(speeds, 1));
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(seeds, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 },
      uPixelRatio: { value: profile.pixelRatio },
      uMotionScale: { value: profile.reducedMotion ? 0.22 : 1.0 },
      uSnowOpacity: { value: 1.0 },
      uMap: { value: naidanTexture },
    },
    vertexShader: /* glsl */ `
      attribute float aSize;
      attribute float aSpeed;
      attribute float aSeed;

      uniform float uTime;
      uniform float uPixelRatio;
      uniform float uMotionScale;

      varying float vAlpha;
      varying float vTilt;

      void main() {
        vec3 pos = position;
        float t = uTime * uMotionScale;

        float heightSpan = 7.6;
        float offsetY = mod(pos.y - t * aSpeed + 3.5, heightSpan) - 3.5;
        pos.y = offsetY;

        pos.x += sin(t * 0.72 + aSeed) * 0.28;
        pos.z += cos(t * 0.52 + aSeed * 1.3) * 0.2;

        vec4 mvPosition = modelViewMatrix * vec4(pos, 1.0);
        gl_Position = projectionMatrix * mvPosition;

        gl_PointSize = aSize * uPixelRatio * (5.4 / max(1.8, -mvPosition.z));

        float edgeFade = smoothstep(-3.5, -2.5, pos.y) * smoothstep(4.1, 3.1, pos.y);
        vAlpha = 0.94 * edgeFade;
        // 輕微左右搖擺角度，讓奶蛋保持正面可愛不倒立
        vTilt = sin(t * 1.25 + aSeed) * 0.22;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D uMap;
      uniform float uSnowOpacity;

      varying float vAlpha;
      varying float vTilt;

      void main() {
        vec2 centered = gl_PointCoord - vec2(0.5);
        float c = cos(vTilt);
        float s = sin(vTilt);
        vec2 rotated = mat2(c, -s, s, c) * centered + vec2(0.5);

        if (rotated.x < 0.0 || rotated.x > 1.0 || rotated.y < 0.0 || rotated.y > 1.0) {
          discard;
        }

        vec4 texel = texture2D(uMap, rotated);
        if (texel.a < 0.06) discard;

        gl_FragColor = vec4(texel.rgb, texel.a * vAlpha * uSnowOpacity);
      }
    `,
    transparent: true,
    depthWrite: false,
  });

  const points = new THREE.Points(geometry, material);

  let currentOpacity = 1.0;
  let targetOpacity = 1.0;
  let currentMotion = profile.reducedMotion ? 0.22 : 1.0;
  let targetMotion = currentMotion;

  function setEnabled(enabled) {
    targetOpacity = enabled ? 1.0 : 0.0;
    if (enabled) {
      points.visible = true;
    }
  }

  function setReducedMotion(reduced) {
    targetMotion = reduced ? 0.22 : 1.0;
  }

  function setTheme() {
    // 保留奶蛋原本溫暖可愛的黃色原色，跨三種配色都清晰討喜
  }

  function update(elapsed, dt = 0.016) {
    const fadeRate = 1 - Math.exp(-4.2 * dt);
    currentOpacity += (targetOpacity - currentOpacity) * fadeRate;
    if (Math.abs(targetOpacity - currentOpacity) < 0.004) {
      currentOpacity = targetOpacity;
    }

    currentMotion += (targetMotion - currentMotion) * fadeRate;

    points.visible = currentOpacity > 0.004;
    if (!points.visible) return;

    material.uniforms.uTime.value = elapsed;
    material.uniforms.uSnowOpacity.value = currentOpacity;
    material.uniforms.uMotionScale.value = currentMotion;
  }

  return {
    points,
    setEnabled,
    setReducedMotion,
    setTheme,
    update,
  };
}
