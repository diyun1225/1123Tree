import { COLOR_THEMES, GDG_COLOR_LIST } from '../config.js';

function getGarlandYPercent(xNorm) {
  const swags = 3;
  const wave = Math.abs(Math.sin(xNorm * Math.PI * swags));
  return 16 + wave * 42;
}

function mountGarlandBulbs(container, isSmallScreen) {
  if (!container) return [];
  container.innerHTML = '';

  const wirePath = document.querySelector('.garland-wire');
  if (wirePath) {
    const samples = 72;
    const coords = [];
    for (let i = 0; i <= samples; i += 1) {
      const t = i / samples;
      const x = (t * 1440).toFixed(1);
      const y = ((getGarlandYPercent(t) / 100) * 72).toFixed(1);
      coords.push(`${i === 0 ? 'M' : 'L'} ${x} ${y}`);
    }
    wirePath.setAttribute('d', coords.join(' '));
  }

  const bulbCount = isSmallScreen ? 10 : 18;
  const fragment = document.createDocumentFragment();
  const bulbs = [];

  for (let i = 0; i < bulbCount; i += 1) {
    const xNorm = (i + 0.5) / bulbCount;
    const bulb = document.createElement('span');
    bulb.className = 'garland-bulb';
    const color = GDG_COLOR_LIST[i % GDG_COLOR_LIST.length];

    bulb.style.left = `${(xNorm * 100).toFixed(2)}%`;
    bulb.style.top = `${getGarlandYPercent(xNorm).toFixed(1)}%`;
    bulb.style.backgroundColor = color;
    bulb.style.color = color;
    bulb.style.setProperty('--twinkle-duration', `${(2.6 + (i % 4) * 0.45).toFixed(2)}s`);
    bulb.style.setProperty('--twinkle-delay', `${(-i * 0.35).toFixed(2)}s`);

    bulbs.push(bulb);
    fragment.appendChild(bulb);
  }

  container.appendChild(fragment);
  return bulbs;
}

function mountAmbientLayer(container, profile) {
  if (!container) return;
  container.innerHTML = '';

  const fragment = document.createDocumentFragment();

  for (let i = 0; i < profile.ambientSnowCount; i += 1) {
    const flake = document.createElement('span');
    flake.className = 'ambient-snowflake';

    const size = 20 + Math.random() * 14;
    flake.style.width = `${size.toFixed(1)}px`;
    flake.style.height = `${size.toFixed(1)}px`;
    flake.style.left = `${(Math.random() * 96 + 2).toFixed(2)}%`;
    flake.style.setProperty('--fall-duration', `${(12 + Math.random() * 10).toFixed(1)}s`);
    flake.style.setProperty('--fall-delay', `${(-Math.random() * 16).toFixed(1)}s`);
    flake.style.setProperty('--drift-x', `${((Math.random() - 0.5) * 44).toFixed(1)}px`);
    flake.style.setProperty('--flake-opacity', `${(0.52 + Math.random() * 0.34).toFixed(2)}`);

    fragment.appendChild(flake);
  }

  const codeTokens = [
    { text: '< >', left: '4%', top: '18%', size: '1.15rem', color: GDG_COLOR_LIST[0] },
    { text: '{ }', left: '92%', top: '19%', size: '1.2rem', color: GDG_COLOR_LIST[1] },
    { text: '</>', left: '6%', top: '76%', size: '1.05rem', color: GDG_COLOR_LIST[3] },
    { text: '[ ]', left: '91%', top: '74%', size: '1.1rem', color: GDG_COLOR_LIST[2] },
    { text: '( )', left: '16%', top: '12%', size: '0.95rem', color: GDG_COLOR_LIST[3] },
    { text: '<*>', left: '83%', top: '13%', size: '0.95rem', color: GDG_COLOR_LIST[0] },
  ];

  const activeTokens = profile.isSmallScreen ? codeTokens.slice(0, 4) : codeTokens;
  activeTokens.forEach((item, index) => {
    const el = document.createElement('span');
    el.className = 'ambient-code-float';
    el.textContent = item.text;
    el.style.left = item.left;
    el.style.top = item.top;
    el.style.fontSize = item.size;
    el.style.color = item.color;
    el.style.setProperty('--float-duration', `${8 + index * 1.1}s`);
    el.style.setProperty('--float-delay', `${-index * 1.4}s`);
    el.style.setProperty('--rot-start', `${index % 2 === 0 ? -6 : 5}deg`);
    el.style.setProperty('--rot-end', `${index % 2 === 0 ? 5 : -6}deg`);
    fragment.appendChild(el);
  });

  container.appendChild(fragment);
}

export function initAmbientDecor(profile) {
  const garlandEl = document.getElementById('garland-bulbs');
  const ambientEl = document.getElementById('ambient-layer');

  const bulbs = mountGarlandBulbs(garlandEl, profile.isSmallScreen);
  mountAmbientLayer(ambientEl, profile);

  return {
    setTheme(themeId) {
      const theme = COLOR_THEMES[themeId];
      if (!theme) return;
      bulbs.forEach((bulb, index) => {
        const color = theme.garlandColors[index % theme.garlandColors.length];
        bulb.style.backgroundColor = color;
        bulb.style.color = color;
      });
    },
  };
}
