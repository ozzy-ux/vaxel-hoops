// Entry point for Voxel Hoops 2v2.

import { AudioSynth } from './AudioSynth.js';
import { HUD } from './HUD.js';
import { GameEngine } from './GameEngine.js';

function boot() {
  const stage = document.getElementById('stage');
  if (!window.THREE || !window.VoxelShared || !stage) {
    const err = document.getElementById('menu-overlay');
    if (err) {
      err.innerHTML = '<div class="panel-card"><h1>Voxel Hoops</h1><p>Failed to load the 3D engine. Please reload.</p><button class="btn-play" onclick="location.reload()">RELOAD</button></div>';
      err.hidden = false;
    }
    return;
  }

  const audio = new AudioSynth();
  let engine = null;

  const hud = new HUD({
    onPlay: () => engine && engine.startMatch(),
    onResume: () => engine && engine.resumeMatch(),
    onRestart: () => engine && engine.startMatch(),
    onMenu: () => engine && engine.returnToMenu(),
    onPauseToggle: () => {
      if (!engine) return;
      if (engine.state === 'PLAYING') engine.pauseMatch();
      else if (engine.state === 'PAUSED') engine.resumeMatch();
    },
    onMuteToggle: () => {
      const m = audio.toggleMute();
      hud.setMuteIcon(m);
    },
    onLineupChange: (lead, partner, presetIdx) => {
      if (engine) engine.setLineup(lead, partner, presetIdx);
    },
    onDurationChange: (sec) => {
      if (engine) engine.setMatchDuration(sec);
    },
  });

  audio.onMuteChange((m) => hud.setMuteIcon(m));
  engine = new GameEngine(stage, hud, audio);

  window.addEventListener('pagehide', () => engine && engine.dispose(), { once: true });
}

if (document.readyState === 'loading') {
  document.addEventListener('DOMContentLoaded', boot, { once: true });
} else {
  boot();
}
