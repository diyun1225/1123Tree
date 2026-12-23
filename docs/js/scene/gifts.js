import * as THREE from 'three';

/**
 * 在聖誕樹下方原本禮物的位置，擺上一圈 9 隻去背聖誕吉伊卡哇家族角色！
 * 角色採 3D 雙面立牌配置於雪地底座周圍，會跟著聖誕樹 360 度旋轉並微微開心彈跳
 */
export function createTreeGifts(baseY = -1.62) {
  const group = new THREE.Group();
  const floorY = baseY - 0.24;
  const loader = new THREE.TextureLoader();

  // 9 隻角色環繞聖誕樹底座一圈（正前方由吉伊卡哇、小八、烏薩奇迎接！）
  const lineup = [
    { file: './assets/chiikawa-1.png', angleDeg: 0, radius: 1.56, size: 0.92 },    // 吉伊卡哇（正前）
    { file: './assets/chiikawa-2.png', angleDeg: -40, radius: 1.58, size: 0.9 },   // 小八貓（前左）
    { file: './assets/chiikawa-3.png', angleDeg: 40, radius: 1.58, size: 0.94 },   // 烏薩奇（前右）
    { file: './assets/chiikawa-4.png', angleDeg: -80, radius: 1.62, size: 0.94 },  // 小桃
    { file: './assets/chiikawa-5.png', angleDeg: 80, radius: 1.6, size: 0.9 },     // 栗子饅頭
    { file: './assets/chiikawa-6.png', angleDeg: -120, radius: 1.62, size: 0.92 }, // 海獺師傅
    { file: './assets/chiikawa-7.png', angleDeg: 120, radius: 1.62, size: 0.92 },  // 獅薩
    { file: './assets/chiikawa-8.png', angleDeg: -160, radius: 1.6, size: 0.9 },   // 古本屋
    { file: './assets/chiikawa-9.png', angleDeg: 160, radius: 1.64, size: 0.98 },  // 那孩子
  ];

  const items = lineup.map((spec, index) => {
    const tex = loader.load(spec.file);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.magFilter = THREE.LinearFilter;

    const geo = new THREE.PlaneGeometry(spec.size, spec.size);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      alphaTest: 0.12,
      side: THREE.DoubleSide,
    });

    const mesh = new THREE.Mesh(geo, mat);
    const rad = (spec.angleDeg * Math.PI) / 180;
    const x = Math.sin(rad) * spec.radius;
    const z = Math.cos(rad) * spec.radius;
    const baseHeightY = floorY + spec.size * 0.46;

    mesh.position.set(x, baseHeightY, z);
    // 面向樹外側，旋轉聖誕樹時每一隻都正面朝向觀眾！
    mesh.rotation.y = rad;
    group.add(mesh);

    return {
      mesh,
      baseHeightY,
      phase: index * 0.85,
    };
  });

  let elapsedAccum = 0;

  function setTheme() {
    // 保留角色原本可愛的手繪原色
  }

  function update(dt = 0.016) {
    elapsedAccum += dt;
    for (const item of items) {
      const hop = Math.abs(Math.sin(elapsedAccum * 2.1 + item.phase)) * 0.045;
      item.mesh.position.y = item.baseHeightY + hop;
    }
  }

  return {
    group,
    setTheme,
    update,
  };
}
