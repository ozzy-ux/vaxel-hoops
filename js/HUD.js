// Crisp Poki-ready HUD controller for Voxel Hoops 2v2.
// Handles scoreboard, diegetic curved shot-timing meter, dynamic touch buttons
// with radial steal cooldown sweep, and Menu / Pause / Game Over overlays.

import { TUNING, CHARACTER_ROSTER } from './tuning.js';

export class HUD {
  constructor(handlers) {
    this.handlers = handlers;
    this.isTouch =
      window.matchMedia('(pointer: coarse)').matches ||
      'ontouchstart' in window ||
      navigator.maxTouchPoints > 0;

    this.el = {
      scoreboard: document.getElementById('scoreboard'),
      scoreBlue: document.getElementById('score-blue'),
      scoreCoral: document.getElementById('score-coral'),
      fireBlue: document.getElementById('fire-blue'),
      fireCoral: document.getElementById('fire-coral'),
      clock: document.getElementById('clock'),
      otBadge: document.getElementById('ot-badge'),
      btnPause: document.getElementById('btn-pause'),
      btnMute: document.getElementById('btn-mute'),
      btnFullscreen: document.getElementById('btn-fullscreen'),
      btnSwap: document.getElementById('touch-swap'),
      menu: document.getElementById('menu-overlay'),
      pause: document.getElementById('pause-overlay'),
      gameover: document.getElementById('gameover-overlay'),
      calloutLayer: document.getElementById('callout-layer'),
      shotMeter: document.getElementById('shot-meter'),
      shotFill: document.getElementById('shot-fill'),
      shotSweet: document.getElementById('shot-sweet'),
      shotNeedle: document.getElementById('shot-needle'),
      shotTag: document.getElementById('shot-tag'),
      touchControls: document.getElementById('touch-controls'),
      desktopHints: document.getElementById('desktop-hints'),
      btnPrimary: document.getElementById('touch-primary'),
      btnPrimaryLbl: document.getElementById('touch-primary-lbl'),
      btnSecondary: document.getElementById('touch-secondary'),
      btnSecondaryLbl: document.getElementById('touch-secondary-lbl'),
      stealCdArc: document.getElementById('steal-cd-arc'),
      hintPrimary: document.getElementById('hint-primary'),
      hintSecondary: document.getElementById('hint-secondary'),
      rosterWrap: document.getElementById('roster-pick'),
      durButtons: document.querySelectorAll('.dur-btn'),
      goTitle: document.getElementById('go-title'),
      goSub: document.getElementById('go-sub'),
      goScoreBlue: document.getElementById('go-score-blue'),
      goScoreCoral: document.getElementById('go-score-coral'),
      stat3pt: document.getElementById('stat-3pt'),
      statDunk: document.getElementById('stat-dunk'),
      statSteal: document.getElementById('stat-steal'),
      statBlock: document.getElementById('stat-block'),
      bannerText: document.getElementById('center-banner'),
    };

    this.selectedDuration = TUNING.DEFAULT_MATCH_SECONDS;
    this.selectedLeadIdx = 0; // Fox by default

    this._buildRosterChips();
    this._bindButtons();
    this._applyInputModeVisibility();
  }

