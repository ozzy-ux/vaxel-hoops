(function () {
  'use strict';

  // Freeze the mini-game during an ad or while the tab is hidden.
  // Timers and animation frames created after this wrapper are the only ones
  // the games use, because this file loads before each game script.
  var pauseCount = 0;
  var audioContexts = [];
  var stalledFrames = [];
  var timers = new Map();
  var timerSeq = 1;
  var hubMuted = false;
  var disposed = false;

  (function wrapAudioContexts() {
    var Native = window.AudioContext || window.webkitAudioContext;
    if (!Native) return;
    function WrappedAudioContext() {
      var ctx = new Native();
      audioContexts.push(ctx);
      if (hubMuted || document.hidden) {
        try {
          ctx.suspend();
        } catch (e) {
          // Ignore contexts that cannot suspend yet.
        }
      }
      return ctx;
    }
    WrappedAudioContext.prototype = Native.prototype;
    window.AudioContext = WrappedAudioContext;
    window.webkitAudioContext = WrappedAudioContext;
  })();

  function suspendAudio() {
    for (var i = 0; i < audioContexts.length; i++) {
      try {
        if (audioContexts[i].state === 'running') audioContexts[i].suspend();
      } catch (e) {
        // Ignore a context that is already closing.
      }
    }
  }

  function resumeAudio() {
    if (hubMuted || document.hidden || pauseCount > 0) return;
    for (var i = 0; i < audioContexts.length; i++) {
      try {
        if (audioContexts[i].state === 'suspended') audioContexts[i].resume();
      } catch (e) {
        // A gesture may still be required on iOS. pointerdown covers that.
      }
    }
  }

  function syncAudio() {
    if (hubMuted || document.hidden) suspendAudio();
    else resumeAudio();
  }

  var nativeRaf = window.requestAnimationFrame.bind(window);
  window.requestAnimationFrame = function (cb) {
    if (disposed) return 0;
    return nativeRaf(function (ts) {
      if (disposed) return;
      if (pauseCount > 0) {
        stalledFrames.push(cb);
        return;
      }
      cb(ts);
    });
  };

  function flushFrames() {
    var queued = stalledFrames.splice(0, stalledFrames.length);
    for (var i = 0; i < queued.length; i++) {
      window.requestAnimationFrame(queued[i]);
    }
  }

  var nativeSetTimeout = window.setTimeout.bind(window);
  var nativeClearTimeout = window.clearTimeout.bind(window);
  var nativeSetInterval = window.setInterval.bind(window);
  var nativeClearInterval = window.clearInterval.bind(window);

  function armTimer(record) {
    record.armedAt = performance.now();
    if (record.kind === 'interval') {
      record.nativeId = nativeSetInterval(function () {
        record.cb.apply(null, record.args);
      }, record.delay);
      return;
    }
    record.nativeId = nativeSetTimeout(function () {
      timers.delete(record.id);
      record.cb.apply(null, record.args);
    }, Math.max(0, record.remaining));
  }

  function trackTimer(kind, cb, delay, args) {
    var id = ++timerSeq;
    var record = {
      id: id,
      cb: cb,
      args: args,
      delay: delay,
      remaining: delay,
      kind: kind,
      nativeId: null,
      armedAt: 0,
    };
    timers.set(id, record);
    if (pauseCount === 0) armTimer(record);
    return id;
  }

  window.setTimeout = function (cb, delay) {
    if (typeof cb !== 'function') return nativeSetTimeout.apply(window, arguments);
    var ms = Number(delay) || 0;
    return trackTimer('timeout', cb, ms, Array.prototype.slice.call(arguments, 2));
  };
  window.clearTimeout = function (id) {
    var record = timers.get(id);
    if (!record) {
      nativeClearTimeout(id);
      return;
    }
    timers.delete(id);
    if (record.nativeId != null) nativeClearTimeout(record.nativeId);
  };
  window.setInterval = function (cb, delay) {
    if (typeof cb !== 'function') return nativeSetInterval.apply(window, arguments);
    var ms = Number(delay) || 0;
    return trackTimer('interval', cb, ms, Array.prototype.slice.call(arguments, 2));
  };
  window.clearInterval = function (id) {
    var record = timers.get(id);
    if (!record) {
      nativeClearInterval(id);
      return;
    }
    timers.delete(id);
    if (record.nativeId != null) nativeClearInterval(record.nativeId);
  };

  function freezeTimers() {
    var now = performance.now();
    timers.forEach(function (record) {
      if (record.nativeId == null) return;
      if (record.kind === 'timeout') {
        record.remaining = Math.max(0, record.delay - (now - record.armedAt));
        nativeClearTimeout(record.nativeId);
      } else {
        nativeClearInterval(record.nativeId);
      }
      record.nativeId = null;
    });
  }

  function thawTimers() {
    timers.forEach(function (record) {
      if (record.nativeId != null) return;
      if (record.kind === 'timeout') record.delay = record.remaining;
      armTimer(record);
    });
  }

  function setSimulationPaused(paused) {
    if (paused) {
      pauseCount += 1;
      if (pauseCount === 1) {
        freezeTimers();
        for (var i = 0; i < pauseCbs.length; i++) {
          try {
            pauseCbs[i]();
          } catch (err) {
            console.error('[PartyBridge] onPause callback error:', err);
          }
        }
      }
      return;
    }
    if (pauseCount === 0) return;
    pauseCount -= 1;
    if (pauseCount === 0) {
      thawTimers();
      flushFrames();
      resumeAudio();
      for (var j = 0; j < resumeCbs.length; j++) {
        try {
          resumeCbs[j]();
        } catch (err) {
          console.error('[PartyBridge] onResume callback error:', err);
        }
      }
    }
  }

  document.addEventListener('visibilitychange', function () {
    setSimulationPaused(document.hidden);
    syncAudio();
  });
  if (document.hidden) setSimulationPaused(true);

  window.addEventListener('pointerdown', function () {
    resumeAudio();
  });

  // Arrow keys, Space and the wheel would otherwise scroll the portal page
  // that hosts the hub. Matches have no scrollable areas, so block them all.
  var scrollKeys = {
    ArrowUp: 1, ArrowDown: 1, ArrowLeft: 1, ArrowRight: 1,
    Space: 1, PageUp: 1, PageDown: 1, Home: 1, End: 1,
  };
  window.addEventListener('keydown', function (e) {
    if (!scrollKeys[e.code]) return;
    var tag = e.target && e.target.tagName;
    if (e.code === 'Space' && (tag === 'BUTTON' || tag === 'INPUT' || tag === 'TEXTAREA')) return;
    e.preventDefault();
  }, { capture: true });
  window.addEventListener('wheel', function (e) {
    e.preventDefault();
  }, { passive: false });

  var params = new URLSearchParams(window.location.search || '');
  var inHub = false;
  try {
    inHub = window.parent !== window || params.get('hub') === '1';
  } catch (e) {
    inHub = true;
  }

  var initCfg = null;
  var initCbs = [];
  var muteCbs = [];
  var pauseCbs = [];
  var resumeCbs = [];
  var finishCbs = [];
  var declareWinnerCbs = [];
  var disposeCbs = [];
  var stickSyncCbs = [];
  var lastHumansOut = null;
  var finishedSent = false;

  function disposeAll() {
    if (disposed) return;
    disposed = true;
    stalledFrames.length = 0;
    timers.forEach(function (record) {
      if (record.nativeId != null) {
        if (record.kind === 'interval') nativeClearInterval(record.nativeId);
        else nativeClearTimeout(record.nativeId);
        record.nativeId = null;
      }
    });
    timers.clear();
    for (var i = 0; i < disposeCbs.length; i++) {
      try {
        disposeCbs[i]();
      } catch (err) {
        console.error('[PartyBridge] onDispose callback error:', err);
      }
    }
    disposeCbs.length = 0;
    for (var j = 0; j < audioContexts.length; j++) {
      try {
        var ctx = audioContexts[j];
        if (ctx && ctx.state !== 'closed' && typeof ctx.close === 'function') {
          ctx.close().catch(function () {});
        }
      } catch (err) {
        // Ignore closing errors
      }
    }
    audioContexts.length = 0;
  }

  window.addEventListener('pagehide', disposeAll);
  window.addEventListener('beforeunload', disposeAll);

  function postToHub(type, payload) {
    if (!inHub || !window.parent || window.parent === window) return;
    try {
      var msg = Object.assign({ source: 'voxel-party-game', type: type }, payload || {});
      window.parent.postMessage(msg, '*');
    } catch (e) {
      // Ignore cross-frame postMessage errors
    }
  }

  if (inHub) {
    window.addEventListener('keydown', function (e) {
      if (e.repeat) return;
      if (e.code === 'Escape' || e.code === 'KeyP') {
        e.preventDefault();
        postToHub('party:toggle-pause');
      }
    });
  }

  // Inject clean hub-mode styles so iframe games don't duplicate hub chrome
  if (inHub) {
    var injectHubStyles = function () {
      if (document.getElementById('voxel-party-hub-style')) return;
      var style = document.createElement('style');
      style.id = 'voxel-party-hub-style';
      style.textContent =
        '#mu, #fs, #rot { display: none !important; }\n' +
        'body { user-select: none; -webkit-user-select: none; }\n';
      (document.head || document.documentElement).appendChild(style);
    };
    injectHubStyles();

    window.addEventListener('DOMContentLoaded', function () {
      injectHubStyles();
      var hud = document.getElementById('hud');
      if (hud) {
        var cs = window.getComputedStyle(hud);
        var transform = cs.transform || '';
        // Leave top-left clearance for Hub Back button on left-anchored HUDs (keep goal-rush centered)
        if (transform.indexOf('matrix') === -1 && cs.left !== '50%') {
          hud.style.left = 'calc(env(safe-area-inset-left, 0px) + 64px)';
        }
      }
    });
  }

  window.addEventListener('message', function (event) {
    var data = event && event.data;
    if (!data || data.source !== 'voxel-party-hub') return;

    if (data.type === 'party:pause') {
      setSimulationPaused(true);
    } else if (data.type === 'party:resume') {
      setSimulationPaused(false);
    } else if (data.type === 'party:init') {
      initCfg = data.cfg || { humanCount: 1, muted: false };
      finishedSent = false;
      lastHumansOut = null;
      for (var i = 0; i < initCbs.length; i++) {
        try {
          initCbs[i](initCfg);
        } catch (err) {
          console.error('[PartyBridge] onInit callback error:', err);
        }
      }
      for (var s = 0; s < stickSyncCbs.length; s++) {
        try {
          stickSyncCbs[s]();
        } catch (err) {
          // Ignore sync errors
        }
      }
    } else if (data.type === 'party:mute') {
      var muted = Boolean(data.muted);
      hubMuted = muted;
      syncAudio();
      if (initCfg) initCfg.muted = muted;
      for (var j = 0; j < muteCbs.length; j++) {
        try {
          muteCbs[j](muted);
        } catch (err) {
          console.error('[PartyBridge] onMute callback error:', err);
        }
      }
    } else if (data.type === 'party:declare-winner') {
      for (var k = 0; k < declareWinnerCbs.length; k++) {
        try {
          declareWinnerCbs[k]();
        } catch (err) {
          console.error('[PartyBridge] onDeclareWinner callback error:', err);
        }
      }
    } else if (data.type === 'party:dispose') {
      disposeAll();
    } else if (data.type === 'party:key' && typeof data.code === 'string') {
      var keyMap = {
        Space: ' ',
        Enter: 'Enter',
        ShiftRight: 'Shift',
        ArrowUp: 'ArrowUp',
        ArrowDown: 'ArrowDown',
        ArrowLeft: 'ArrowLeft',
        ArrowRight: 'ArrowRight',
        KeyW: 'w',
        KeyA: 'a',
        KeyS: 's',
        KeyD: 'd',
      };
      var evtType = data.down ? 'keydown' : 'keyup';
      try {
        window.dispatchEvent(
          new KeyboardEvent(evtType, {
            code: data.code,
            key: keyMap[data.code] || data.code,
            repeat: Boolean(data.repeat),
            bubbles: true,
            cancelable: true,
          })
        );
      } catch (err) {
        // Ignore synthetic key dispatch failures
      }
    }
  });

  function sendReady() {
    postToHub('party:ready', {});
  }

  if (document.readyState === 'loading') {
    window.addEventListener('DOMContentLoaded', sendReady, { once: true });
  } else {
    setTimeout(sendReady, 0);
  }

  function shuffleIndices(n) {
    var arr = [];
    for (var i = 0; i < n; i++) arr.push(i);
    for (var j = arr.length - 1; j > 0; j--) {
      var r = Math.floor(Math.random() * (j + 1));
      var tmp = arr[j];
      arr[j] = arr[r];
      arr[r] = tmp;
    }
    return arr;
  }

  function pickAnimalIndices(ANIMALS, cfg, humanSlots) {
    var total = Array.isArray(ANIMALS) ? ANIMALS.length : 10;
    if (cfg && cfg.participantAnimals) {
      var pa = cfg.participantAnimals;
      var order =
        humanSlots === 2 && cfg.humanCount === 2
          ? ['p1', 'bot1', 'p2', 'bot2']
          : ['p1', 'p2', 'bot1', 'bot2'];
      return order.map(function (id, idx) {
        var val = typeof pa[id] === 'number' ? pa[id] : idx;
        return ((Math.floor(val) % total) + total) % total;
      });
    }
    if (cfg && Array.isArray(cfg.animalIndices) && cfg.animalIndices.length >= 4) {
      return cfg.animalIndices.slice(0, 4).map(function (idx) {
        return Math.abs(Number(idx) || 0) % total;
      });
    }

    var pool = shuffleIndices(total);
    var used = new Set();
    var result = [-1, -1, -1, -1];

    var normalizeIdx = function (val) {
      if (typeof val !== 'number' || !Number.isFinite(val)) return -1;
      return ((Math.floor(val) % total) + total) % total;
    };

    var p1Idx = cfg ? normalizeIdx(cfg.p1Animal) : -1;
    var p2Idx = cfg ? normalizeIdx(cfg.p2Animal) : -1;
    var isTwoPlayers = cfg && cfg.humanCount === 2;

    if (p1Idx >= 0) {
      result[0] = p1Idx;
      used.add(p1Idx);
    }

    if (isTwoPlayers && p2Idx >= 0 && !used.has(p2Idx)) {
      // goal-rush puts P2 at fighter index 2 when humanSlots === 2; all other games use index 1
      var p2Slot = humanSlots === 2 ? 2 : 1;
      result[p2Slot] = p2Idx;
      used.add(p2Idx);
    }

    var cursor = 0;
    for (var s = 0; s < 4; s++) {
      if (result[s] !== -1) continue;
      while (cursor < pool.length && used.has(pool[cursor])) {
        cursor++;
      }
      var pick = cursor < pool.length ? pool[cursor++] : s % total;
      result[s] = pick;
      used.add(pick);
    }

    return result;
  }

  function getPlayerHat(cfg, hubId) {
    if (cfg && cfg.hats && cfg.hats[hubId]) {
      return String(cfg.hats[hubId]);
    }
    return 'none';
  }

  function getHatCells(animalName, hatId) {
    if (!hatId || hatId === 'none') return null;
    var cells = new Map();
    var yBase = 11;
    if (hatId === 'crown') {
      var gold = 0xffd426;
      for (var x = -2; x <= 1; x++) {
        for (var z = -2; z <= 1; z++) {
          cells.set(x + ',' + yBase + ',' + z, gold);
        }
      }
      cells.set('-2,' + (yBase + 1) + ',-2', gold);
      cells.set('1,' + (yBase + 1) + ',-2', gold);
      cells.set('-2,' + (yBase + 1) + ',1', gold);
      cells.set('1,' + (yBase + 1) + ',1', gold);
      return cells;
    }
    return null;
  }

  function attachHat(THREE, headGroup, animalName, hatId, material) {
    if (!THREE || !headGroup || !hatId || hatId === 'none') return null;
    if (hatId === 'crown') {
      var geo = new THREE.BoxGeometry(3.2, 1.4, 3.2);
      var mat = material || new THREE.MeshLambertMaterial({ color: 0xffd426 });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.position.set(0, 4.4, 0);
      headGroup.add(mesh);
      return mesh;
    }
    return null;
  }

  function createDualControls(canvas, opts) {
    var options = opts || {};
    var radius = typeof options.radius === 'number' ? options.radius : 48;
    var canControl =
      typeof options.canControl === 'function'
        ? options.canControl
        : function () {
            return true;
          };
    var onWakeAudio = typeof options.onWakeAudio === 'function' ? options.onWakeAudio : null;
    var onActionKey = typeof options.onActionKey === 'function' ? options.onActionKey : null;
    var onRelease = typeof options.onRelease === 'function' ? options.onRelease : null;

    var keysDown = Object.create(null);
    var sticks = [
      { pointerId: null, startX: 0, startY: 0, dx: 0, dy: 0, active: false },
      { pointerId: null, startX: 0, startY: 0, dx: 0, dy: 0, active: false },
    ];

    var goEl = document.getElementById('go');
    var knobEl = document.getElementById('knob');
    var hasSticksDOM = Boolean(goEl && knobEl) && options.sticks !== false;
    var go2El = null;
    var knob2El = null;

    if (hasSticksDOM) {
      go2El = document.getElementById('go2');
      knob2El = document.getElementById('knob2');
      if (!go2El) {
        go2El = document.createElement('div');
        go2El.id = 'go2';
        go2El.hidden = true;
        knob2El = document.createElement('i');
        knob2El.id = 'knob2';
        go2El.appendChild(knob2El);
        if (goEl.parentNode) {
          goEl.parentNode.insertBefore(go2El, goEl.nextSibling);
        }
      } else if (!knob2El) {
        knob2El = document.createElement('i');
        knob2El.id = 'knob2';
        go2El.appendChild(knob2El);
      }
      goEl.setAttribute('aria-label', 'Player 1 Joystick');
      go2El.setAttribute('aria-label', 'Player 2 Joystick');
    }

    var lastVis0 = null;
    var lastVis1 = null;
    var lastHumans = null;
    var destroyed = false;
    var syncRafId = 0;

    function getHumanCount() {
      return initCfg && initCfg.humanCount === 2 ? 2 : 1;
    }

    function syncStickVisibility() {
      if (!hasSticksDOM) return;
      var humans = getHumanCount();
      var showAny = Boolean(pauseCount === 0 && !disposed && canControl());
      var vis0 = showAny;
      var vis1 = showAny && humans === 2;

      if (vis0 !== lastVis0) {
        lastVis0 = vis0;
        goEl.hidden = !vis0;
        if (!vis0 && sticks[0].active) {
          sticks[0].pointerId = null;
          sticks[0].active = false;
          sticks[0].dx = 0;
          sticks[0].dy = 0;
          updateStickVisual(0);
        }
      }
      if (go2El && vis1 !== lastVis1) {
        lastVis1 = vis1;
        go2El.hidden = !vis1;
        if (!vis1 && sticks[1].active) {
          sticks[1].pointerId = null;
          sticks[1].active = false;
          sticks[1].dx = 0;
          sticks[1].dy = 0;
          updateStickVisual(1);
        }
      }
      if (humans !== lastHumans) {
        lastHumans = humans;
        goEl.setAttribute('data-player', humans === 2 ? 'P1' : '');
        if (go2El) go2El.setAttribute('data-player', humans === 2 ? 'P2' : '');
      }
    }

    function updateStickVisual(idx) {
      if (!hasSticksDOM) return;
      var el = idx === 1 ? go2El : goEl;
      var kb = idx === 1 ? knob2El : knobEl;
      var s = sticks[idx];
      if (!el || !kb || !s) return;
      if (!s.active) {
        el.classList.remove('on');
        kb.style.transform = 'translate3d(0px, 0px, 0)';
        return;
      }
      el.hidden = false;
      el.classList.add('on');
      var maxMove = Math.max(20, radius * 0.54);
      var px = Math.max(-1, Math.min(1, s.dx)) * maxMove;
      var py = Math.max(-1, Math.min(1, s.dy)) * maxMove;
      kb.style.transform = 'translate3d(' + px.toFixed(1) + 'px,' + py.toFixed(1) + 'px,0)';
    }

    function clearInputs() {
      for (var code in keysDown) {
        keysDown[code] = false;
      }
      sticks[0].pointerId = null;
      sticks[0].active = false;
      sticks[0].dx = 0;
      sticks[0].dy = 0;
      sticks[1].pointerId = null;
      sticks[1].active = false;
      sticks[1].dx = 0;
      sticks[1].dy = 0;
      updateStickVisual(0);
      updateStickVisual(1);
      syncStickVisibility();
    }

    function onKeyDown(e) {
      if (onWakeAudio) onWakeAudio();
      keysDown[e.code] = true;

      if (!canControl() || e.repeat) return;

      var humans = getHumanCount();
      if (humans === 1) {
        if (e.code === 'Space' || e.code === 'Enter') {
          e.preventDefault();
          if (onActionKey) onActionKey(0);
        }
      } else {
        if (e.code === 'Space') {
          e.preventDefault();
          if (onActionKey) onActionKey(0);
        } else if (e.code === 'Enter' || e.code === 'ShiftRight') {
          e.preventDefault();
          if (onActionKey) onActionKey(1);
        }
      }
    }

    function onKeyUp(e) {
      keysDown[e.code] = false;
    }

    function computeOffset(s, clientX, clientY) {
      var rx = clientX - s.startX;
      var ry = clientY - s.startY;
      var dist = Math.hypot(rx, ry);
      if (dist > 0.001) {
        var clamped = Math.min(dist, radius) / radius;
        s.dx = (rx / dist) * clamped;
        s.dy = (ry / dist) * clamped;
      } else {
        s.dx = 0;
        s.dy = 0;
      }
    }

    function startStickPointer(e, forcedIdx, captureTarget) {
      if (onWakeAudio) onWakeAudio();
      try {
        window.focus();
      } catch (err) {
        // Ignore
      }
      syncStickVisibility();
      if (!canControl()) return;
      if (e.button !== undefined && e.button !== 0 && e.pointerType === 'mouse') return;

      var humans = getHumanCount();
      var idx =
        typeof forcedIdx === 'number'
          ? humans === 2
            ? forcedIdx
            : 0
          : humans === 2 && e.clientX >= window.innerWidth * 0.5
          ? 1
          : 0;
      if (sticks[idx].pointerId !== null) return;

      var s = sticks[idx];
      s.pointerId = e.pointerId;
      s.active = true;

      if (typeof forcedIdx === 'number' && captureTarget) {
        var rect = captureTarget.getBoundingClientRect();
        s.startX = rect.left + rect.width * 0.5;
        s.startY = rect.top + rect.height * 0.5;
        computeOffset(s, e.clientX, e.clientY);
      } else {
        s.startX = e.clientX;
        s.startY = e.clientY;
        s.dx = 0;
        s.dy = 0;
      }

      if (captureTarget && typeof captureTarget.setPointerCapture === 'function') {
        try {
          captureTarget.setPointerCapture(e.pointerId);
        } catch (err) {
          // Ignore pointer capture errors
        }
      }
      updateStickVisual(idx);
    }

    function onGo1PointerDown(e) {
      e.preventDefault();
      e.stopPropagation();
      startStickPointer(e, 0, goEl);
    }

    function onGo2PointerDown(e) {
      e.preventDefault();
      e.stopPropagation();
      startStickPointer(e, 1, go2El);
    }

    function onPointerMove(e) {
      for (var idx = 0; idx < 2; idx++) {
        var s = sticks[idx];
        if (!s.active || s.pointerId !== e.pointerId) continue;
        computeOffset(s, e.clientX, e.clientY);
        updateStickVisual(idx);
        break;
      }
    }

    function endPointer(e, triggerRelease) {
      for (var idx = 0; idx < 2; idx++) {
        var s = sticks[idx];
        if (!s.active || s.pointerId !== e.pointerId) continue;
        s.pointerId = null;
        s.active = false;
        s.dx = 0;
        s.dy = 0;
        updateStickVisual(idx);
        if (triggerRelease && canControl() && onRelease) {
          onRelease(idx);
        }
        break;
      }
    }

    function onPointerUp(e) {
      endPointer(e, true);
    }

    function onPointerCancel(e) {
      endPointer(e, false);
    }

    function onContextMenu(e) {
      e.preventDefault();
    }

    function onTouchHint() {
      syncStickVisibility();
    }

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    window.addEventListener('blur', clearInputs);
    window.addEventListener('touchstart', onTouchHint, { passive: true });
    if (hasSticksDOM && goEl) {
      goEl.addEventListener('pointerdown', onGo1PointerDown);
      goEl.addEventListener('lostpointercapture', onPointerCancel);
      goEl.addEventListener('contextmenu', onContextMenu);
    }
    if (hasSticksDOM && go2El) {
      go2El.addEventListener('pointerdown', onGo2PointerDown);
      go2El.addEventListener('lostpointercapture', onPointerCancel);
      go2El.addEventListener('contextmenu', onContextMenu);
    }
    window.addEventListener('pointermove', onPointerMove);
    window.addEventListener('pointerup', onPointerUp);
    window.addEventListener('pointercancel', onPointerCancel);

    pauseCbs.push(clearInputs);
    resumeCbs.push(syncStickVisibility);
    initCbs.push(syncStickVisibility);
    finishCbs.push(syncStickVisibility);
    stickSyncCbs.push(syncStickVisibility);
    syncStickVisibility();

    function scheduleVisibilitySync() {
      if (destroyed || disposed) return;
      syncStickVisibility();
      syncRafId = window.requestAnimationFrame(scheduleVisibilitySync);
    }
    if (hasSticksDOM) {
      syncRafId = window.requestAnimationFrame(scheduleVisibilitySync);
    }

    return {
      sync: syncStickVisibility,
      getStick: function (idx) {
        syncStickVisibility();
        if (!canControl()) return { m: 0, a: 0 };
        var humans = getHumanCount();
        var playerIdx = idx === 1 ? 1 : 0;
        if (playerIdx >= humans) return { m: 0, a: 0 };

        var dx = 0;
        var dy = 0;

        if (humans === 1) {
          if (keysDown.KeyA || keysDown.ArrowLeft) dx -= 1;
          if (keysDown.KeyD || keysDown.ArrowRight) dx += 1;
          if (keysDown.KeyW || keysDown.ArrowUp) dy -= 1;
          if (keysDown.KeyS || keysDown.ArrowDown) dy += 1;
        } else if (playerIdx === 0) {
          if (keysDown.KeyA) dx -= 1;
          if (keysDown.KeyD) dx += 1;
          if (keysDown.KeyW) dy -= 1;
          if (keysDown.KeyS) dy += 1;
        } else {
          if (keysDown.ArrowLeft) dx -= 1;
          if (keysDown.ArrowRight) dx += 1;
          if (keysDown.ArrowUp) dy -= 1;
          if (keysDown.ArrowDown) dy += 1;
        }

        if (dx !== 0 && dy !== 0) {
          var inv = 1 / Math.SQRT2;
          dx *= inv;
          dy *= inv;
        }

        var stick = sticks[playerIdx];
        if (stick && stick.active) {
          dx += stick.dx;
          dy += stick.dy;
        }

        var mag = Math.min(1, Math.hypot(dx, dy));
        if (mag < 0.05) return { m: 0, a: 0 };
        return { m: mag, a: Math.atan2(dx, dy) };
      },
      destroy: function () {
        destroyed = true;
        if (syncRafId && window.cancelAnimationFrame) {
          window.cancelAnimationFrame(syncRafId);
          syncRafId = 0;
        }
        window.removeEventListener('keydown', onKeyDown);
        window.removeEventListener('keyup', onKeyUp);
        window.removeEventListener('blur', clearInputs);
        window.removeEventListener('touchstart', onTouchHint);
        if (hasSticksDOM && goEl) {
          goEl.removeEventListener('pointerdown', onGo1PointerDown);
          goEl.removeEventListener('lostpointercapture', onPointerCancel);
          goEl.removeEventListener('contextmenu', onContextMenu);
        }
        if (hasSticksDOM && go2El) {
          go2El.removeEventListener('pointerdown', onGo2PointerDown);
          go2El.removeEventListener('lostpointercapture', onPointerCancel);
          go2El.removeEventListener('contextmenu', onContextMenu);
        }
        window.removeEventListener('pointermove', onPointerMove);
        window.removeEventListener('pointerup', onPointerUp);
        window.removeEventListener('pointercancel', onPointerCancel);
      },
    };
  }

  window.PartyBridge = {
    inHub: inHub,
    onInit: function (cb) {
      if (typeof cb !== 'function') return;
      initCbs.push(cb);
      if (initCfg) {
        try {
          cb(initCfg);
        } catch (err) {
          console.error('[PartyBridge] deferred onInit error:', err);
        }
      }
    },
    onMute: function (cb) {
      if (typeof cb === 'function') muteCbs.push(cb);
    },
    onPause: function (cb) {
      if (typeof cb === 'function') pauseCbs.push(cb);
    },
    onResume: function (cb) {
      if (typeof cb === 'function') resumeCbs.push(cb);
    },
    onFinish: function (cb) {
      if (typeof cb === 'function') finishCbs.push(cb);
    },
    onDeclareWinner: function (cb) {
      if (typeof cb === 'function') declareWinnerCbs.push(cb);
    },
    onDispose: function (cb) {
      if (typeof cb === 'function') {
        if (disposed) {
          try {
            cb();
          } catch (err) {
            console.error('[PartyBridge] deferred onDispose error:', err);
          }
          return;
        }
        disposeCbs.push(cb);
      }
    },
    isDisposed: function () {
      return disposed;
    },
    setHumansOut: function (isOut) {
      var flag = Boolean(isOut);
      if (lastHumansOut === flag) return;
      lastHumansOut = flag;
      postToHub('party:humans-out', { isOut: flag });
    },
    finish: function (ranks) {
      if (finishedSent) return;
      finishedSent = true;
      for (var i = 0; i < finishCbs.length; i++) {
        try {
          finishCbs[i]();
        } catch (err) {
          console.error('[PartyBridge] onFinish callback error:', err);
        }
      }
      var normalized = Array.isArray(ranks) ? ranks.slice() : ['p1', 'bot1', 'bot2', 'p2'];
      postToHub('party:finish', { ranks: normalized });
    },
    pickAnimalIndices: pickAnimalIndices,
    getPlayerHat: getPlayerHat,
    getHatCells: getHatCells,
    attachHat: attachHat,
    createDualControls: createDualControls,
  };
})();
