(function (global) {
  'use strict';

  const DARK = 0x1E1720;
  const WHITE = 0xFFFFFF;
  const SHINE = 0x7DD3FC;
  const TONGUE = 0xFF6F91;
  const BLUSH = 0xFF8FA3;
  const ZCOL = 0x3B4A7A;

  const COM_Y = 8.5;
  const PIVOT = {
    legL: [-2, 4, 0],
    legR: [2, 4, 0],
    body: [0, 4, 0.5],
    armL: [-4, 9.5, 0],
    armR: [4, 9.5, 0],
    head: [0, 10, 0.5],
  };
  const PARENT = {
    legL: null,
    legR: null,
    body: null,
    armL: 'body',
    armR: 'body',
    head: 'body',
  };
  const PART_NAMES = ['legL', 'legR', 'body', 'armL', 'armR', 'head'];
  const ZPX = [
    [0, 3], [1, 3], [2, 3], [3, 3],
    [2, 2], [1, 1],
    [0, 0], [1, 0], [2, 0], [3, 0],
  ];

  function buildRig(make, pal) {
    const parts = {};
    const put = (p, x, y, z, c) => {
      (parts[p] || (parts[p] = new Map())).set(x + ',' + y + ',' + z, c);
    };
    const F = (p, x0, x1, y0, y1, z0, z1, c) => {
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) put(p, x, y, z, c);
        }
      }
    };
    const E = (p, x0, x1, y0, y1, z0, z1) => {
      if (!parts[p]) return;
      for (let x = x0; x <= x1; x++) {
        for (let y = y0; y <= y1; y++) {
          for (let z = z0; z <= z1; z++) parts[p].delete(x + ',' + y + ',' + z);
        }
      }
    };
    const S = (p, x0, x1, y0, y1, z0, z1, c) => {
      const lr = p === 'leg' || p === 'arm';
      F(lr ? p + 'L' : p, x0, x1, y0, y1, z0, z1, c);
      F(lr ? p + 'R' : p, -1 - x1, -1 - x0, y0, y1, z0, z1, c);
    };
    const base = (o) => {
      S('leg', -3, -2, 0, 3, -1, 1, o.legs);
      S('leg', -3, -2, 0, 0, -1, 2, o.feet);
      F('body', -3, 2, 4, 9, -2, 2, o.fur);
      S('arm', -5, -4, 5, 9, -1, 0, o.fur);
      S('arm', -5, -4, 5, 5, -1, 0, o.hands);
      F('head', -4, 3, 10, 17, -3, 3, o.fur);
    };
    make({ F, S, E, base }, pal);
    return parts;
  }

  const ANIMALS = [
    {
      name: 'Fox', expr: 'happy',
      pal: { orange: 0xFF6B1A, white: 0xFFF4E6, boot: 0x3A2A2E },
      face: { mz: 5 },
      make: ({ F, S, base }, p) => {
        base({ fur: p.orange, legs: p.orange, feet: p.boot, hands: p.boot });
        S('leg', -3, -2, 0, 1, -1, 2, p.boot);
        F('body', -2, 1, 4, 8, 2, 2, p.white);
        F('body', -2, 1, 4, 7, -6, -3, p.orange);
        F('body', -2, 1, 4, 7, -8, -7, p.white);
        S('head', -4, -3, 10, 11, 3, 3, p.white);
        F('head', -2, 1, 10, 12, 4, 5, p.white);
        F('head', -1, 0, 12, 12, 6, 6, DARK);
        S('head', -4, -2, 18, 20, -1, 0, p.orange);
        S('head', -4, -2, 20, 20, -1, 0, p.boot);
        S('head', -3, -3, 18, 19, 0, 0, p.white);
      },
    },
    {
      name: 'Penguin', expr: 'surprised',
      pal: { navy: 0x1F2F6B, belly: 0xF5F7FF, beak: 0xFF9F1C },
      make: ({ F, base }, p) => {
        base({ fur: p.navy, legs: p.navy, feet: p.beak, hands: p.navy });
        F('body', -2, 1, 4, 9, 2, 2, p.belly);
        F('head', -3, 2, 10, 16, 3, 3, p.belly);
        F('head', -1, 0, 17, 17, 3, 3, p.navy);
        F('head', -1, 0, 12, 12, 4, 5, p.beak);
        F('body', -1, 0, 4, 5, -3, -3, p.navy);
      },
    },
    {
      name: 'Duck', expr: 'wink',
      pal: { yellow: 0xFFD23F, wing: 0xF2B705, beak: 0xFF7A1A },
      face: { mz: 6 },
      make: ({ F, S, base }, p) => {
        base({ fur: p.yellow, legs: p.beak, feet: p.beak, hands: p.wing });
        S('arm', -5, -4, 6, 9, -1, 0, p.wing);
        F('head', -2, 1, 10, 12, 4, 6, p.beak);
        F('head', -1, 0, 18, 19, -1, 0, p.yellow);
        F('body', -2, 1, 4, 6, -4, -3, p.yellow);
        F('body', -1, 0, 6, 7, -4, -4, p.yellow);
      },
    },
    {
      name: 'Elephant', expr: 'neutral',
      pal: { violet: 0x8C7CF0, ear: 0xFF8FC7, tusk: 0xFFF8E8 },
      make: ({ F, S, base }, p) => {
        base({ fur: p.violet, legs: p.violet, feet: 0x6E5FD6, hands: p.violet });
        S('head', -7, -5, 10, 16, -1, 0, p.violet);
        S('head', -6, -5, 11, 15, 0, 0, p.ear);
        F('head', -1, 0, 12, 13, 4, 6, p.violet);
        F('head', -1, 0, 12, 13, 7, 7, 0x6E5FD6);
        S('head', -3, -3, 11, 11, 4, 5, p.tusk);
        F('body', -1, 0, 5, 7, -3, -3, p.violet);
      },
    },
    {
      name: 'Frog', expr: 'happy',
      pal: { green: 0x4CC94C, belly: 0xC8F27A, dark: 0x1E6B2E },
      face: { ey: 16, ez: 1, my: 11 },
      make: ({ F, S, E, base }, p) => {
        base({ fur: p.green, legs: p.green, feet: p.belly, hands: p.belly });
        S('leg', -4, -1, 0, 0, -1, 3, p.belly);
        F('body', -2, 1, 4, 8, 2, 2, p.belly);
        E('head', -4, 3, 16, 17, 2, 3);
        S('head', -4, -2, 16, 19, -1, 1, p.green);
        S('head', -4, -2, 16, 19, 1, 1, WHITE);
        S('head', -4, -4, 11, 11, 3, 3, 0xFF8FA3);
      },
    },
    {
      name: 'Pig', expr: 'sleepy',
      pal: { pink: 0xFF8DB4, dark: 0xE5578A, hoof: 0x8E3B5A },
      make: ({ F, S, base }, p) => {
        base({ fur: p.pink, legs: p.pink, feet: p.hoof, hands: p.dark });
        F('head', -3, 2, 12, 13, 4, 4, p.dark);
        S('head', -2, -2, 12, 13, 4, 4, p.hoof);
        S('head', -4, -3, 18, 19, -1, 0, p.dark);
        S('head', -4, -3, 18, 18, 1, 1, p.dark);
        F('body', -1, 0, 6, 7, -3, -3, p.dark);
      },
    },
    {
      name: 'Turtle', expr: 'cool',
      pal: { shell: 0x14B8A6, dark: 0x0B7A70, skin: 0xA3D94A },
      make: ({ F, S, base }, p) => {
        base({ fur: p.skin, legs: p.skin, feet: 0x7DB834, hands: 0x7DB834 });
        F('body', -2, 1, 4, 8, 2, 2, 0xF3E39A);
        F('body', -4, 3, 4, 10, -4, -3, p.shell);
        F('body', -4, 3, 10, 10, -4, -3, 0x9FE8D8);
        F('body', -4, 3, 4, 4, -4, -3, 0x9FE8D8);
        S('body', -3, -2, 8, 9, -4, -4, p.dark);
        S('body', -3, -2, 5, 6, -4, -4, p.dark);
        F('body', -1, 0, 6, 8, -5, -5, p.dark);
      },
    },
    {
      name: 'Lion', expr: 'angry',
      pal: { gold: 0xF2A93B, mane: 0xC2410C, cream: 0xFFE7B8 },
      face: { mz: 4 },
      make: ({ F, base }, p) => {
        base({ fur: p.gold, legs: p.gold, feet: p.cream, hands: p.cream });
        F('head', -6, 5, 10, 19, -2, 1, p.mane);
        F('head', -2, 1, 10, 12, 4, 4, p.cream);
        F('head', -1, 0, 12, 12, 5, 5, DARK);
        F('body', -1, 0, 5, 5, -6, -3, p.gold);
        F('body', -1, 0, 4, 6, -8, -7, p.mane);
      },
    },
    {
      name: 'Rabbit', expr: 'surprised',
      pal: { fur: 0xF6E1EE, pink: 0xFF8FB8, paw: 0xD9BFD0 },
      make: ({ F, S, base }, p) => {
        base({ fur: p.fur, legs: p.fur, feet: p.paw, hands: p.paw });
        S('head', -3, -2, 18, 25, -1, 0, p.fur);
        S('head', -2, -2, 19, 24, 0, 0, p.pink);
        F('head', -1, 0, 12, 12, 4, 4, p.pink);
        S('head', -4, -4, 11, 12, 3, 3, p.pink);
        F('body', -2, 1, 4, 6, -4, -3, WHITE);
      },
    },
    {
      name: 'Bear', expr: 'happy',
      pal: { brown: 0x7A4A2E, tan: 0xD9A066, nose: 0x22191F },
      face: { mz: 4 },
      make: ({ F, S, base }, p) => {
        base({ fur: p.brown, legs: p.brown, feet: p.tan, hands: p.tan });
        F('body', -2, 1, 4, 8, 2, 2, p.tan);
        F('head', -2, 1, 10, 12, 4, 4, p.tan);
        F('head', -1, 0, 12, 12, 5, 5, p.nose);
        S('head', -4, -3, 18, 19, -2, -1, p.brown);
        S('head', -3, -3, 18, 18, -1, -1, p.tan);
      },
    },
  ];

  const HEAT = 0xFF6B5A;
  const EXPRS = ['neutral', 'happy', 'surprised', 'angry', 'cool', 'sleepy', 'wink', 'dizzy', 'panic', 'fierce', 'smug'];
  const EXPR_LABELS = [
    ['neutral', 'Neutral'],
    ['happy', 'Happy'],
    ['surprised', 'Surprised'],
    ['angry', 'Angry'],
    ['cool', 'Cool'],
    ['sleepy', 'Sleepy'],
    ['wink', 'Wink'],
    ['dizzy', 'Dizzy'],
    ['panic', 'Panic'],
    ['fierce', 'Fierce'],
    ['smug', 'Smug'],
  ];
  const BLINKS = { neutral: 1, surprised: 1 };

  const m = (x) => -1 - x;
  function eyeOpen(ey) {
    return [[-3, ey + 1, WHITE], [-2, ey + 1, DARK], [-3, ey, DARK], [-2, ey, DARK]];
  }
  function mirror(px) {
    return px.concat(px.map(([x, y, c]) => [m(x), y, c]));
  }
  function eyesFor(e, ey) {
    switch (e) {
      case 'happy': return mirror([[-4, ey, DARK], [-3, ey + 1, DARK], [-2, ey, DARK]]);
      case 'surprised': return mirror(eyeOpen(ey).concat([[-3, ey + 3, DARK], [-2, ey + 3, DARK]]));
      case 'angry': return mirror([[-3, ey, DARK], [-2, ey, DARK], [-4, ey + 3, DARK], [-3, ey + 3, DARK], [-3, ey + 2, DARK], [-2, ey + 2, DARK]]);
      case 'cool': return mirror([[-4, ey + 1, DARK], [-3, ey + 1, DARK], [-2, ey + 1, DARK], [-1, ey + 1, DARK], [-4, ey, DARK], [-3, ey, SHINE], [-2, ey, DARK]]);
      case 'sleepy': return mirror([[-4, ey, DARK], [-3, ey, DARK], [-2, ey, DARK]]);
      case 'wink': return eyeOpen(ey).concat([[1, ey, DARK], [2, ey + 1, DARK], [3, ey, DARK]]);
      case 'dizzy': return mirror([[-4, ey + 2, DARK], [-2, ey + 2, DARK], [-3, ey + 1, DARK], [-4, ey, DARK], [-2, ey, DARK]]);
      case 'panic': return mirror([[-4, ey + 3, DARK], [-3, ey + 3, DARK], [-3, ey + 2, WHITE], [-2, ey + 2, WHITE], [-3, ey + 1, WHITE], [-2, ey + 1, DARK], [-3, ey, WHITE], [-2, ey, WHITE]]);
      case 'fierce': return mirror([[-4, ey + 3, DARK], [-3, ey + 3, DARK], [-2, ey + 2, DARK], [-3, ey + 1, DARK], [-2, ey + 1, WHITE], [-3, ey, DARK], [-2, ey, DARK]]);
      case 'smug': return [
        [-4, ey + 2, DARK], [-3, ey + 2, DARK], [-2, ey + 2, DARK], [-3, ey + 1, WHITE], [-2, ey + 1, DARK], [-3, ey, DARK], [-2, ey, DARK],
        [1, ey + 3, DARK], [2, ey + 3, DARK], [1, ey + 2, DARK], [2, ey + 2, DARK], [3, ey + 2, DARK], [1, ey + 1, WHITE], [2, ey + 1, DARK], [1, ey, DARK], [2, ey, DARK],
      ];
      case 'blink': return mirror([[-3, ey, DARK], [-2, ey, DARK]]);
      default: return mirror(eyeOpen(ey));
    }
  }
  function mouthFor(e, my) {
    switch (e) {
      case 'happy': return [[-2, my + 1, DARK], [-1, my + 1, DARK], [0, my + 1, DARK], [1, my + 1, DARK], [-1, my, TONGUE], [0, my, TONGUE]];
      case 'surprised': return [[-1, my, DARK], [0, my, DARK], [-1, my + 1, DARK], [0, my + 1, DARK]];
      case 'angry': return [[-2, my + 1, DARK], [-1, my + 1, WHITE], [0, my + 1, WHITE], [1, my + 1, DARK], [-2, my, DARK], [-1, my, DARK], [0, my, DARK], [1, my, DARK]];
      case 'cool': return [[-2, my, DARK], [-1, my, DARK], [0, my, DARK], [1, my + 1, DARK]];
      case 'wink': return [[-2, my, DARK], [-1, my, DARK], [0, my, DARK], [1, my + 1, DARK]];
      case 'sleepy': return [[0, my, DARK]];
      case 'dizzy': return [[-2, my, DARK], [-1, my + 1, DARK], [0, my, DARK], [1, my + 1, DARK], [1, my, TONGUE]];
      case 'panic': return [[-2, my + 1, DARK], [-1, my + 1, DARK], [0, my + 1, DARK], [1, my + 1, DARK], [-2, my, DARK], [-1, my, TONGUE], [0, my, TONGUE], [1, my, DARK]];
      case 'fierce': return [[-2, my + 1, DARK], [-1, my + 1, DARK], [0, my + 1, DARK], [1, my + 1, DARK], [-2, my, WHITE], [-1, my, DARK], [0, my, DARK], [1, my, WHITE]];
      case 'smug': return [[-2, my, DARK], [-1, my, DARK], [0, my + 1, DARK], [1, my + 1, DARK]];
      default: return [[-2, my, DARK], [-1, my, DARK], [0, my, DARK], [1, my, DARK]];
    }
  }
  function fxFor(e, _ey, my) {
    if (e === 'happy' || e === 'wink') {
      return mirror([[-4, my + 2, BLUSH], [-3, my + 2, BLUSH]]);
    }
    if (e === 'fierce') {
      return mirror([[-4, my + 2, HEAT], [-3, my + 2, HEAT]]);
    }
    return [];
  }

  function hash3(x, y, z) {
    let h = (x * 374761393 + y * 668265263 + z * 2147483647) | 0;
    h = (h ^ (h >>> 13)) * 1274126177;
    return ((h ^ (h >>> 16)) >>> 0) / 4294967295;
  }

  const SW_GL_CACHE_KEY = 'voxel_party_sw_gl_v1';

  function readCachedSoftwareGl() {
    try {
      const val = global.sessionStorage && global.sessionStorage.getItem(SW_GL_CACHE_KEY);
      if (val === '1') return true;
      if (val === '0') return false;
    } catch (_) {}
    return null;
  }

  function writeCachedSoftwareGl(isSw) {
    try {
      if (global.sessionStorage) {
        global.sessionStorage.setItem(SW_GL_CACHE_KEY, isSw ? '1' : '0');
      }
    } catch (_) {}
  }

  function detectSoftwareGl(fallbackOnMissing) {
    const cached = readCachedSoftwareGl();
    if (cached !== null) return cached;
    const gl = document.createElement('canvas').getContext('webgl2') ||
      document.createElement('canvas').getContext('webgl');
    if (!gl) return fallbackOnMissing !== undefined ? fallbackOnMissing : true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const gpu = String(gl.getParameter(ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER));
    const lose = gl.getExtension('WEBGL_lose_context');
    if (lose) lose.loseContext();
    const isSw = /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
    writeCachedSoftwareGl(isSw);
    return isSw;
  }

  // Compact helpers for 16-step bar definitions
  const _n = null;
  function makeBar(drums, bass, chords, melody) {
    return { drums, bass, chords, melody };
  }

  const MUSIC_THEMES = {
    // 1. Tank Battle — Heavy Tactical Synth-Rock / Brass March (D minor, 132 BPM)
    'tank-battle': {
      bpm: 132,
      swing: 0,
      cutoff: 3200,
      delayMix: 0.16,
      drumVol: 0.95,
      leadPatch: 'brass',
      leadVol: 0.115,
      bassPatch: 'bassSaw',
      bassVol: 0.15,
      chordPatch: 'organ',
      chordVol: 0.055,
      bars: [
        makeBar(
          'B.h.S.h.B.B.S.ho',
          [38, _n, 38, _n, 50, _n, 38, _n, 38, _n, 38, _n, 45, _n, 50, _n],
          [[57, 62, 65], _n, _n, _n, _n, _n, [57, 62, 65], _n, _n, _n, _n, _n, [57, 62, 65], _n, _n, _n],
          [[62, 3], _n, _n, 65, [69, 3], _n, _n, 65, [62, 3], _n, _n, 65, [64, 4], _n, _n, _n]
        ),
        makeBar(
          'B.h.S.h.B.B.S.h.',
          [34, _n, 34, _n, 46, _n, 34, _n, 34, _n, 34, _n, 41, _n, 46, _n],
          [[58, 62, 65], _n, _n, _n, _n, _n, [58, 62, 65], _n, _n, _n, _n, _n, [58, 62, 65], _n, _n, _n],
          [[70, 3], _n, _n, 69, [65, 3], _n, _n, 62, [65, 3], _n, _n, 69, [67, 4], _n, _n, _n]
        ),
        makeBar(
          'B.h.S.h.B.B.S.ho',
          [36, _n, 36, _n, 48, _n, 36, _n, 36, _n, 36, _n, 43, _n, 48, _n],
          [[60, 64, 67], _n, _n, _n, _n, _n, [60, 64, 67], _n, _n, _n, _n, _n, [60, 64, 67], _n, _n, _n],
          [[67, 3], _n, _n, 72, [76, 3], _n, _n, 72, [69, 3], _n, _n, 67, [64, 4], _n, _n, _n]
        ),
        makeBar(
          'B.h.S.h.B.T.S.tS',
          [33, _n, 33, _n, 45, _n, 33, _n, 33, _n, 45, _n, 43, _n, 40, _n],
          [[57, 61, 64], _n, _n, _n, _n, _n, [57, 61, 64], _n, [55, 61, 64], _n, _n, _n, _n, _n, _n, _n],
          [[69, 4], _n, _n, _n, [67, 2], _n, 64, _n, [61, 4], _n, _n, _n, [64, 2], _n, 67, _n]
        ),
        makeBar(
          'B.h.S.h.B.B.S.ho',
          [38, _n, 38, _n, 50, _n, 38, _n, 38, _n, 38, _n, 45, _n, 50, _n],
          [[57, 62, 65], _n, _n, _n, _n, _n, [57, 62, 65], _n, _n, _n, _n, _n, [57, 62, 65], _n, _n, _n],
          [[74, 3], _n, _n, 72, [69, 3], _n, _n, 65, [69, 3], _n, _n, 72, [74, 4], _n, _n, _n]
        ),
        makeBar(
          'B.h.S.h.B.B.S.h.',
          [43, _n, 43, _n, 55, _n, 43, _n, 43, _n, 43, _n, 50, _n, 55, _n],
          [[58, 62, 67], _n, _n, _n, _n, _n, [58, 62, 67], _n, _n, _n, _n, _n, [58, 62, 67], _n, _n, _n],
          [[70, 3], _n, _n, 74, [70, 3], _n, _n, 67, [65, 2], _n, 67, _n, [70, 4], _n, _n, _n]
        ),
        makeBar(
          'B.h.S.h.B.B.S.ho',
          [34, _n, 34, _n, 46, _n, 34, _n, 36, _n, 36, _n, 48, _n, 36, _n],
          [[58, 62, 65], _n, _n, _n, _n, _n, _n, _n, [60, 64, 67], _n, _n, _n, _n, _n, _n, _n],
          [[69, 3], _n, _n, 65, [70, 3], _n, _n, 69, [72, 3], _n, _n, 74, [76, 4], _n, _n, _n]
        ),
        makeBar(
          'B.h.S.h.B.T.S.tS',
          [33, _n, 45, _n, 33, _n, 45, _n, 33, _n, 40, _n, 45, _n, 33, _n],
          [[57, 61, 64], _n, _n, _n, _n, _n, _n, _n, [57, 61, 64], _n, _n, _n, _n, _n, _n, _n],
          [[73, 4], _n, _n, _n, [69, 2], _n, 64, _n, [69, 4], _n, _n, _n, 64, _n, 69, _n]
        ),
      ],
    },

    // 2. Road Rush — Outrun Neon Synthwave / Driving Octave Bass (E minor, 142 BPM)
    'road-rush': {
      bpm: 142,
      swing: 0,
      cutoff: 3800,
      delayMix: 0.24,
      drumVol: 0.9,
      leadPatch: 'sawLead',
      leadVol: 0.105,
      bassPatch: 'bassSaw',
      bassVol: 0.145,
      arpPatch: 'chipSquare',
      arpVol: 0.032,
      bars: [
        makeBar(
          'B.h.C.h.B.h.C.ho',
          [40, 40, 52, 40, 40, 40, 52, 40, 40, 40, 52, 40, 40, 40, 52, 40],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[76, 4], _n, _n, _n, [71, 2], _n, [74, 2], _n, [76, 2], _n, 74, _n, [71, 4], _n, _n, _n],
          [64, 67, 71, 76, 64, 67, 71, 76, 64, 67, 71, 76, 64, 67, 71, 76]
        ),
        makeBar(
          'B.h.C.h.B.h.C.ho',
          [36, 36, 48, 36, 36, 36, 48, 36, 36, 36, 48, 36, 36, 36, 48, 36],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[72, 4], _n, _n, _n, [71, 2], _n, [67, 2], _n, [69, 4], _n, _n, _n, [67, 4], _n, _n, _n],
          [60, 64, 67, 72, 60, 64, 67, 72, 60, 64, 67, 72, 60, 64, 67, 72]
        ),
        makeBar(
          'B.h.C.h.B.h.C.ho',
          [38, 38, 50, 38, 38, 38, 50, 38, 38, 38, 50, 38, 38, 38, 50, 38],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[74, 4], _n, _n, _n, [72, 2], _n, [71, 2], _n, [69, 3], _n, _n, 71, [74, 4], _n, _n, _n],
          [62, 66, 69, 74, 62, 66, 69, 74, 62, 66, 69, 74, 62, 66, 69, 74]
        ),
        makeBar(
          'B.h.C.h.B.h.C.CC',
          [35, 35, 47, 35, 35, 35, 47, 35, 38, 38, 50, 38, 40, _n, 47, _n],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[71, 3], _n, _n, 74, [76, 3], _n, _n, 78, [79, 4], _n, _n, _n, [78, 4], _n, _n, _n],
          [59, 62, 66, 71, 59, 62, 66, 71, 62, 66, 69, 74, 62, 66, 69, 74]
        ),
      ],
    },

    // 3. Bull Rush — Spanish Paso Doble / Matador Brass (E Phrygian Dominant, 138 BPM)
    'bull-rush': {
      bpm: 138,
      swing: 0,
      cutoff: 3300,
      delayMix: 0.14,
      drumVol: 0.95,
      leadPatch: 'brass',
      leadVol: 0.12,
      bassPatch: 'bassFm',
      bassVol: 0.15,
      chordPatch: 'pizz',
      chordVol: 0.065,
      bars: [
        makeBar(
          'K.r.S.r.K.r.Srr.',
          [40, _n, _n, _n, 47, _n, _n, _n, 40, _n, _n, _n, 47, _n, 44, _n],
          [_n, _n, [64, 68, 71], _n, _n, _n, [64, 68, 71], _n, _n, _n, [64, 68, 71], _n, _n, _n, [64, 68, 71], _n],
          [[76, 4], _n, _n, _n, [77, 2], _n, [76, 2], _n, [74, 2], _n, [72, 2], _n, [71, 4], _n, _n, _n]
        ),
        makeBar(
          'K.r.Srr.K.K.S.r.',
          [41, _n, _n, _n, 48, _n, _n, _n, 41, _n, _n, _n, 48, _n, 45, _n],
          [_n, _n, [65, 69, 72], _n, _n, _n, [65, 69, 72], _n, _n, _n, [65, 69, 72], _n, _n, _n, [65, 69, 72], _n],
          [[69, 2], _n, [72, 2], _n, [77, 4], _n, _n, _n, [76, 2], _n, [74, 2], _n, [72, 4], _n, _n, _n]
        ),
        makeBar(
          'K.r.S.r.K.r.Srr.',
          [38, _n, _n, _n, 45, _n, _n, _n, 43, _n, _n, _n, 50, _n, _n, _n],
          [_n, _n, [62, 65, 69], _n, _n, _n, [62, 65, 69], _n, _n, _n, [62, 67, 71], _n, _n, _n, [62, 67, 71], _n],
          [[74, 3], _n, _n, 72, [71, 2], _n, [69, 2], _n, [67, 2], _n, [69, 2], _n, [71, 4], _n, _n, _n]
        ),
        makeBar(
          'K.r.S.rrK.K.S.S.',
          [41, _n, _n, _n, 40, _n, _n, _n, 40, _n, 44, _n, 47, _n, 52, _n],
          [_n, _n, [65, 69, 72], _n, [64, 68, 71], _n, _n, _n, _n, _n, [64, 68, 71], _n, [64, 68, 71], _n, _n, _n],
          [[65, 2], _n, [69, 2], _n, [68, 4], _n, _n, _n, 64, _n, 68, _n, 71, _n, 76, _n]
        ),
      ],
    },

    // 4. Hot Potato — Tick-Tock Ska Panic (C minor, 152 BPM)
    'hot-potato': {
      bpm: 152,
      swing: 0,
      cutoff: 3600,
      delayMix: 0.08,
      drumVol: 0.9,
      leadPatch: 'chipSquare',
      leadVol: 0.095,
      bassPatch: 'bassFm',
      bassVol: 0.15,
      chordPatch: 'clav',
      chordVol: 0.08,
      bars: [
        makeBar(
          'KhrhShrhKhrhShrS',
          [36, _n, _n, _n, 43, _n, _n, _n, 36, _n, _n, _n, 43, _n, 46, _n],
          [_n, _n, [60, 63, 67], _n, _n, _n, [60, 63, 67], _n, _n, _n, [60, 63, 67], _n, _n, _n, [60, 63, 67], _n],
          [72, _n, 75, _n, 79, _n, 75, _n, 72, _n, 70, _n, 67, _n, 70, _n]
        ),
        makeBar(
          'KhrhShrhKhrhShrh',
          [44, _n, _n, _n, 51, _n, _n, _n, 44, _n, _n, _n, 51, _n, 48, _n],
          [_n, _n, [60, 63, 68], _n, _n, _n, [60, 63, 68], _n, _n, _n, [60, 63, 68], _n, _n, _n, [60, 63, 68], _n],
          [75, _n, 72, _n, 68, _n, 72, _n, 75, _n, 79, _n, 75, _n, 72, _n]
        ),
        makeBar(
          'KhrhShrhKhrhShrS',
          [41, _n, _n, _n, 48, _n, _n, _n, 41, _n, _n, _n, 48, _n, 44, _n],
          [_n, _n, [60, 65, 68], _n, _n, _n, [60, 65, 68], _n, _n, _n, [60, 65, 68], _n, _n, _n, [60, 65, 68], _n],
          [77, _n, 75, _n, 72, _n, 68, _n, 65, _n, 68, _n, 72, _n, 75, _n]
        ),
        makeBar(
          'KhrhShrhKhShShSS',
          [43, _n, _n, _n, 50, _n, _n, _n, 43, _n, 47, _n, 50, _n, 43, _n],
          [_n, _n, [59, 62, 67], _n, _n, _n, [59, 62, 67], _n, _n, _n, [59, 65, 67], _n, _n, _n, [59, 65, 67], _n],
          [74, _n, 71, _n, 67, _n, 71, _n, 74, _n, 77, _n, 79, _n, 74, _n]
        ),
      ],
    },

    // 5. Night Museum Heist — Cool Spy Jazz / Chromatic Stealth (A minor, 112 BPM, swing)
    'night-museum-heist': {
      bpm: 112,
      swing: 0.26,
      cutoff: 2900,
      delayMix: 0.22,
      drumVol: 0.78,
      leadPatch: 'bell',
      leadVol: 0.11,
      bassPatch: 'bassPluck',
      bassVol: 0.17,
      chordPatch: 'pizz',
      chordVol: 0.065,
      bars: [
        makeBar(
          'K..h.r.hK.h..r.o',
          [45, _n, _n, _n, 47, _n, _n, _n, 48, _n, _n, _n, 49, _n, _n, _n],
          [_n, _n, _n, [64, 69, 72], _n, _n, _n, _n, _n, _n, [64, 69, 72], _n, _n, _n, _n, _n],
          [69, _n, _n, _n, _n, _n, 72, _n, 76, _n, _n, _n, 75, _n, 76, _n]
        ),
        makeBar(
          'K..h.r.hK..h.r.h',
          [50, _n, _n, _n, 49, _n, _n, _n, 48, _n, _n, _n, 47, _n, _n, _n],
          [_n, _n, _n, [65, 69, 72], _n, _n, _n, _n, _n, _n, [64, 69, 72], _n, _n, _n, _n, _n],
          [74, _n, _n, _n, 72, _n, _n, _n, 69, _n, _n, _n, _n, _n, _n, _n]
        ),
        makeBar(
          'K..h.r.hK.h..r.o',
          [41, _n, _n, _n, 45, _n, _n, _n, 50, _n, _n, _n, 48, _n, _n, _n],
          [_n, _n, _n, [63, 69, 72], _n, _n, _n, _n, _n, _n, [65, 69, 72], _n, _n, _n, _n, _n],
          [65, _n, 69, _n, 72, _n, _n, _n, 74, _n, 72, _n, 69, _n, _n, _n]
        ),
        makeBar(
          'K..h.r.hK.h.r.h.',
          [40, _n, _n, _n, 44, _n, _n, _n, 47, _n, _n, _n, 40, _n, _n, _n],
          [_n, _n, _n, [62, 68, 71], _n, _n, _n, _n, _n, _n, [64, 68, 71], _n, _n, _n, _n, _n],
          [68, _n, 71, _n, 74, _n, 76, _n, [71, 4], _n, _n, _n, 64, _n, 68, _n]
        ),
      ],
    },

    // 6. Phantom Manor — Haunted Gothic Pipe Organ & Music Box (D harmonic minor, 116 BPM)
    'phantom-manor': {
      bpm: 116,
      swing: 0.14,
      cutoff: 2700,
      delayMix: 0.28,
      drumVol: 0.68,
      leadPatch: 'bell',
      leadVol: 0.105,
      bassPatch: 'bassPluck',
      bassVol: 0.15,
      chordPatch: 'organ',
      chordVol: 0.08,
      bars: [
        makeBar(
          'B..r.w.rB..r.w.r',
          [38, _n, _n, _n, _n, _n, 45, _n, 38, _n, _n, _n, _n, _n, 45, _n],
          [[50, 57, 62, 65], _n, _n, _n, _n, _n, _n, _n, [57, 62, 65], _n, _n, _n, _n, _n, _n, _n],
          [74, _n, _n, 77, [76, 2], _n, 73, _n, [74, 4], _n, _n, _n, 69, _n, _n, _n]
        ),
        makeBar(
          'B..r.w.rB..rS..r',
          [34, _n, _n, _n, _n, _n, 41, _n, 34, _n, _n, _n, _n, _n, 41, _n],
          [[58, 62, 65], _n, _n, _n, _n, _n, _n, _n, [58, 62, 65], _n, _n, _n, _n, _n, _n, _n],
          [70, _n, _n, 74, [72, 2], _n, 70, _n, [69, 4], _n, _n, _n, _n, _n, 65, _n]
        ),
        makeBar(
          'B..r.w.rB..r.w.r',
          [43, _n, _n, _n, _n, _n, 50, _n, 43, _n, _n, _n, _n, _n, 50, _n],
          [[55, 62, 67], _n, _n, _n, _n, _n, _n, _n, [58, 62, 67], _n, _n, _n, _n, _n, _n, _n],
          [67, _n, _n, 70, [74, 2], _n, 79, _n, [77, 4], _n, _n, _n, 74, _n, _n, _n]
        ),
        makeBar(
          'B..r.w.rB..rS.w.',
          [33, _n, _n, _n, _n, _n, 40, _n, 33, _n, _n, _n, 45, _n, 40, _n],
          [[57, 61, 64], _n, _n, _n, _n, _n, _n, _n, [55, 61, 64], _n, _n, _n, _n, _n, _n, _n],
          [73, _n, _n, 76, [79, 2], _n, 76, _n, [73, 4], _n, _n, _n, 69, _n, 64, _n]
        ),
      ],
    },

    // 7. Goal Rush — Stadium Carnival Samba (G major, 126 BPM)
    'goal-rush': {
      bpm: 126,
      swing: 0.08,
      cutoff: 3500,
      delayMix: 0.12,
      drumVol: 0.92,
      leadPatch: 'whistle',
      leadVol: 0.12,
      bassPatch: 'bassFm',
      bassVol: 0.15,
      chordPatch: 'organ',
      chordVol: 0.07,
      bars: [
        makeBar(
          'K.w.S.whK.KwS.w.',
          [43, _n, _n, 50, _n, _n, 43, _n, 43, _n, _n, 50, _n, _n, 43, _n],
          [[59, 62, 67], _n, _n, [59, 62, 67], _n, _n, [59, 62, 67], _n, _n, _n, [59, 62, 67], _n, [59, 62, 67], _n, _n, _n],
          [[79, 3], _n, _n, 76, [74, 2], _n, [71, 2], _n, 74, _n, 76, _n, [79, 4], _n, _n, _n]
        ),
        makeBar(
          'K.w.S.whK.KwS.wo',
          [40, _n, _n, 47, _n, _n, 40, _n, 40, _n, _n, 47, _n, _n, 40, _n],
          [[59, 64, 67], _n, _n, [59, 64, 67], _n, _n, [59, 64, 67], _n, _n, _n, [59, 64, 67], _n, [59, 64, 67], _n, _n, _n],
          [[76, 3], _n, _n, 74, [71, 2], _n, [67, 2], _n, 71, _n, 74, _n, [76, 4], _n, _n, _n]
        ),
        makeBar(
          'K.w.S.whK.KwS.w.',
          [48, _n, _n, 43, _n, _n, 48, _n, 48, _n, _n, 43, _n, _n, 48, _n],
          [[60, 64, 67], _n, _n, [60, 64, 67], _n, _n, [60, 64, 67], _n, _n, _n, [60, 64, 67], _n, [60, 64, 67], _n, _n, _n],
          [[72, 2], _n, 76, _n, [79, 3], _n, 76, [72, 2], _n, 74, _n, [76, 4], _n, _n, _n]
        ),
        makeBar(
          'K.w.S.whKKw.S.SS',
          [50, _n, _n, 45, _n, _n, 50, _n, 50, _n, 45, _n, 43, _n, 50, _n],
          [[60, 66, 69], _n, _n, [60, 66, 69], _n, _n, [60, 66, 69], _n, _n, _n, [60, 66, 69], _n, [62, 66, 69], _n, _n, _n],
          [[74, 2], _n, 78, _n, [81, 3], _n, 78, [74, 2], _n, 72, _n, [71, 4], _n, _n, _n]
        ),
      ],
    },

    // 8. Ice Sumo — Crisp Winter Electro-Bounce (F major, 132 BPM)
    'ice-sumo': {
      bpm: 132,
      swing: 0,
      cutoff: 3900,
      delayMix: 0.2,
      drumVol: 0.88,
      leadPatch: 'bell',
      leadVol: 0.115,
      bassPatch: 'bassFm',
      bassVol: 0.15,
      arpPatch: 'chipSquare',
      arpVol: 0.03,
      bars: [
        makeBar(
          'K.h.C.h.K.K.C.ho',
          [41, _n, 53, _n, 41, _n, 48, _n, 41, _n, 53, _n, 48, _n, 45, _n],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[77, 2], _n, 72, _n, [77, 2], _n, 81, _n, [79, 3], _n, _n, 77, [76, 4], _n, _n, _n],
          [65, 69, 72, 77, 65, 69, 72, 77, 65, 69, 72, 77, 65, 69, 72, 77]
        ),
        makeBar(
          'K.h.C.h.K.K.C.h.',
          [36, _n, 48, _n, 36, _n, 43, _n, 36, _n, 48, _n, 43, _n, 40, _n],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[72, 2], _n, 67, _n, [72, 2], _n, 76, _n, [74, 3], _n, _n, 72, [69, 4], _n, _n, _n],
          [60, 64, 67, 72, 60, 64, 67, 72, 60, 64, 67, 72, 60, 64, 67, 72]
        ),
        makeBar(
          'K.h.C.h.K.K.C.ho',
          [38, _n, 50, _n, 38, _n, 45, _n, 34, _n, 46, _n, 34, _n, 41, _n],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[74, 2], _n, 69, _n, [74, 2], _n, 77, _n, [74, 3], _n, _n, 70, [69, 4], _n, _n, _n],
          [62, 65, 69, 74, 62, 65, 69, 74, 58, 62, 65, 70, 58, 62, 65, 70]
        ),
        makeBar(
          'K.h.C.h.K.T.C.CC',
          [36, _n, 48, _n, 43, _n, 36, _n, 36, _n, 43, _n, 48, _n, 36, _n],
          [_n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[72, 2], _n, 76, _n, [79, 3], _n, 76, [72, 2], _n, 74, _n, [76, 4], _n, _n, _n],
          [60, 64, 67, 72, 60, 64, 67, 72, 60, 65, 67, 72, 60, 64, 67, 72]
        ),
      ],
    },

    // 9. Cake Fight — Sweet Bakery Funk / Disco Groove (Bb major, 120 BPM, swing)
    'cake-fight': {
      bpm: 120,
      swing: 0.2,
      cutoff: 3400,
      delayMix: 0.1,
      drumVol: 0.92,
      leadPatch: 'brass',
      leadVol: 0.1,
      bassPatch: 'bassFm',
      bassVol: 0.155,
      chordPatch: 'clav',
      chordVol: 0.085,
      bars: [
        makeBar(
          'K..hS.h.K.KhS.ho',
          [34, _n, _n, 46, _n, _n, 41, _n, 43, _n, 46, _n, 41, _n, _n, _n],
          [_n, _n, [62, 65, 68], _n, _n, _n, [62, 65, 68], _n, _n, _n, _n, [62, 65, 68], _n, _n, [62, 65, 68], _n],
          [[70, 2], _n, 74, _n, [77, 2], _n, 74, _n, _n, 72, 70, _n, [67, 4], _n, _n, _n]
        ),
        makeBar(
          'K..hS.h.K.KhS.h.',
          [39, _n, _n, 51, _n, _n, 46, _n, 48, _n, 51, _n, 46, _n, _n, _n],
          [_n, _n, [63, 67, 70], _n, _n, _n, [63, 67, 70], _n, _n, _n, _n, [63, 67, 70], _n, _n, [63, 67, 70], _n],
          [[75, 2], _n, 74, _n, [70, 2], _n, 67, _n, _n, 70, 72, _n, [74, 4], _n, _n, _n]
        ),
        makeBar(
          'K..hS.h.K.KhS.ho',
          [43, _n, _n, 55, _n, _n, 50, _n, 43, _n, 50, _n, 53, _n, _n, _n],
          [_n, _n, [62, 65, 67], _n, _n, _n, [62, 65, 67], _n, _n, _n, _n, [62, 65, 67], _n, _n, [62, 65, 67], _n],
          [[79, 2], _n, 77, _n, [74, 2], _n, 70, _n, _n, 74, 77, _n, [79, 4], _n, _n, _n]
        ),
        makeBar(
          'K..hS.h.K.KS.S.S',
          [41, _n, _n, 53, _n, _n, 48, _n, 41, _n, 45, _n, 48, _n, 53, _n],
          [_n, _n, [60, 65, 69], _n, _n, _n, [60, 65, 69], _n, _n, _n, [60, 63, 69], _n, _n, _n, [60, 63, 69], _n],
          [[77, 2], _n, 74, _n, [72, 2], _n, 69, _n, [65, 2], _n, [69, 2], _n, [72, 4], _n, _n, _n]
        ),
      ],
    },

    // 10. Sky Stack — Dreamy Cloud Chiptune / Floating Pad (D major, 122 BPM)
    'sky-stack': {
      bpm: 122,
      swing: 0,
      cutoff: 3600,
      delayMix: 0.25,
      drumVol: 0.78,
      leadPatch: 'chipSquare',
      leadVol: 0.09,
      bassPatch: 'bassPluck',
      bassVol: 0.14,
      chordPatch: 'organ',
      chordVol: 0.055,
      arpPatch: 'bell',
      arpVol: 0.03,
      bars: [
        makeBar(
          'K..h.hS.K.h..hSo',
          [38, _n, _n, _n, 45, _n, _n, _n, 38, _n, _n, _n, 45, _n, _n, _n],
          [[62, 66, 69], _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[74, 3], _n, _n, 78, [81, 4], _n, _n, _n, [78, 2], _n, [76, 2], _n, [74, 4], _n, _n, _n],
          [62, _n, 66, _n, 69, _n, 74, _n, 62, _n, 66, _n, 69, _n, 74, _n]
        ),
        makeBar(
          'K..h.hS.K.h..hS.',
          [45, _n, _n, _n, 52, _n, _n, _n, 45, _n, _n, _n, 52, _n, _n, _n],
          [[61, 64, 69], _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[73, 3], _n, _n, 76, [81, 4], _n, _n, _n, [79, 2], _n, [76, 2], _n, [73, 4], _n, _n, _n],
          [61, _n, 64, _n, 69, _n, 73, _n, 61, _n, 64, _n, 69, _n, 73, _n]
        ),
        makeBar(
          'K..h.hS.K.h..hSo',
          [47, _n, _n, _n, 54, _n, _n, _n, 47, _n, _n, _n, 54, _n, _n, _n],
          [[62, 66, 71], _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n, _n],
          [[71, 3], _n, _n, 74, [78, 4], _n, _n, _n, [74, 2], _n, [73, 2], _n, [71, 4], _n, _n, _n],
          [59, _n, 62, _n, 66, _n, 71, _n, 59, _n, 62, _n, 66, _n, 71, _n]
        ),
        makeBar(
          'K..h.hS.K.h.S.hS',
          [43, _n, _n, _n, 50, _n, _n, _n, 45, _n, _n, _n, 52, _n, _n, _n],
          [[62, 67, 71], _n, _n, _n, _n, _n, _n, _n, [61, 64, 69], _n, _n, _n, _n, _n, _n, _n],
          [[79, 3], _n, _n, 78, [74, 4], _n, _n, _n, [76, 4], _n, _n, _n, [73, 4], _n, _n, _n],
          [59, _n, 62, _n, 67, _n, 71, _n, 61, _n, 64, _n, 69, _n, 76, _n]
        ),
      ],
    },

    // 11. Podium — Grand Champion Brass Fanfare & Timpani (C major, 118 BPM)
    podium: {
      bpm: 118,
      swing: 0,
      cutoff: 3400,
      delayMix: 0.2,
      drumVol: 0.9,
      leadPatch: 'brass',
      leadVol: 0.125,
      bassPatch: 'bassSaw',
      bassVol: 0.145,
      chordPatch: 'organ',
      chordVol: 0.065,
      arpPatch: 'bell',
      arpVol: 0.032,
      bars: [
        makeBar(
          'B.t.S.TTB.B.S.tS',
          [48, _n, _n, _n, 55, _n, _n, _n, 48, _n, _n, _n, 55, _n, 48, _n],
          [[60, 64, 67], _n, _n, _n, _n, _n, _n, _n, [60, 64, 67], _n, _n, _n, _n, _n, _n, _n],
          [[72, 4], _n, _n, _n, [76, 2], _n, [79, 2], _n, [84, 6], _n, _n, _n, _n, _n, 79, _n],
          [64, _n, 67, _n, 72, _n, 67, _n, 64, _n, 67, _n, 72, _n, 67, _n]
        ),
        makeBar(
          'B.t.S.h.B.B.S.tS',
          [43, _n, _n, _n, 50, _n, _n, _n, 43, _n, _n, _n, 50, _n, 43, _n],
          [[59, 62, 67], _n, _n, _n, _n, _n, _n, _n, [59, 62, 67], _n, _n, _n, _n, _n, _n, _n],
          [[79, 3], _n, _n, 76, [74, 3], _n, _n, 71, [74, 4], _n, _n, _n, [79, 4], _n, _n, _n],
          [62, _n, 67, _n, 71, _n, 67, _n, 62, _n, 67, _n, 71, _n, 67, _n]
        ),
        makeBar(
          'B.t.S.TTB.B.S.tS',
          [45, _n, _n, _n, 52, _n, _n, _n, 41, _n, _n, _n, 48, _n, 41, _n],
          [[60, 64, 69], _n, _n, _n, _n, _n, _n, _n, [60, 65, 69], _n, _n, _n, _n, _n, _n, _n],
          [[76, 3], _n, _n, 72, [69, 3], _n, _n, 72, [77, 4], _n, _n, _n, [76, 2], _n, [72, 2], _n],
          [64, _n, 69, _n, 72, _n, 69, _n, 65, _n, 69, _n, 72, _n, 69, _n]
        ),
        makeBar(
          'B.t.S.h.B.TTS.SS',
          [50, _n, _n, _n, 45, _n, _n, _n, 43, _n, 50, _n, 55, _n, 43, _n],
          [[62, 65, 69], _n, _n, _n, _n, _n, _n, _n, [62, 67, 71], _n, _n, _n, _n, _n, _n, _n],
          [[74, 3], _n, _n, 77, [81, 4], _n, _n, _n, [79, 4], _n, _n, _n, [74, 2], _n, [79, 2], _n],
          [65, _n, 69, _n, 74, _n, 69, _n, 67, _n, 71, _n, 74, _n, 71, _n]
        ),
      ],
    },
  };

  // Backwards-compatible aliases if explicit generic theme is passed
  MUSIC_THEMES.action = MUSIC_THEMES['tank-battle'];
  MUSIC_THEMES.party = MUSIC_THEMES['cake-fight'];
  MUSIC_THEMES.heist = MUSIC_THEMES['night-museum-heist'];

  function resolveMusicTheme(explicitTheme) {
    if (explicitTheme && MUSIC_THEMES[explicitTheme]) return MUSIC_THEMES[explicitTheme];
    const path = (global.location && global.location.pathname) || '';
    if (/podium/.test(path)) return MUSIC_THEMES.podium;
    if (/night-museum-heist/.test(path)) return MUSIC_THEMES['night-museum-heist'];
    if (/phantom-manor/.test(path)) return MUSIC_THEMES['phantom-manor'];
    if (/tank-battle/.test(path)) return MUSIC_THEMES['tank-battle'];
    if (/road-rush/.test(path)) return MUSIC_THEMES['road-rush'];
    if (/bull-rush/.test(path)) return MUSIC_THEMES['bull-rush'];
    if (/hot-potato/.test(path)) return MUSIC_THEMES['hot-potato'];
    if (/goal-rush/.test(path)) return MUSIC_THEMES['goal-rush'];
    if (/ice-sumo/.test(path)) return MUSIC_THEMES['ice-sumo'];
    if (/cake-fight/.test(path)) return MUSIC_THEMES['cake-fight'];
    if (/sky-stack/.test(path)) return MUSIC_THEMES['sky-stack'];
    return MUSIC_THEMES['tank-battle'];
  }

  function midiFreq(midi) {
    return 440 * Math.pow(2, (midi - 69) / 12);
  }

  function createAudio(opts) {
    const muEl = opts && opts.muteBtn;
    const musicEnabled = !(opts && opts.music === false);
    const theme = resolveMusicTheme(opts && opts.musicTheme);
    const stepSec = 60 / theme.bpm / 4; // 16th-note resolution
    const totalSteps = theme.bars.length * 16;
    let ctx = null;
    let noiseBuf = null;
    let muted = false;
    let simPaused = false;
    let matchFinished = false;
    let musicWanted = false;
    let musicTimer = 0;
    let musicBus = null;
    let fxBus = null;
    let musicFilter = null;
    let masterComp = null;
    let delayNode = null;
    let delayFeedback = null;
    let delayFilter = null;
    const staleNodes = [];
    let nextStepTime = 0;
    let currentStep = 0;

    function syncBtn() {
      if (muEl) muEl.textContent = muted ? '\u{1F507}' : '\u{1F50A}';
    }

    function ensureMasterComp() {
      if (!ctx) return null;
      if (!masterComp) {
        if (typeof ctx.createDynamicsCompressor === 'function') {
          const comp = ctx.createDynamicsCompressor();
          comp.threshold.setValueAtTime(-12, ctx.currentTime);
          comp.knee.setValueAtTime(12, ctx.currentTime);
          comp.ratio.setValueAtTime(6, ctx.currentTime);
          comp.attack.setValueAtTime(0.003, ctx.currentTime);
          comp.release.setValueAtTime(0.14, ctx.currentTime);
          comp.connect(ctx.destination);
          masterComp = comp;
        } else {
          masterComp = ctx.destination;
        }
      }
      return masterComp;
    }

    function ensureNoiseBuf() {
      if (!ctx) return null;
      if (!noiseBuf) {
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        const ch = noiseBuf.getChannelData(0);
        for (let i = 0; i < ch.length; i++) ch[i] = Math.random() * 2 - 1;
      }
      return noiseBuf;
    }

    function cleanupStaleNodes() {
      while (staleNodes.length) {
        const bundle = staleNodes.pop();
        for (let i = 0; i < bundle.length; i++) {
          try {
            if (bundle[i]) bundle[i].disconnect();
          } catch (_) {}
        }
      }
    }

    function stopMusicLoop() {
      if (musicTimer) {
        clearInterval(musicTimer);
        musicTimer = 0;
      }
      if (musicBus && ctx) {
        const oldNodes = [musicBus, fxBus, musicFilter, delayNode, delayFeedback, delayFilter];
        musicBus = null;
        fxBus = null;
        musicFilter = null;
        delayNode = null;
        delayFeedback = null;
        delayFilter = null;
        try {
          const now = ctx.currentTime;
          oldNodes[0].gain.cancelScheduledValues(now);
          oldNodes[0].gain.setValueAtTime(Math.max(oldNodes[0].gain.value, 0.0001), now);
          oldNodes[0].gain.exponentialRampToValueAtTime(0.0001, now + 0.05);
        } catch (_) {}
        staleNodes.push(oldNodes);
      }
    }

    function connectVoice(node, sendFx) {
      if (!musicBus) return;
      node.connect(musicBus);
      if (sendFx && fxBus) node.connect(fxBus);
    }

    function playOscEnv(freq, time, dur, type, vol, endFreq, sendFx) {
      if (!ctx || !musicBus) return;
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(freq, time);
      if (endFreq !== undefined && endFreq !== null) {
        o.frequency.exponentialRampToValueAtTime(Math.max(endFreq, 20), time + dur);
      }
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.005);
      g.gain.exponentialRampToValueAtTime(0.0004, time + dur);
      o.connect(g);
      connectVoice(g, sendFx);
      o.start(time);
      o.stop(time + dur + 0.02);
    }

    function playNoiseHit(time, dur, filterType, f0, f1, q, vol) {
      if (!ctx || !musicBus) return;
      const buf = ensureNoiseBuf();
      if (!buf) return;
      const s = ctx.createBufferSource();
      const fl = ctx.createBiquadFilter();
      const g = ctx.createGain();
      s.buffer = buf;
      fl.type = filterType;
      fl.frequency.setValueAtTime(f0, time);
      if (f1 && f1 !== f0) {
        fl.frequency.exponentialRampToValueAtTime(Math.max(f1, 40), time + dur);
      }
      fl.Q.setValueAtTime(q, time);
      g.gain.setValueAtTime(0.0001, time);
      g.gain.linearRampToValueAtTime(vol, time + 0.002);
      g.gain.exponentialRampToValueAtTime(0.0004, time + dur);
      s.connect(fl);
      fl.connect(g);
      g.connect(musicBus);
      s.start(time);
      s.stop(time + dur + 0.02);
    }

    function playDrum(ch, time, scale) {
      const s = scale || 1;
      switch (ch) {
        case 'K': // Tight arcade punch kick
          playOscEnv(145, time, 0.11, 'sine', 0.24 * s, 44, false);
          break;
        case 'B': // Heavy booming kick / timpani hit
          playOscEnv(122, time, 0.16, 'sine', 0.27 * s, 38, false);
          playOscEnv(240, time, 0.025, 'triangle', 0.07 * s, 80, false);
          break;
        case 'S': // Snappy noise + wood snare
          playNoiseHit(time, 0.105, 'bandpass', 1800, 1100, 0.9, 0.14 * s);
          playOscEnv(195, time, 0.06, 'triangle', 0.105 * s, 110, false);
          break;
        case 'C': // Layered synthwave/funk clap
          playNoiseHit(time, 0.095, 'bandpass', 1450, 1200, 1.1, 0.11 * s);
          playNoiseHit(time + 0.014, 0.11, 'bandpass', 1650, 1150, 1.0, 0.10 * s);
          break;
        case 'h': // Crisp closed hi-hat
          playNoiseHit(time, 0.032, 'highpass', 7200, 7200, 0.7, 0.055 * s);
          break;
        case 'o': // Open hi-hat sizzle
          playNoiseHit(time, 0.15, 'highpass', 6000, 5200, 0.7, 0.065 * s);
          break;
        case 'r': // Clave / rimshot click
          playOscEnv(1180, time, 0.026, 'triangle', 0.08 * s, 840, false);
          break;
        case 'w': // Carnival agogo / cowbell
          playOscEnv(560, time, 0.065, 'square', 0.038 * s, 540, false);
          playOscEnv(845, time, 0.055, 'triangle', 0.045 * s, 825, false);
          break;
        case 't': // Low tom
          playOscEnv(155, time, 0.14, 'sine', 0.17 * s, 82, false);
          break;
        case 'T': // High tom
          playOscEnv(235, time, 0.11, 'sine', 0.15 * s, 138, false);
          break;
      }
    }

    function playPatch(patch, freq, time, dur, vol, sendFx) {
      if (!ctx || !musicBus) return;
      switch (patch) {
        case 'brass': {
          const o1 = ctx.createOscillator();
          const o2 = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o1.type = 'sawtooth';
          o2.type = 'sawtooth';
          o1.frequency.setValueAtTime(freq * 0.996, time);
          o2.frequency.setValueAtTime(freq * 1.004, time);
          fl.type = 'lowpass';
          fl.Q.setValueAtTime(1.4, time);
          fl.frequency.setValueAtTime(Math.min(freq * 1.6, 1200), time);
          fl.frequency.exponentialRampToValueAtTime(Math.min(freq * 4.8, 5200), time + Math.min(0.05, dur * 0.35));
          fl.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.8, 420), time + dur);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol * 0.65, time + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0005, time + dur);
          o1.connect(fl);
          o2.connect(fl);
          fl.connect(g);
          connectVoice(g, sendFx);
          o1.start(time);
          o2.start(time);
          o1.stop(time + dur + 0.02);
          o2.stop(time + dur + 0.02);
          break;
        }
        case 'sawLead': {
          const o1 = ctx.createOscillator();
          const o2 = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o1.type = 'sawtooth';
          o2.type = 'sawtooth';
          o1.frequency.setValueAtTime(freq * 0.995, time);
          o2.frequency.setValueAtTime(freq * 1.005, time);
          fl.type = 'lowpass';
          fl.frequency.setValueAtTime(3400, time);
          fl.Q.setValueAtTime(1.1, time);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol * 0.55, time + 0.012);
          g.gain.exponentialRampToValueAtTime(0.0005, time + dur);
          o1.connect(fl);
          o2.connect(fl);
          fl.connect(g);
          connectVoice(g, sendFx);
          o1.start(time);
          o2.start(time);
          o1.stop(time + dur + 0.02);
          o2.stop(time + dur + 0.02);
          break;
        }
        case 'chipSquare': {
          const o = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'square';
          o.frequency.setValueAtTime(freq, time);
          fl.type = 'lowpass';
          fl.frequency.setValueAtTime(4000, time);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol * 0.65, time + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0005, time + dur);
          o.connect(fl);
          fl.connect(g);
          connectVoice(g, sendFx);
          o.start(time);
          o.stop(time + dur + 0.02);
          break;
        }
        case 'whistle': {
          const o1 = ctx.createOscillator();
          const o2 = ctx.createOscillator();
          const g = ctx.createGain();
          o1.type = 'sine';
          o2.type = 'triangle';
          o1.frequency.setValueAtTime(freq * 0.97, time);
          o1.frequency.exponentialRampToValueAtTime(freq, time + 0.022);
          o2.frequency.setValueAtTime(freq * 2, time);
          const g2 = ctx.createGain();
          g2.gain.setValueAtTime(0.14, time);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.018);
          g.gain.exponentialRampToValueAtTime(0.0005, time + dur);
          o1.connect(g);
          o2.connect(g2);
          g2.connect(g);
          connectVoice(g, sendFx);
          o1.start(time);
          o2.start(time);
          o1.stop(time + dur + 0.02);
          o2.stop(time + dur + 0.02);
          break;
        }
        case 'pizz': {
          const o = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          const d = Math.min(dur, 0.17);
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(freq, time);
          fl.type = 'lowpass';
          fl.Q.setValueAtTime(1.8, time);
          fl.frequency.setValueAtTime(Math.min(freq * 5.2, 4800), time);
          fl.frequency.exponentialRampToValueAtTime(Math.max(freq * 1.1, 220), time + d);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0005, time + d);
          o.connect(fl);
          fl.connect(g);
          connectVoice(g, sendFx);
          o.start(time);
          o.stop(time + d + 0.02);
          break;
        }
        case 'organ': {
          const o1 = ctx.createOscillator();
          const o2 = ctx.createOscillator();
          const g2 = ctx.createGain();
          const g = ctx.createGain();
          o1.type = 'triangle';
          o2.type = 'sine';
          o1.frequency.setValueAtTime(freq, time);
          o2.frequency.setValueAtTime(freq * 2, time);
          g2.gain.setValueAtTime(0.4, time);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.016);
          g.gain.exponentialRampToValueAtTime(0.0006, time + dur);
          o1.connect(g);
          o2.connect(g2);
          g2.connect(g);
          connectVoice(g, sendFx);
          o1.start(time);
          o2.start(time);
          o1.stop(time + dur + 0.02);
          o2.stop(time + dur + 0.02);
          break;
        }
        case 'bell': {
          const car = ctx.createOscillator();
          const mod = ctx.createOscillator();
          const modG = ctx.createGain();
          const g = ctx.createGain();
          car.type = 'sine';
          mod.type = 'sine';
          car.frequency.setValueAtTime(freq, time);
          mod.frequency.setValueAtTime(freq * 2.41, time);
          modG.gain.setValueAtTime(freq * 1.35, time);
          modG.gain.exponentialRampToValueAtTime(1, time + Math.min(dur * 0.7, 0.24));
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.004);
          g.gain.exponentialRampToValueAtTime(0.0004, time + dur);
          mod.connect(modG);
          modG.connect(car.frequency);
          car.connect(g);
          connectVoice(g, sendFx);
          car.start(time);
          mod.start(time);
          car.stop(time + dur + 0.02);
          mod.stop(time + dur + 0.02);
          break;
        }
        case 'clav': {
          const o = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          const d = Math.min(dur, 0.14);
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(freq, time);
          fl.type = 'bandpass';
          fl.Q.setValueAtTime(1.8, time);
          fl.frequency.setValueAtTime(2500, time);
          fl.frequency.exponentialRampToValueAtTime(680, time + d);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.003);
          g.gain.exponentialRampToValueAtTime(0.0005, time + d);
          o.connect(fl);
          fl.connect(g);
          connectVoice(g, false);
          o.start(time);
          o.stop(time + d + 0.02);
          break;
        }
        case 'bassSaw': {
          const o = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'sawtooth';
          o.frequency.setValueAtTime(freq, time);
          fl.type = 'lowpass';
          fl.Q.setValueAtTime(1.5, time);
          fl.frequency.setValueAtTime(860, time);
          fl.frequency.exponentialRampToValueAtTime(220, time + dur);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
          o.connect(fl);
          fl.connect(g);
          connectVoice(g, false);
          o.start(time);
          o.stop(time + dur + 0.02);
          break;
        }
        case 'bassFm': {
          const car = ctx.createOscillator();
          const mod = ctx.createOscillator();
          const modG = ctx.createGain();
          const g = ctx.createGain();
          car.type = 'triangle';
          mod.type = 'sine';
          car.frequency.setValueAtTime(freq, time);
          mod.frequency.setValueAtTime(freq * 2, time);
          modG.gain.setValueAtTime(freq * 1.4, time);
          modG.gain.exponentialRampToValueAtTime(1, time + 0.07);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.005);
          g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
          mod.connect(modG);
          modG.connect(car.frequency);
          car.connect(g);
          connectVoice(g, false);
          car.start(time);
          mod.start(time);
          car.stop(time + dur + 0.02);
          mod.stop(time + dur + 0.02);
          break;
        }
        case 'bassPluck': {
          const o = ctx.createOscillator();
          const fl = ctx.createBiquadFilter();
          const g = ctx.createGain();
          o.type = 'triangle';
          o.frequency.setValueAtTime(freq, time);
          fl.type = 'lowpass';
          fl.frequency.setValueAtTime(720, time);
          fl.frequency.exponentialRampToValueAtTime(210, time + dur);
          g.gain.setValueAtTime(0.0001, time);
          g.gain.linearRampToValueAtTime(vol, time + 0.006);
          g.gain.exponentialRampToValueAtTime(0.0008, time + dur);
          o.connect(fl);
          fl.connect(g);
          connectVoice(g, false);
          o.start(time);
          o.stop(time + dur + 0.02);
          break;
        }
        default:
          playOscEnv(freq, time, dur, 'triangle', vol, null, sendFx);
      }
    }

    function scheduleMusicStep(step, time) {
      const bar = theme.bars[Math.floor(step / 16)];
      const s = step % 16;
      const t = time + (s % 2 === 1 ? stepSec * (theme.swing || 0) : 0);

      // 1. Expressive Lead Melody ([midi, stepLen] or midi)
      const leadItem = bar.melody && bar.melody[s];
      if (leadItem !== null && leadItem !== undefined) {
        const midi = Array.isArray(leadItem) ? leadItem[0] : leadItem;
        const lenSteps = Array.isArray(leadItem) ? leadItem[1] : 1;
        const dur = Math.max(stepSec * 0.72, stepSec * lenSteps * 0.9);
        playPatch(theme.leadPatch, midiFreq(midi), t, dur, theme.leadVol, true);
      }

      // 2. Bassline
      const bassMidi = bar.bass && bar.bass[s];
      if (bassMidi !== null && bassMidi !== undefined) {
        playPatch(theme.bassPatch || 'bassFm', midiFreq(bassMidi), t, stepSec * 1.7, theme.bassVol, false);
      }

      // 3. Chord / Stab Voicings
      const chordNotes = bar.chords && bar.chords[s];
      if (chordNotes && chordNotes.length) {
        const cPatch = theme.chordPatch || 'clav';
        const cDur = cPatch === 'organ' ? stepSec * 4.2 : stepSec * 1.25;
        const perNoteVol = (theme.chordVol || 0.06) / Math.sqrt(chordNotes.length);
        for (let i = 0; i < chordNotes.length; i++) {
          playPatch(cPatch, midiFreq(chordNotes[i]), t, cDur, perNoteVol, false);
        }
      }

      // 4. Optional Shimmer / Synthwave Arp
      const arpMidi = bar.arp && bar.arp[s];
      if (arpMidi !== null && arpMidi !== undefined) {
        playPatch(theme.arpPatch || 'chipSquare', midiFreq(arpMidi), t, stepSec * 0.75, theme.arpVol || 0.03, true);
      }

      // 5. Real Percussion Track
      const drumCh = bar.drums && bar.drums[s];
      if (drumCh && drumCh !== '.') {
        playDrum(drumCh, t, theme.drumVol || 0.9);
      }
    }

    function scheduleAhead() {
      if (!ctx || !musicBus || muted || simPaused || matchFinished || !musicWanted || ctx.state !== 'running') {
        return;
      }
      if (nextStepTime < ctx.currentTime - 0.25) {
        nextStepTime = ctx.currentTime + 0.03;
      }
      while (nextStepTime < ctx.currentTime + 0.14) {
        scheduleMusicStep(currentStep, nextStepTime);
        nextStepTime += stepSec;
        currentStep = (currentStep + 1) % totalSteps;
      }
    }

    function maybeStartMusic() {
      if (!musicEnabled || !musicWanted || muted || simPaused || matchFinished) return;
      if (musicTimer || !ctx || ctx.state !== 'running') return;
      cleanupStaleNodes();

      const out = ensureMasterComp() || ctx.destination;

      const filter = ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(theme.cutoff, ctx.currentTime);
      filter.Q.setValueAtTime(0.7, ctx.currentTime);

      const bus = ctx.createGain();
      bus.gain.setValueAtTime(0.0001, ctx.currentTime);
      bus.gain.exponentialRampToValueAtTime(0.42, ctx.currentTime + 0.26);

      bus.connect(filter);
      filter.connect(out);

      let fBus = null;
      let dNode = null;
      let dFb = null;
      let dFilt = null;
      if (theme.delayMix && theme.delayMix > 0) {
        fBus = ctx.createGain();
        fBus.gain.setValueAtTime(theme.delayMix, ctx.currentTime);
        dNode = ctx.createDelay(1.0);
        dNode.delayTime.setValueAtTime(Math.min(0.45, stepSec * 3), ctx.currentTime);
        dFilt = ctx.createBiquadFilter();
        dFilt.type = 'lowpass';
        dFilt.frequency.setValueAtTime(1900, ctx.currentTime);
        dFb = ctx.createGain();
        dFb.gain.setValueAtTime(0.24, ctx.currentTime);

        fBus.connect(dNode);
        dNode.connect(dFilt);
        dFilt.connect(dFb);
        dFb.connect(dNode);
        dFilt.connect(filter);
      }

      musicBus = bus;
      fxBus = fBus;
      musicFilter = filter;
      delayNode = dNode;
      delayFeedback = dFb;
      delayFilter = dFilt;
      nextStepTime = ctx.currentTime + 0.04;
      scheduleAhead();
      musicTimer = setInterval(scheduleAhead, 35);
    }

    function wake() {
      if (musicEnabled && !matchFinished) {
        musicWanted = true;
      }
      if (!ctx) {
        try {
          const AC = global.AudioContext || global.webkitAudioContext;
          if (AC) ctx = new AC();
        } catch (_) {}
      }
      if (ctx && ctx.state === 'suspended') {
        try {
          const p = ctx.resume();
          if (p && p.then) {
            p.then(() => maybeStartMusic()).catch(() => {});
          }
        } catch (_) {}
      } else {
        maybeStartMusic();
      }
      return ctx;
    }

    function setMuted(m) {
      muted = Boolean(m);
      syncBtn();
      if (muted) {
        stopMusicLoop();
      } else if (musicWanted && !simPaused && !matchFinished) {
        wake();
      }
    }

    function isMuted() {
      return muted;
    }

    function stopMusic() {
      musicWanted = false;
      stopMusicLoop();
    }

    function tone(f0, f1, dur, type, vol, delay) {
      if (!ctx || muted) return;
      const t = ctx.currentTime + (delay || 0);
      const o = ctx.createOscillator();
      const g = ctx.createGain();
      o.type = type;
      o.frequency.setValueAtTime(f0, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(f1, 20), t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      o.connect(g);
      g.connect(ensureMasterComp() || ctx.destination);
      o.start(t);
      o.stop(t + dur + 0.02);
    }

    function noise(dur, f0, f1, vol) {
      if (!ctx || muted) return;
      const buf = ensureNoiseBuf();
      if (!buf) return;
      const t = ctx.currentTime;
      const s = ctx.createBufferSource();
      const fl = ctx.createBiquadFilter();
      const g = ctx.createGain();
      s.buffer = buf;
      fl.type = 'bandpass';
      fl.frequency.setValueAtTime(f0, t);
      fl.frequency.exponentialRampToValueAtTime(f1, t + dur);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + dur);
      s.connect(fl);
      fl.connect(g);
      g.connect(ensureMasterComp() || ctx.destination);
      s.start(t);
      s.stop(t + dur + 0.02);
    }

    function vib(ms) {
      try {
        if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
          navigator.vibrate(ms);
        }
      } catch (_) {}
    }

    const onGestureUnlock = () => {
      if (musicEnabled && musicWanted && !muted && !simPaused && !matchFinished && !musicTimer) {
        wake();
      }
    };
    if (musicEnabled && typeof global.addEventListener === 'function') {
      global.addEventListener('pointerdown', onGestureUnlock, { passive: true });
      global.addEventListener('keydown', onGestureUnlock, { passive: true });
    }

    function close() {
      if (musicEnabled && typeof global.removeEventListener === 'function') {
        global.removeEventListener('pointerdown', onGestureUnlock);
        global.removeEventListener('keydown', onGestureUnlock);
      }
      stopMusicLoop();
      cleanupStaleNodes();
      if (masterComp && ctx && masterComp !== ctx.destination) {
        try { masterComp.disconnect(); } catch (_) {}
      }
      masterComp = null;
      if (ctx) {
        try {
          if (ctx.state !== 'closed' && typeof ctx.close === 'function') {
            const p = ctx.close();
            if (p && p.catch) p.catch(() => {});
          }
        } catch (_) {}
        ctx = null;
      }
      noiseBuf = null;
    }

    if (muEl) {
      muEl.onclick = () => {
        wake();
        setMuted(!muted);
        muEl.blur();
      };
    }

    if (musicEnabled && global.PartyBridge) {
      if (typeof global.PartyBridge.onInit === 'function') {
        global.PartyBridge.onInit((cfg) => {
          if (cfg && cfg.muted !== undefined) {
            muted = Boolean(cfg.muted);
            syncBtn();
          }
          if (!matchFinished) {
            musicWanted = true;
            if (!muted && !simPaused) wake();
          }
        });
      }
      if (typeof global.PartyBridge.onPause === 'function') {
        global.PartyBridge.onPause(() => {
          simPaused = true;
          stopMusicLoop();
        });
      }
      if (typeof global.PartyBridge.onResume === 'function') {
        global.PartyBridge.onResume(() => {
          simPaused = false;
          if (musicWanted && !muted && !matchFinished) {
            maybeStartMusic();
          }
        });
      }
      if (typeof global.PartyBridge.onFinish === 'function') {
        global.PartyBridge.onFinish(() => {
          matchFinished = true;
          stopMusic();
        });
      }
    }

    registerDispose(close);

    return { wake, tone, noise, setMuted, isMuted, stopMusic, vib, close };
  }

  function bindFullscreen(fsEl) {
    const de = document.documentElement;
    if (!fsEl || !de.requestFullscreen || !document.fullscreenEnabled) return;
    fsEl.hidden = false;
    fsEl.addEventListener('click', async () => {
      try {
        if (document.fullscreenElement) {
          await document.exitFullscreen();
        } else {
          await de.requestFullscreen();
          if (screen.orientation && screen.orientation.lock) {
            screen.orientation.lock('landscape').catch(() => {});
          }
        }
      } catch (_) {}
    });
  }

  /* ---------- Lifecycle & Resource Disposal ---------- */
  const disposeFns = [];
  let hasDisposed = false;

  function runDispose() {
    if (hasDisposed) return;
    hasDisposed = true;
    while (disposeFns.length) {
      const fn = disposeFns.pop();
      try {
        fn();
      } catch (_) {}
    }
  }

  function registerDispose(fn) {
    if (typeof fn !== 'function') return;
    if (hasDisposed) {
      try {
        fn();
      } catch (_) {}
      return;
    }
    disposeFns.push(fn);
  }

  if (global.PartyBridge && typeof global.PartyBridge.onDispose === 'function') {
    global.PartyBridge.onDispose(runDispose);
  }
  if (typeof global.addEventListener === 'function') {
    global.addEventListener('pagehide', runDispose, { once: true });
    global.addEventListener('beforeunload', runDispose, { once: true });
  }

  const MAT_TEX_KEYS = [
    'map', 'alphaMap', 'aoMap', 'bumpMap', 'displacementMap',
    'emissiveMap', 'envMap', 'lightMap', 'metalnessMap',
    'normalMap', 'roughnessMap', 'specularMap', 'gradientMap',
  ];

  function disposeThree(scene, renderer) {
    const seen = new Set();
    const disposeMat = (m) => {
      if (!m || seen.has(m)) return;
      seen.add(m);
      for (let i = 0; i < MAT_TEX_KEYS.length; i++) {
        const tex = m[MAT_TEX_KEYS[i]];
        if (tex && typeof tex.dispose === 'function' && !seen.has(tex)) {
          seen.add(tex);
          tex.dispose();
        }
      }
      if (typeof m.dispose === 'function') m.dispose();
    };
    if (scene) {
      try {
        if (scene.background && scene.background.isTexture && !seen.has(scene.background)) {
          seen.add(scene.background);
          scene.background.dispose();
        }
        if (scene.environment && scene.environment.isTexture && !seen.has(scene.environment)) {
          seen.add(scene.environment);
          scene.environment.dispose();
        }
        scene.traverse((obj) => {
          if (obj.geometry && !seen.has(obj.geometry)) {
            seen.add(obj.geometry);
            obj.geometry.dispose();
          }
          if (obj.material) {
            if (Array.isArray(obj.material)) {
              for (let i = 0; i < obj.material.length; i++) disposeMat(obj.material[i]);
            } else {
              disposeMat(obj.material);
            }
          }
          if (!obj.isScene && typeof obj.dispose === 'function' && !seen.has(obj)) {
            seen.add(obj);
            obj.dispose();
          }
        });
        if (typeof scene.clear === 'function') scene.clear();
      } catch (_) {}
    }
    if (renderer) {
      try {
        if (renderer.renderLists && typeof renderer.renderLists.dispose === 'function') {
          renderer.renderLists.dispose();
        }
        let gl = null;
        try {
          gl = renderer.getContext();
        } catch (_) {}
        if (typeof renderer.dispose === 'function') renderer.dispose();
        if (gl) {
          const ext = gl.getExtension('WEBGL_lose_context');
          if (ext && typeof ext.loseContext === 'function') ext.loseContext();
        }
        if (renderer.domElement && renderer.domElement.parentNode) {
          renderer.domElement.parentNode.removeChild(renderer.domElement);
        }
      } catch (_) {}
    }
  }

  function createRenderer(THREE, opts) {
    const o = opts || {};
    const sw = o.isSoftwareGl !== undefined ? Boolean(o.isSoftwareGl) : detectSoftwareGl(true);
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer(
        Object.assign({ antialias: !sw, powerPreference: 'high-performance' }, o.rendererOpts)
      );
    } catch (_) {
      renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    renderer.setPixelRatio(sw ? 1 : Math.min(global.devicePixelRatio || 1, 2));
    if (o.stage && renderer.domElement) o.stage.appendChild(renderer.domElement);

    let intentionallyDisposing = false;
    const cv = renderer.domElement;
    if (cv) {
      cv.addEventListener('webglcontextlost', (e) => {
        e.preventDefault();
        if (intentionallyDisposing) return;
        if (o.contextLostEl) o.contextLostEl.hidden = false;
        if (typeof o.onContextLost === 'function') o.onContextLost(e);
      });
      cv.addEventListener('webglcontextrestored', (e) => {
        if (intentionallyDisposing) return;
        if (o.contextLostEl) o.contextLostEl.hidden = true;
        if (typeof o.onContextRestored === 'function') o.onContextRestored(e);
      });
    }

    registerDispose(() => {
      intentionallyDisposing = true;
      if (typeof o.onDispose === 'function') {
        try {
          o.onDispose();
        } catch (_) {}
      }
      let sc = null;
      if (typeof o.getScene === 'function') {
        try {
          sc = o.getScene();
        } catch (_) {}
      }
      disposeThree(sc, renderer);
    });

    return renderer;
  }

  function createLoop(renderer, isSoftwareGl, tickFn) {
    let stopped = false;
    let paused = false;
    let frameId = 0;
    let timerId = 0;

    function cancel() {
      if (frameId) {
        cancelAnimationFrame(frameId);
        frameId = 0;
      }
      if (timerId) {
        clearTimeout(timerId);
        timerId = 0;
      }
    }

    function scheduleNext() {
      if (stopped || paused) return;
      if (!isSoftwareGl) {
        frameId = requestAnimationFrame(step);
        return;
      }
      let gl = null;
      try {
        gl = renderer && renderer.getContext ? renderer.getContext() : null;
      } catch (_) {}
      if (!gl || typeof gl.fenceSync !== 'function') {
        timerId = setTimeout(() => step(performance.now()), 80);
        return;
      }
      const sync = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      gl.flush();
      const poll = () => {
        if (stopped || paused) {
          if (sync) try { gl.deleteSync(sync); } catch (_) {}
          return;
        }
        const state = sync && gl.getSyncParameter(sync, gl.SYNC_STATUS);
        if (state === gl.UNSIGNALED) {
          timerId = setTimeout(poll, 5);
        } else {
          if (sync) try { gl.deleteSync(sync); } catch (_) {}
          timerId = setTimeout(() => step(performance.now()), 80);
        }
      };
      timerId = setTimeout(poll, 5);
    }

    function step(ms) {
      frameId = 0;
      timerId = 0;
      if (stopped || paused) return;
      tickFn(ms);
      if (!stopped && !paused) scheduleNext();
    }

    function start() {
      if (stopped) return;
      paused = false;
      cancel();
      frameId = requestAnimationFrame(step);
    }

    function pause() {
      paused = true;
      cancel();
    }

    function resume() {
      if (stopped || !paused) return;
      paused = false;
      scheduleNext();
    }

    function stop() {
      stopped = true;
      paused = true;
      cancel();
    }

    registerDispose(stop);
    return { start, pause, resume, stop };
  }

  /* ---------- Shared Voxel Geometry Primitives ---------- */
  const VOXEL_FACES = [
    { d: [1, 0, 0], n: [1, 0, 0], v: [[1, 0, 1], [1, 0, 0], [1, 1, 0], [1, 1, 1]] },
    { d: [-1, 0, 0], n: [-1, 0, 0], v: [[0, 0, 0], [0, 0, 1], [0, 1, 1], [0, 1, 0]] },
    { d: [0, 1, 0], n: [0, 1, 0], v: [[0, 1, 1], [1, 1, 1], [1, 1, 0], [0, 1, 0]] },
    { d: [0, -1, 0], n: [0, -1, 0], v: [[0, 0, 0], [1, 0, 0], [1, 0, 1], [0, 0, 1]] },
    { d: [0, 0, 1], n: [0, 0, 1], v: [[0, 0, 1], [1, 0, 1], [1, 1, 1], [0, 1, 1]] },
    { d: [0, 0, -1], n: [0, 0, -1], v: [[1, 0, 0], [0, 0, 0], [0, 1, 0], [1, 1, 0]] },
  ];

  function buildGeo(THREE, P, N, C, I, SI, SW) {
    const G = new THREE.BufferGeometry();
    G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
    G.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
    G.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    if (SI) {
      G.setAttribute('skinIndex', new THREE.Uint16BufferAttribute(SI, 4));
      G.setAttribute('skinWeight', new THREE.Float32BufferAttribute(SW, 4));
    }
    G.setIndex(I);
    G.computeBoundingSphere();
    return G;
  }

  /* ---------- Shared Composable Rig Animation Engine ---------- */
  const ANIM_KEYS = [
    'sy', 'sz', 'lean', 'bodyY', 'bodyYaw', 'bodyRoll',
    'headPitch', 'headYaw', 'headRoll',
    'legSpread', 'legL_x', 'legR_x', 'legL_z', 'legR_z',
    'armL_x', 'armR_x', 'armL_y', 'armR_y', 'armL_z', 'armR_z',
  ];

  function createRigAnim(seed) {
    return {
      sy: 1, sz: 1, lean: 0.08, bodyY: 0, bodyYaw: 0, bodyRoll: 0,
      headPitch: 0, headYaw: 0, headRoll: 0,
      legSpread: 0, legL_x: 0, legR_x: 0, legL_z: 0, legR_z: 0,
      armL_x: 0, armR_x: 0, armL_y: 0, armR_y: 0, armL_z: 1.2, armR_z: 1.2,
      walkPhase: 0,
      ph: seed !== undefined ? seed : Math.random() * 6.283,
      lookIn: 1.2 + Math.random() * 2.2,
      lookTarget: 0,
    };
  }

  function defaultPoseTarget() {
    return {
      sy: 1, sz: 1, lean: 0.08, bodyY: 0, bodyYaw: 0, bodyRoll: 0,
      headPitch: 0, headYaw: 0, headRoll: 0,
      legSpread: 0, legL_x: 0, legR_x: 0, legL_z: 0, legR_z: 0,
      armL_x: 0, armR_x: 0, armL_y: 0, armR_y: 0, armL_z: 1.2, armR_z: 1.2,
    };
  }

  function poseIdle(anim, out, t, dt, opts) {
    const o = opts || {};
    const breathAmp = o.breathAmp !== undefined ? o.breathAmp : 0.24;
    const swayAmp = o.swayAmp !== undefined ? o.swayAmp : 0.045;
    const armOut = o.armOut !== undefined ? o.armOut : 1.15;
    const lookAmp = o.lookAmp !== undefined ? o.lookAmp : 0.36;
    anim.lookIn -= dt;
    if (anim.lookIn <= 0) {
      anim.lookIn = 1.4 + Math.random() * 2.2;
      anim.lookTarget = (Math.random() < 0.35 ? 0 : (Math.random() * 2 - 1) * lookAmp);
    }
    const ph = anim.ph;
    out.bodyY = (o.baseY || 0.22) + Math.sin(t * 3.4 + ph) * breathAmp;
    out.bodyRoll = Math.sin(t * 1.8 + ph) * swayAmp;
    out.bodyYaw = Math.sin(t * 1.3 + ph) * swayAmp * 0.8;
    out.armL_z = armOut + Math.sin(t * 2.6 + ph) * 0.08;
    out.armR_z = out.armL_z;
    out.headYaw = anim.lookTarget;
    out.headPitch = Math.sin(t * 2.2 + ph) * 0.04;
    return out;
  }

  function poseRun(anim, out, t, dt, opts) {
    const o = opts || {};
    const spd = o.spd || 0;
    const maxSpd = o.maxSpd || 54;
    const spN = Math.max(0, Math.min(1.25, spd / maxSpd));
    anim.walkPhase += dt * ((o.strideBase || 5.5) + spd * (o.strideScale || 0.22));
    const sn = Math.sin(anim.walkPhase);
    const ab = Math.abs(sn);
    const legAmp = (o.legAmp !== undefined ? o.legAmp : 1.08) * (0.35 + 0.65 * Math.min(1, spN * 1.2));
    const armAmp = (o.armAmp !== undefined ? o.armAmp : 0.95) * (0.35 + 0.65 * Math.min(1, spN * 1.2));
    const armBase = o.armBase !== undefined ? o.armBase : (-0.12 - 0.16 * spN);
    const twistAmp = o.twistAmp !== undefined ? o.twistAmp : 0.14;
    out.sy = 0.96 - 0.03 * spN;
    out.sz = 1.03 + 0.05 * spN;
    out.lean = (o.leanBase !== undefined ? o.leanBase : 0.09) + (o.leanGain !== undefined ? o.leanGain : 0.14) * spN;
    out.legL_x = sn * legAmp;
    out.legR_x = -sn * legAmp;
    out.armL_x = armBase - sn * armAmp;
    out.armR_x = armBase + sn * armAmp;
    out.armL_z = o.armOut !== undefined ? o.armOut : 0.46;
    out.armR_z = out.armL_z;
    out.bodyYaw = -sn * twistAmp;
    out.bodyRoll = sn * 0.055;
    out.bodyY = ab * (o.bounceAmp !== undefined ? o.bounceAmp : 1.25);
    out.headYaw = sn * twistAmp * 0.4;
    out.headPitch = o.headPitch !== undefined ? o.headPitch : (-out.lean * 0.85 + ab * 0.025);
    out.headRoll = -sn * 0.045;
    return out;
  }

  function poseStun(anim, out, t) {
    const ph = anim.ph;
    out.sy = 0.9 + Math.sin(t * 14 + ph) * 0.08;
    out.sz = 1.08 - Math.sin(t * 14 + ph) * 0.06;
    out.lean = Math.sin(t * 7 + ph) * 0.28;
    out.bodyRoll = Math.sin(t * 8 + ph) * 0.18;
    out.bodyYaw = Math.cos(t * 6 + ph) * 0.22;
    out.armL_z = 1.5 + Math.sin(t * 11 + ph) * 0.65;
    out.armR_z = 1.5 - Math.sin(t * 11 + ph) * 0.65;
    out.armL_x = Math.sin(t * 8 + ph) * 0.95;
    out.armR_x = -Math.sin(t * 8 + ph) * 0.95;
    out.legL_x = Math.sin(t * 9 + ph) * 0.6;
    out.legR_x = -Math.sin(t * 9 + ph) * 0.6;
    out.headRoll = Math.sin(t * 9.5 + ph) * 0.32;
    out.headYaw = Math.cos(t * 7.5 + ph) * 0.34;
    out.headPitch = Math.sin(t * 5.5 + ph) * 0.16;
    return out;
  }

  function poseWin(anim, out, t) {
    const ph = anim.ph;
    out.armL_z = 2.55 + Math.sin(t * 9 + ph) * 0.32;
    out.armR_z = 2.55 - Math.sin(t * 9 + ph) * 0.32;
    out.armL_x = -0.35 + Math.sin(t * 7) * 0.28;
    out.armR_x = -0.35 - Math.sin(t * 7) * 0.28;
    out.bodyY = 0.9 + Math.abs(Math.sin(t * 5.5)) * 0.55;
    out.bodyYaw = Math.sin(t * 4.5) * 0.22;
    out.legL_x = Math.sin(t * 8) * 0.45;
    out.legR_x = -Math.sin(t * 8) * 0.45;
    out.headRoll = Math.sin(t * 6) * 0.14;
    out.headPitch = -0.08 + Math.sin(t * 11) * 0.08;
    return out;
  }

  function stepRigAnim(anim, g, target, dt, rate) {
    const k = 1 - Math.exp(-(rate || 18) * dt);
    for (let i = 0; i < ANIM_KEYS.length; i++) {
      const key = ANIM_KEYS[i];
      anim[key] += (target[key] - anim[key]) * k;
    }
    if (g.body.rotation.order !== 'YXZ') g.body.rotation.order = 'YXZ';
    if (g.head.rotation.order !== 'YXZ') g.head.rotation.order = 'YXZ';

    const spread = anim.legSpread;
    g.legL.rotation.x = anim.legL_x;
    g.legR.rotation.x = anim.legR_x;
    g.legL.rotation.z = -spread + anim.legL_z;
    g.legR.rotation.z = spread + anim.legR_z;
    if (g.legL.userData && g.legL.userData.base) {
      g.legL.position.x = g.legL.userData.base.x - spread * 1.4;
      g.legR.position.x = g.legR.userData.base.x + spread * 1.4;
    }

    g.armL.rotation.x = anim.armL_x;
    g.armR.rotation.x = anim.armR_x;
    g.armL.rotation.y = anim.armL_y;
    g.armR.rotation.y = anim.armR_y;
    g.armL.rotation.z = -anim.armL_z;
    g.armR.rotation.z = anim.armR_z;

    g.body.rotation.x = anim.lean;
    g.body.rotation.y = anim.bodyYaw;
    g.body.rotation.z = anim.bodyRoll;
    if (g.body.userData && g.body.userData.base) {
      g.body.position.y = g.body.userData.base.y + anim.bodyY;
    }

    g.head.rotation.x = anim.headPitch;
    g.head.rotation.y = anim.headYaw;
    g.head.rotation.z = anim.headRoll;
  }

  global.VoxelShared = {
    DARK,
    WHITE,
    SHINE,
    TONGUE,
    BLUSH,
    ZCOL,
    COM_Y,
    PIVOT,
    PARENT,
    PART_NAMES,
    ZPX,
    ANIMALS,
    EXPRS,
    EXPR_LABELS,
    BLINKS,
    VOXEL_FACES,
    buildRig,
    eyeOpen,
    mirror,
    eyesFor,
    mouthFor,
    fxFor,
    hash3,
    detectSoftwareGl,
    createAudio,
    bindFullscreen,
    registerDispose,
    runDispose,
    disposeThree,
    createRenderer,
    createLoop,
    buildGeo,
    createRigAnim,
    defaultPoseTarget,
    poseIdle,
    poseRun,
    poseStun,
    poseWin,
    stepRigAnim,
  };
})(window);