  _buildRosterChips() {
    if (!this.el.rosterWrap) return;
    this.el.rosterWrap.innerHTML = '';
    const pairs = [
      { lead: 0, partner: 1, label: 'Fox & Duck' },
      { lead: 1, partner: 0, label: 'Duck & Fox' },
      { lead: 2, partner: 3, label: 'Penguin & Turtle' },
      { lead: 3, partner: 2, label: 'Turtle & Penguin' },
    ];
    pairs.forEach((p, idx) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `roster-chip${idx === 0 ? ' active' : ''}`;
      const leadC = CHARACTER_ROSTER[p.lead];
      const partC = CHARACTER_ROSTER[p.partner];
      btn.innerHTML = `<span class="sw" style="background:${leadC.accent}"></span><span class="sw" style="background:${partC.accent}"></span>${p.label}`;
      btn.addEventListener('click', () => {
        this.el.rosterWrap.querySelectorAll('.roster-chip').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedLeadIdx = idx;
        if (this.handlers.onLineupChange) {
          this.handlers.onLineupChange(leadC.animalIndex, partC.animalIndex, idx);
        }
      });
      this.el.rosterWrap.appendChild(btn);
    });
  }

  _bindButtons() {
    const playBtn = document.getElementById('btn-play');
    if (playBtn) playBtn.addEventListener('click', () => this.handlers.onPlay());

    const resumeBtn = document.getElementById('btn-resume');
    if (resumeBtn) resumeBtn.addEventListener('click', () => this.handlers.onResume());

    const restartBtn = document.getElementById('btn-restart');
    if (restartBtn) restartBtn.addEventListener('click', () => this.handlers.onRestart());

    const menuBtn = document.getElementById('btn-menu');
    if (menuBtn) menuBtn.addEventListener('click', () => this.handlers.onMenu());

    const goPlayAgain = document.getElementById('btn-play-again');
    if (goPlayAgain) goPlayAgain.addEventListener('click', () => this.handlers.onRestart());

    const goMenu = document.getElementById('btn-go-menu');
    if (goMenu) goMenu.addEventListener('click', () => this.handlers.onMenu());

    if (this.el.btnPause) {
      this.el.btnPause.addEventListener('click', () => {
        this.el.btnPause.blur();
        this.handlers.onPauseToggle();
      });
    }
    if (this.el.btnMute) {
      this.el.btnMute.addEventListener('click', () => {
        this.el.btnMute.blur();
        this.handlers.onMuteToggle();
      });
    }
    this._bindFullscreen();
    this.el.durButtons.forEach((btn) => {
      btn.addEventListener('click', () => {
        this.el.durButtons.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        this.selectedDuration = Number(btn.dataset.sec) || TUNING.DEFAULT_MATCH_SECONDS;
        if (this.handlers.onDurationChange) this.handlers.onDurationChange(this.selectedDuration);
      });
    });
  }

  _bindFullscreen() {
    const btn = this.el.btnFullscreen;
    const de = document.documentElement;
    if (!btn || (!de.requestFullscreen && !de.webkitRequestFullscreen)) return;
    btn.hidden = false;

    const syncIcon = () => {
      const isFs = Boolean(document.fullscreenElement || document.webkitFullscreenElement);
      btn.innerHTML = isFs
        ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="4 14 10 14 10 20"/><polyline points="20 10 14 10 14 4"/><line x1="14" y1="10" x2="21" y2="3"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`
        : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 3 21 3 21 9"/><polyline points="9 21 3 21 3 15"/><line x1="21" y1="3" x2="14" y2="10"/><line x1="3" y1="21" x2="10" y2="14"/></svg>`;
      btn.setAttribute('aria-label', isFs ? 'Exit Fullscreen' : 'Fullscreen');
    };

    btn.addEventListener('click', async () => {
      btn.blur();
      try {
        if (document.fullscreenElement || document.webkitFullscreenElement) {
          if (document.exitFullscreen) await document.exitFullscreen();
          else if (document.webkitExitFullscreen) await document.webkitExitFullscreen();
        } else {
          if (de.requestFullscreen) await de.requestFullscreen();
          else if (de.webkitRequestFullscreen) await de.webkitRequestFullscreen();
          if (screen.orientation && typeof screen.orientation.lock === 'function') {
            screen.orientation.lock('landscape').catch(() => {});
          }
        }
      } catch (_) {}
      syncIcon();
    });

    document.addEventListener('fullscreenchange', syncIcon);
    document.addEventListener('webkitfullscreenchange', syncIcon);
  }

  _applyInputModeVisibility() {
    if (this.el.touchControls) {
      this.el.touchControls.classList.toggle('is-touch', this.isTouch);
    }
    if (this.el.desktopHints) {
      this.el.desktopHints.hidden = this.isTouch;
    }
  }

  setMuteIcon(muted) {
    if (!this.el.btnMute) return;
    this.el.btnMute.innerHTML = muted
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><line x1="23" y1="9" x2="17" y2="15"/><line x1="17" y1="9" x2="23" y2="15"/></svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><path d="M11 5L6 9H2v6h4l5 4V5z"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>`;
    this.el.btnMute.setAttribute('aria-label', muted ? 'Unmute' : 'Mute');
  }

  setState(state) {
    this.el.menu.hidden = state !== 'MENU';
    this.el.pause.hidden = state !== 'PAUSED';
    this.el.gameover.hidden = state !== 'GAME_OVER';
    this.el.scoreboard.hidden = state === 'MENU';
    this.el.btnPause.hidden = state === 'MENU' || state === 'GAME_OVER';
    if (this.el.touchControls) {
      this.el.touchControls.hidden = state !== 'PLAYING' || !this.isTouch;
    }
    if (this.el.desktopHints) {
      this.el.desktopHints.hidden = state !== 'PLAYING' || this.isTouch;
    }
    if (state !== 'PLAYING') {
      this.hideShotMeter();
    }
  }

  updateScoreboard(blueScore, coralScore, timeLeft, isOvertime, fireTeam) {
    if (this.el.scoreBlue) this.el.scoreBlue.textContent = String(blueScore);
    if (this.el.scoreCoral) this.el.scoreCoral.textContent = String(coralScore);

    const t = Math.max(0, Math.ceil(timeLeft));
    const mm = Math.floor(t / 60);
    const ss = String(t % 60).padStart(2, '0');
    if (this.el.clock) {
      this.el.clock.textContent = `${mm}:${ss}`;
      this.el.clock.classList.toggle('low', t <= 5 && t > 0);
    }
    if (this.el.otBadge) {
      this.el.otBadge.hidden = !isOvertime;
    }
    if (this.el.fireBlue) this.el.fireBlue.hidden = fireTeam !== 0;
    if (this.el.fireCoral) this.el.fireCoral.hidden = fireTeam !== 1;
  }

  showBanner(text, color = '#FFD426') {
    if (!this.el.bannerText) return;
    this.el.bannerText.textContent = text;
    this.el.bannerText.style.color = color;
    this.el.bannerText.classList.remove('show');
    void this.el.bannerText.offsetWidth;
    this.el.bannerText.classList.add('show');
  }

  updateActionLabels(mode) {
    // mode: { primary, secondary, stealCdFrac (0 ready .. 1 cooling) }
    if (this.el.btnPrimaryLbl) this.el.btnPrimaryLbl.textContent = mode.primary;
    if (this.el.btnSecondaryLbl) this.el.btnSecondaryLbl.textContent = mode.secondary;
    if (this.el.hintPrimary) this.el.hintPrimary.textContent = mode.primary;
    if (this.el.hintSecondary) this.el.hintSecondary.textContent = mode.secondary;

    if (this.el.btnPrimary) {
      this.el.btnPrimary.classList.toggle('is-dunk', mode.primary === 'DUNK!');
    }
    if (this.el.btnSecondary) {
      const cooling = mode.stealCdFrac > 0.01 && (mode.secondary === 'STEAL' || mode.secondary === 'DASH');
      this.el.btnSecondary.classList.toggle('is-cooling', cooling);
      this.el.btnSecondary.classList.toggle('is-oop', mode.secondary === 'OOP!');
    }
    if (this.el.stealCdArc) {
      const circum = 2 * Math.PI * 36;
      const frac = Math.max(0, Math.min(1, mode.stealCdFrac || 0));
      this.el.stealCdArc.style.strokeDasharray = `${circum}`;
      this.el.stealCdArc.style.strokeDashoffset = `${circum * (1 - frac)}`;
      this.el.stealCdArc.style.opacity = frac > 0.01 ? '1' : '0';
    }
  }

  updateShotMeter(screenX, screenY, value, sweetCenter, sweetHalf, isThree, contested) {
    if (!this.el.shotMeter) return;
    this.el.shotMeter.hidden = false;
    this.el.shotMeter.style.transform = `translate3d(${screenX.toFixed(1)}px, ${screenY.toFixed(1)}px, 0) translate(-50%, -50%)`;

    // Arc length total for our curved SVG track (radius 48, ~117.2 deg arc -> length ~98.2)
    const TOTAL = 98.2;
    const sweetStart = Math.max(0, sweetCenter - sweetHalf);
    const sweetLen = Math.min(1, sweetCenter + sweetHalf) - sweetStart;

    if (this.el.shotSweet) {
      this.el.shotSweet.style.strokeDasharray = `${(sweetLen * TOTAL).toFixed(1)} ${TOTAL}`;
      this.el.shotSweet.style.strokeDashoffset = `${(-sweetStart * TOTAL).toFixed(1)}`;
    }
    const clamped = Math.max(0, Math.min(1, value));
    if (this.el.shotFill) {
      const inSweet = Math.abs(clamped - sweetCenter) <= sweetHalf;
      this.el.shotFill.style.strokeDasharray = `${(clamped * TOTAL).toFixed(1)} ${TOTAL}`;
      this.el.shotFill.style.stroke = inSweet ? '#22C55E' : (clamped > sweetCenter + sweetHalf ? '#EF4444' : '#FFD426');
    }
    if (this.el.shotNeedle) {
      // Needle sweeps along the 118-degree arc (-59 deg to +59 deg)
      const angle = 149 - clamped * 118;
      const rad = (angle * Math.PI) / 180;
      const nx = 60 + Math.cos(rad) * 48;
      const ny = 64 - Math.sin(rad) * 48;
      this.el.shotNeedle.setAttribute('cx', nx.toFixed(1));
      this.el.shotNeedle.setAttribute('cy', ny.toFixed(1));
    }
    if (this.el.shotTag) {
      this.el.shotTag.textContent = contested ? 'CONTESTED' : (isThree ? '3PT' : '2PT');
      this.el.shotTag.classList.toggle('is-three', isThree && !contested);
      this.el.shotTag.classList.toggle('is-contested', contested);
    }
  }

  hideShotMeter() {
    if (this.el.shotMeter) this.el.shotMeter.hidden = true;
  }

  showGameOver(blueScore, coralScore, stats) {
    const won = blueScore > coralScore;
    if (this.el.goTitle) {
      this.el.goTitle.textContent = won ? 'VICTORY!' : 'DEFEAT';
      this.el.goTitle.className = `go-title ${won ? 'win' : 'lose'}`;
    }
    if (this.el.goSub) {
      this.el.goSub.textContent = won ? 'Sunset Squad rules the rooftop!' : 'Cool Crew took the court. Rematch?';
    }
    if (this.el.goScoreBlue) this.el.goScoreBlue.textContent = String(blueScore);
    if (this.el.goScoreCoral) this.el.goScoreCoral.textContent = String(coralScore);
    if (this.el.stat3pt) this.el.stat3pt.textContent = String(stats.threes);
    if (this.el.statDunk) this.el.statDunk.textContent = String(stats.dunks);
    if (this.el.statSteal) this.el.statSteal.textContent = String(stats.steals);
    if (this.el.statBlock) this.el.statBlock.textContent = String(stats.blocks);
  }
}
