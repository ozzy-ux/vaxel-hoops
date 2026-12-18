// Core 2v2 Arcade Voxel Basketball Game Engine.
// Coordinates CourtBuilder, PlayerEntity (reusing voxel-shared.js animals),
// BallController, AIController, VFXManager, AudioSynth, and HUD.

import { TUNING, TEAMS, COLORS } from './tuning.js';
import { CourtBuilder } from './CourtBuilder.js';
import { PlayerEntity } from './PlayerEntity.js';
import { BallController } from './BallController.js';
import { AIController } from './AIController.js';
import { VFXManager } from './VFXManager.js';

export class GameEngine {
  constructor(stageEl, hud, audio) {
    this.THREE = window.THREE;
    this.VS = window.VoxelShared;
    this.stageEl = stageEl;
    this.hud = hud;
    this.audio = audio;

    this.state = 'MENU'; // 'MENU' | 'PLAYING' | 'PAUSED' | 'GAME_OVER'
    this.matchDuration = TUNING.DEFAULT_MATCH_SECONDS;
    this.timeLeft = this.matchDuration;
    this.isOvertime = false;
    this.score = [0, 0];
    this.streakTeam = -1;
    this.streakCount = 0;
    this.fireTeam = -1;
    this.stats = { threes: 0, dunks: 0, steals: 0, blocks: 0 };

    // Selected animal lineup (default: Fox & Duck vs Penguin & Turtle)
    this.lineup = {
      blueLead: 0,    // Fox
      bluePartner: 2, // Duck
      coralLead: 1,   // Penguin
      coralPartner: 6 // Turtle
    };

    // Game feel timers
    this.hitstop = 0;
    this.slowMoTimer = 0;
    this.shake = 0;
    this.celebrateTimer = 0;
    this.pendingInboundTeam = 1;
    this.elapsed = 0;
    this.lastFrameMs = 0;
    this.lastCountdownSec = -1;

    // Camera tracking state
    this.camX = 0;
    this.camY = TUNING.CAM_BASE_Y;
    this.camZ = TUNING.CAM_BASE_Z;
    this.camLookX = 0;
    this.camLookY = TUNING.CAM_LOOK_Y;

    // Input state
    this.keys = {
      left: false,
      right: false,
      up: false,
      down: false,
      primaryDown: false,
      primaryPressed: false,
      primaryReleased: false,
      secondaryPressed: false,
      swapPressed: false,
    };
    this.touchVec = { x: 0, z: 0 };
    this._joyPointerId = null;
    this._joyEl = null;
    this._joyKnobEl = null;

    // Reusable vector
    this._proj = new this.THREE.Vector3();

    this._initScene();
    this._buildEntities();
    this._bindEvents();
    this._resetCourt(0, true);

    this.hud.setState('MENU');
    this.hud.setMuteIcon(this.audio.isMuted());

    // Use repo's software-WebGL-friendly loop pacer
    this.loop = this.VS.createLoop(this.renderer, this.isSoftwareGl, (ms) => this._tick(ms));
    this.loop.start();
  }

  _initScene() {
    const THREE = this.THREE;
    this.isSoftwareGl = this.VS.detectSoftwareGl(true);

    this.scene = new THREE.Scene();
    this.camera = new THREE.PerspectiveCamera(
      TUNING.CAM_FOV,
      Math.max(1, window.innerWidth) / Math.max(1, window.innerHeight),
      0.5,
      260
    );
    this.camera.position.set(0, TUNING.CAM_BASE_Y, TUNING.CAM_BASE_Z);
    this.camera.lookAt(0, TUNING.CAM_LOOK_Y, 0);

    try {
      this.renderer = new THREE.WebGLRenderer({
        antialias: !this.isSoftwareGl,
        powerPreference: 'high-performance',
      });
    } catch (_) {
      this.renderer = new THREE.WebGLRenderer({ antialias: false });
    }
    this.renderer.outputEncoding = THREE.sRGBEncoding;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.06;
    this.renderer.setPixelRatio(this.isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.shadowMap.enabled = !this.isSoftwareGl;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.stageEl.appendChild(this.renderer.domElement);

    this.court = new CourtBuilder(THREE, this.scene, this.renderer);
    this.vfx = new VFXManager(THREE, this.scene, this.camera, this.hud.el.calloutLayer);
    this.ball = new BallController(THREE, this.scene);
    this.ai = new AIController();

    this._onResize();
  }

  _buildEntities() {
    if (this.players) {
      for (const p of this.players) p.dispose();
    }
    const L = this.lineup;
    this.players = [
      new PlayerEntity(this.THREE, this.scene, {
        id: 0, team: TEAMS.BLUE, animalIndex: L.blueLead, isHuman: true, slot: 'lead',
      }),
      new PlayerEntity(this.THREE, this.scene, {
        id: 1, team: TEAMS.BLUE, animalIndex: L.bluePartner, isHuman: false, slot: 'partner',
      }),
      new PlayerEntity(this.THREE, this.scene, {
        id: 2, team: TEAMS.CORAL, animalIndex: L.coralLead, isHuman: false, slot: 'lead',
      }),
      new PlayerEntity(this.THREE, this.scene, {
        id: 3, team: TEAMS.CORAL, animalIndex: L.coralPartner, isHuman: false, slot: 'partner',
      }),
    ];
    this.activeHumanId = 0;
  }

  setLineup(blueLead, bluePartner, presetIdx) {
    // Flip opponents so you never play mirror matches
    if (presetIdx >= 2) {
      this.lineup = { blueLead, bluePartner, coralLead: 0, coralPartner: 2 };
    } else {
      this.lineup = { blueLead, bluePartner, coralLead: 1, coralPartner: 6 };
    }
    this._buildEntities();
    this._resetCourt(0, true);
  }

  setMatchDuration(sec) {
    this.matchDuration = sec;
    if (this.state === 'MENU') {
      this.timeLeft = sec;
    }
  }

  startMatch() {
    this.audio.wake();
    this.audio.playUI();
    this.score = [0, 0];
    this.streakTeam = -1;
    this.streakCount = 0;
    this.fireTeam = -1;
    this.isOvertime = false;
    this.timeLeft = this.matchDuration;
    this.lastCountdownSec = -1;
    this.stats = { threes: 0, dunks: 0, steals: 0, blocks: 0 };
    this.celebrateTimer = 0;
    this.hitstop = 0;
    this.slowMoTimer = 0;
    this.shake = 0;
    this.vfx.clear();

    this.state = 'PLAYING';
    this.activeHumanId = 0;
    this._syncHumanFlags();
    this._resetCourt(0, false);
    this.hud.setState('PLAYING');
    this.hud.updateScoreboard(0, 0, this.timeLeft, false, -1);
    this.hud.showBanner('TIP-OFF!', '#FFD426');
    this._clearInputEdges();
  }

  pauseMatch() {
    if (this.state !== 'PLAYING') return;
    this.state = 'PAUSED';
    this.hud.setState('PAUSED');
    this._clearAllInputs();
  }

  resumeMatch() {
    if (this.state !== 'PAUSED') return;
    this.audio.wake();
    this.state = 'PLAYING';
    this.lastFrameMs = performance.now();
    this.hud.setState('PLAYING');
  }

  returnToMenu() {
    this.state = 'MENU';
    this.celebrateTimer = 0;
    this.vfx.clear();
    this.fireTeam = -1;
    this.hud.setState('MENU');
    this._resetCourt(0, true);
    this._clearAllInputs();
  }

  _syncHumanFlags() {
    for (const p of this.players) {
      p.isHuman = this.state !== 'MENU' && p.team.id === 0 && p.id === this.activeHumanId;
    }
  }

  _setActiveHuman(player) {
    if (!player || player.team.id !== 0) return;
    this.activeHumanId = player.id;
    this._syncHumanFlags();
  }

  _resetCourt(possessionTeamId, isDemo = false) {
    this.players[0].resetForPosition(-4.8, 1.4, 1, 0);
    this.players[1].resetForPosition(-1.2, -2.0, 1, 0);
    this.players[2].resetForPosition(4.8, -1.2, -1, 0);
    this.players[3].resetForPosition(8.4, 2.0, -1, 0);

    this.ball.reset();
    this.ball.fireActive = this.fireTeam === possessionTeamId;

    const carrier = possessionTeamId === 0 ? this.players[0] : this.players[2];
    if (possessionTeamId === 0 && !isDemo) {
      this._setActiveHuman(this.players[0]);
    }
    this.ball.assignOwner(carrier, TUNING.STEAL_SHIELD_TIME);
    this._syncHumanFlags();
  }

  _clearInputEdges() {
    this.keys.primaryPressed = false;
    this.keys.primaryReleased = false;
    this.keys.secondaryPressed = false;
    this.keys.swapPressed = false;
  }

  _clearAllInputs() {
    this.keys.left = false;
    this.keys.right = false;
    this.keys.up = false;
    this.keys.down = false;
    this.keys.primaryDown = false;
    this.touchVec.x = 0;
    this.touchVec.z = 0;
    this._joyPointerId = null;
    if (this._joyEl) this._joyEl.classList.remove('on');
    if (this._joyKnobEl) this._joyKnobEl.style.transform = 'translate3d(0px, 0px, 0)';
    this._clearInputEdges();
  }

  _bindEvents() {
    this._onResize = this._onResize.bind(this);
    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    window.addEventListener('resize', this._onResize);
    window.addEventListener('keydown', this._onKeyDown);
    window.addEventListener('keyup', this._onKeyUp);

    // Analog virtual joystick (pointer-captured so multi-touch with action buttons works smoothly)
    const joy = document.getElementById('joystick');
    const knob = document.getElementById('joystick-knob');
    this._joyEl = joy;
    this._joyKnobEl = knob;
    if (joy && knob) {
      const updateJoy = (e) => {
        const rect = joy.getBoundingClientRect();
        const cx = rect.left + rect.width * 0.5;
        const cy = rect.top + rect.height * 0.5;
        const maxR = Math.max(24, rect.width * 0.34);
        let dx = e.clientX - cx;
        let dy = e.clientY - cy;
        const dist = Math.hypot(dx, dy);
        if (dist > maxR) {
          dx = (dx / dist) * maxR;
          dy = (dy / dist) * maxR;
        }
        knob.style.transform = `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0)`;
        const nx = dx / maxR;
        const nz = dy / maxR;
        const mag = Math.hypot(nx, nz);
        if (mag < 0.12) {
          this.touchVec.x = 0;
          this.touchVec.z = 0;
        } else {
          // Smooth deadzone rescale for crisp control
          const scaled = (Math.min(1, mag) - 0.12) / 0.88;
          this.touchVec.x = (nx / mag) * scaled;
          this.touchVec.z = (nz / mag) * scaled;
        }
      };
      const endJoy = (e) => {
        if (this._joyPointerId !== null && e.pointerId !== this._joyPointerId) return;
        this._joyPointerId = null;
        this.touchVec.x = 0;
        this.touchVec.z = 0;
        joy.classList.remove('on');
        knob.style.transform = 'translate3d(0px, 0px, 0)';
      };
      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        this.audio.wake();
        this._joyPointerId = e.pointerId;
        if (joy.setPointerCapture) {
          try { joy.setPointerCapture(e.pointerId); } catch (_) {}
        }
        joy.classList.add('on');
        updateJoy(e);
      });
      joy.addEventListener('pointermove', (e) => {
        if (e.pointerId !== this._joyPointerId) return;
        e.preventDefault();
        updateJoy(e);
      });
      joy.addEventListener('pointerup', endJoy);
      joy.addEventListener('pointercancel', endJoy);
    }

    // Touch action buttons binding
    const bindHoldBtn = (el, onDown, onUp) => {
      if (!el) return;
      const down = (e) => {
        e.preventDefault();
        this.audio.wake();
        el.classList.add('dn');
        onDown();
      };
      const up = (e) => {
        e.preventDefault();
        el.classList.remove('dn');
        onUp();
      };
      el.addEventListener('pointerdown', down);
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
      el.addEventListener('pointerleave', up);
    };
    bindHoldBtn(
      document.getElementById('touch-primary'),
      () => {
        if (!this.keys.primaryDown) this.keys.primaryPressed = true;
        this.keys.primaryDown = true;
      },
      () => {
        if (this.keys.primaryDown) this.keys.primaryReleased = true;
        this.keys.primaryDown = false;
      }
    );
    bindHoldBtn(
      document.getElementById('touch-secondary'),
      () => { this.keys.secondaryPressed = true; },
      () => {}
    );
    bindHoldBtn(
      document.getElementById('touch-swap'),
      () => { this.keys.swapPressed = true; },
      () => {}
    );
  }

  _onResize() {
    const w = Math.max(1, window.innerWidth);
    const h = Math.max(1, window.innerHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  _onKeyDown(e) {
    if (['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    this.audio.wake();

    if (e.code === 'KeyM') {
      const m = this.audio.toggleMute();
      this.hud.setMuteIcon(m);
      return;
    }
    if (e.code === 'Escape' || e.code === 'KeyP') {
      if (this.state === 'PLAYING') this.pauseMatch();
      else if (this.state === 'PAUSED') this.resumeMatch();
      return;
    }
    if (this.state === 'MENU' && (e.code === 'Space' || e.code === 'Enter')) {
      this.startMatch();
      return;
    }
    if (this.state === 'GAME_OVER' && (e.code === 'Space' || e.code === 'Enter')) {
      this.startMatch();
      return;
    }
    if (this.state !== 'PLAYING') return;

    if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = true;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = true;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.up = true;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') this.keys.down = true;
    if (e.code === 'Space' || e.code === 'KeyZ') {
      if (!e.repeat && !this.keys.primaryDown) {
        this.keys.primaryPressed = true;
      }
      this.keys.primaryDown = true;
    }
    if (e.code === 'KeyX' || e.code === 'ShiftLeft' || e.code === 'ShiftRight') {
      if (!e.repeat) this.keys.secondaryPressed = true;
    }
    if (e.code === 'Tab') {
      if (!e.repeat) this.keys.swapPressed = true;
    }
  }

  _onKeyUp(e) {
    if (e.code === 'KeyA' || e.code === 'ArrowLeft') this.keys.left = false;
    if (e.code === 'KeyD' || e.code === 'ArrowRight') this.keys.right = false;
    if (e.code === 'KeyW' || e.code === 'ArrowUp') this.keys.up = false;
    if (e.code === 'KeyS' || e.code === 'ArrowDown') this.keys.down = false;
    if (e.code === 'Space' || e.code === 'KeyZ') {
      if (this.keys.primaryDown) this.keys.primaryReleased = true;
      this.keys.primaryDown = false;
    }
  }

  _tick(ms) {
    if (!this.lastFrameMs) this.lastFrameMs = ms;
    let rawDt = (ms - this.lastFrameMs) / 1000;
    this.lastFrameMs = ms;
    rawDt = Math.max(0.001, Math.min(rawDt, 0.05));

    if (this.state === 'PAUSED') {
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Hitstop freeze frames for juicy blocks & steals
    if (this.hitstop > 0) {
      this.hitstop -= rawDt;
      this.vfx.update(rawDt * 0.25);
      this._updateCamera(rawDt);
      this.renderer.render(this.scene, this.camera);
      return;
    }

    // Micro slow-mo during big dunks!
    let timeScale = 1.0;
    if (this.slowMoTimer > 0) {
      this.slowMoTimer -= rawDt;
      timeScale = TUNING.DUNK_SLOWMO_SCALE;
    }
    const dt = rawDt * timeScale;
    this.elapsed += dt;

    if (this.state === 'PLAYING' || this.state === 'MENU') {
      this._stepSimulation(dt, rawDt, this.state === 'MENU');
    } else if (this.state === 'GAME_OVER') {
      this.court.update(dt, this.elapsed);
      for (const p of this.players) {
        p.celebrateTimer = (p.team.id === (this.score[0] > this.score[1] ? 0 : 1)) ? 1 : 0;
        p.animate(dt, this.elapsed, false);
      }
      this.vfx.update(dt);
    }

    this._updateCamera(rawDt);
    this._clearInputEdges();
    this.renderer.render(this.scene, this.camera);
  }

  _stepSimulation(dt, rawDt, isDemo) {
    // 1. Match Clock (PLAYING only, paused during celebration)
    if (!isDemo && this.celebrateTimer <= 0) {
      this.timeLeft = Math.max(0, this.timeLeft - rawDt);
      const ceilSec = Math.ceil(this.timeLeft);
      if (ceilSec <= 5 && ceilSec >= 1 && ceilSec !== this.lastCountdownSec) {
        this.lastCountdownSec = ceilSec;
        this.audio.playCountdown(false);
      }
      if (this.timeLeft <= 0) {
        this._handleTimeExpired();
      }
    }

    // 2. Post-score celebration & quick crisp inbound reset
    if (this.celebrateTimer > 0) {
      this.celebrateTimer -= rawDt;
      this.court.update(dt, this.elapsed);
      this.vfx.update(dt);
      this.ball.update(dt, this.elapsed, {
        onBounce: (x, z, spd) => this.audio.playBounce(spd),
      });
      for (const p of this.players) {
        p.updateTimers(dt);
        p.integratePhysics(dt);
        p.animate(dt, this.elapsed, this.fireTeam === p.team.id);
      }
      if (this.celebrateTimer <= 0) {
        this._resetCourt(this.pendingInboundTeam, isDemo);
        if (!isDemo && this.state === 'PLAYING') {
          this.hud.hideShotMeter();
        }
      }
      if (!isDemo) {
        this.hud.updateScoreboard(this.score[0], this.score[1], this.timeLeft, this.isOvertime, this.fireTeam);
      }
      return;
    }

    // 3. Swap active human player (Tab / Swap button)
    if (!isDemo && this.keys.swapPressed) {
      const carrier = this.ball.owner;
      if (!carrier || carrier.team.id !== 0) {
        const nextId = this.activeHumanId === 0 ? 1 : 0;
        this._setActiveHuman(this.players[nextId]);
        this.audio.playSwap();
      }
    }

    // 4. Process inputs for all 4 players
    for (const p of this.players) {
      p.updateTimers(dt);
      let input;
      if (this.ball.state === 'alley_oop' && this.ball.passTarget === p && !p.dunking) {
        const dx = this.ball.arcEndX - p.x;
        const dz = this.ball.arcEndZ - p.z;
        const d = Math.hypot(dx, dz);
        input = {
          moveX: d > 0.3 ? dx / d : 0,
          moveZ: d > 0.3 ? dz / d : 0,
          wantShootStart: false,
          wantShootRelease: false,
          wantPass: false,
          wantSteal: false,
          wantJump: this.ball.arcT / this.ball.arcDur > 0.52 && p.grounded,
        };
      } else if (!isDemo && p.isHuman) {
        let kbX = (this.keys.right ? 1 : 0) - (this.keys.left ? 1 : 0);
        let kbZ = (this.keys.down ? 1 : 0) - (this.keys.up ? 1 : 0);
        const kbLen = Math.hypot(kbX, kbZ);
        if (kbLen > 1) {
          kbX /= kbLen;
          kbZ /= kbLen;
        }
        const joyMag = Math.hypot(this.touchVec.x, this.touchVec.z);
        input = {
          moveX: joyMag > 0.05 ? this.touchVec.x : kbX,
          moveZ: joyMag > 0.05 ? this.touchVec.z : kbZ,
          wantShootStart: this.keys.primaryPressed,
          wantShootRelease: this.keys.primaryReleased,
          wantPass: this.keys.secondaryPressed,
          wantSteal: this.keys.secondaryPressed,
          wantJump: this.keys.primaryPressed,
        };
      } else {
        input = this.ai.getInput(p, { ball: this.ball, players: this.players, isDemo }, dt);
      }
      this._handlePlayerInput(p, input, dt, isDemo);
    }

    // 5. Update active dunks, shot meters, physics, and separation
    this._updateShotMeters(dt);
    this._updateDunks(dt, isDemo);

    for (const p of this.players) {
      p.integratePhysics(dt, (landed) => {
        this.vfx.burstDust(landed.x, 0, landed.z, 5);
      });
    }
    this._separatePlayers();

    // 6. Check steals & blocks
    this._checkSteals(isDemo);
    this._checkBlocks(isDemo);

    // 7. Update ball & loose-ball pickups
    this.ball.update(dt, this.elapsed, {
      onDribble: (x, y, z) => {
        if (!isDemo) this.audio.playDribble(0.9);
        this.vfx.burstDust(x, y, z, 2, 0xFFF2D4);
      },
      onBounce: (x, z, spd) => {
        if (!isDemo) this.audio.playBounce(spd);
        this.vfx.burstDust(x, 0.05, z, 4);
      },
      onBackboard: (side) => {
        if (!isDemo) this.audio.playBackboard();
        this.court.triggerRimHit(side, 0.6);
      },
      onShotArrive: (meta) => this._resolveShotArrival(meta, isDemo),
      onPassArrive: (rec) => this._resolvePassArrival(rec, isDemo),
      onAlleyOopArrive: (rec) => this._resolveAlleyOopArrival(rec, isDemo),
      onFireTrail: (x, y, z) => this.vfx.spawnFireTrail(x, y, z),
    });
    this._checkLooseBallPickup(isDemo);

    // 8. Animate characters, court, VFX
    for (const p of this.players) {
      p.animate(dt, this.elapsed, this.fireTeam === p.team.id);
    }
    this.court.update(dt, this.elapsed);
    this.vfx.update(dt);

    // 9. Update HUD (score, clock, dynamic buttons, diegetic shot meter)
    if (!isDemo) {
      this.hud.updateScoreboard(this.score[0], this.score[1], this.timeLeft, this.isOvertime, this.fireTeam);
      this._updateHUDControls();
    }
  }

  _handlePlayerInput(p, input, dt, isDemo) {
    const isTeamOnFire = this.fireTeam === p.team.id;
    p.applyMoveInput(input.moveX, input.moveZ, dt, isTeamOnFire);

    if (p.dunking || p.dunkHangTimer > 0 || p.stunTimer > 0) return;

    // OFFENSE: holding the ball
    if (p.hasBall) {
      // Secondary: Pass or Alley-Oop!
      if (input.wantPass && !p.chargingShot) {
        const mate = this.players.find((o) => o.team.id === p.team.id && o.id !== p.id);
        if (mate) {
          const hoopX = p.team.attackDir * TUNING.HOOP_X;
          const mateDistToHoop = Math.hypot(hoopX - mate.x, mate.z);
          const mateInFront = (hoopX - mate.x) * p.team.attackDir >= 0.1;
          const isOop = mateInFront && mateDistToHoop <= TUNING.ALLEY_OOP_DIST;
          p.setFacing(mate.x - p.x, mate.z - p.z);
          this.ball.launchPass(p, mate, isOop);
          if (p.isHuman && !isDemo) {
            this._setActiveHuman(mate);
          }
          if (!isDemo) {
            if (isOop) this.audio.playAlleyOopLob();
            else this.audio.playPass();
          }
          this.vfx.burstDust(p.x, p.y + 0.4, p.z, 4);
        }
        return;
      }

      // Primary: Auto-Dunk inside Dunk Zone moving toward hoop, else jump & charge shot!
      if (input.wantShootStart && !p.chargingShot) {
        const hoopX = p.team.attackDir * TUNING.HOOP_X;
        const movingTowardHoop =
          input.moveX * p.team.attackDir > 0.15 ||
          p.vx * p.team.attackDir > 2.0;
        const distToHoop = Math.hypot(hoopX - p.x, p.z);
        if (p.inOpponentDunkZone() && (movingTowardHoop || p.y > 0.2 || distToHoop < 4.8)) {
          this._startDunk(p, false, isDemo);
          return;
        }
        if (p.grounded) {
          p.chargingShot = true;
          p.shotMeter = 0;
          p.setFacing(hoopX - p.x, -p.z);
          p.jump(TUNING.JUMP_VEL);
          p.shotContested = this._isShotContested(p);
          if (!isDemo) this.audio.playJump();
          this.vfx.burstDust(p.x, 0, p.z, 6);
        }
      }

      // Release shot!
      if (input.wantShootRelease && p.chargingShot) {
        this._releaseShot(p, isDemo);
      }
      return;
    }

    // OFFENSE (off-ball) / DEFENSE
    // Primary: Jump / Block / Rebound
    if (input.wantJump) {
      if (p.jump(TUNING.BLOCK_JUMP_VEL)) {
        if (!isDemo) this.audio.playJump();
        this.vfx.burstDust(p.x, 0, p.z, 5);
      }
    }

    // Secondary: On offense off-ball with AI teammate holding ball -> Call for Pass! Else Dash / Steal Lunge!
    if (input.wantSteal) {
      const mate = this.players.find((o) => o.team.id === p.team.id && o.id !== p.id);
      if (p.isHuman && mate && mate.hasBall) {
        mate.aiPassRequest = true;
        if (!isDemo) {
          this.audio.playSwap();
          this.vfx.spawnCallout('PASS!', p.x, p.y + 3.2, p.z, '#38BDF8', 'sm');
        }
        return;
      }
      if (p.startLunge(input.moveX, input.moveZ)) {
        if (!isDemo) this.audio.playDash();
        this.vfx.burstDust(p.x, 0.1, p.z, 6, 0xE0F2FE);
      }
    }
  }

  _isShotContested(shooter) {
    for (const o of this.players) {
      if (o.team.id === shooter.team.id) continue;
      const dist = Math.hypot(o.x - shooter.x, o.z - shooter.z);
      if (dist < TUNING.SHOT_CONTEST_DIST && (!o.grounded || (o.vx * (shooter.x - o.x) + o.vz * (shooter.z - o.z)) > 0)) {
        return true;
      }
    }
    return false;
  }

  _updateShotMeters(dt) {
    let meterShown = false;
    for (const p of this.players) {
      if (!p.chargingShot) continue;
      p.shotMeter += dt * TUNING.SHOT_METER_SPEED;
      p.shotContested = p.shotContested || this._isShotContested(p);

      // Update projected diegetic curved meter for human player!
      if (p.isHuman && this.state === 'PLAYING') {
        const isThree = p.isBeyondThreePt();
        const half = (isThree ? TUNING.SHOT_SWEET_HALF_3PT : TUNING.SHOT_SWEET_HALF_2PT) *
          (p.shotContested ? (1 - TUNING.SHOT_CONTEST_PENALTY) : 1);
        this._proj.set(p.x + p.facing * 1.15, p.y + 2.8, p.z).project(this.camera);
        const sx = (this._proj.x * 0.5 + 0.5) * window.innerWidth;
        const sy = (-this._proj.y * 0.5 + 0.5) * window.innerHeight;
        this.hud.updateShotMeter(sx, sy, p.shotMeter, TUNING.SHOT_SWEET_CENTER, half, isThree, p.shotContested);
        meterShown = true;
      }

      // Auto-release if held past top
      if (p.shotMeter >= TUNING.SHOT_MAX_HOLD) {
        this._releaseShot(p, this.state === 'MENU');
      }
    }
    if (!meterShown) this.hud.hideShotMeter();
  }

  _releaseShot(p, isDemo) {
    const isThree = p.isBeyondThreePt();
    const half = (isThree ? TUNING.SHOT_SWEET_HALF_3PT : TUNING.SHOT_SWEET_HALF_2PT) *
      (p.shotContested ? (1 - TUNING.SHOT_CONTEST_PENALTY) : 1);
    const diff = p.shotMeter - TUNING.SHOT_SWEET_CENTER;
    let quality;
    if (Math.abs(diff) <= half) {
      quality = 'perfect';
    } else if (Math.abs(diff) <= half * 1.65) {
      quality = 'good';
    } else {
      quality = diff < 0 ? 'early' : 'late';
    }

    p.chargingShot = false;
    p.shotJustReleased = 0.28;
    p.squash = 1.18;

    const isOnFire = this.fireTeam === p.team.id;
    this.ball.launchShot(p, quality, isThree, isOnFire);

    if (p.isHuman && !isDemo) this.hud.hideShotMeter();
    if (!isDemo) this.audio.playShoot(quality === 'perfect');
    if (quality === 'perfect') {
      this.vfx.burstSparks(p.x + p.facingX * 0.4, p.y + 2.6, p.z + p.facingZ * 0.4, 10, [0x22C55E, 0x86EFAC, 0xFFFFFF], 5.5);
    }
  }

  _startDunk(p, isAlleyOop, isDemo) {
    const hoopX = p.team.attackDir * TUNING.HOOP_X;
    p.chargingShot = false;
    p.dunking = true;
    p.dunkTime = 0;
    p.dunkStartX = p.x;
    p.dunkStartY = p.y;
    p.dunkStartZ = p.z;
    p.dunkTargetX = hoopX - p.team.attackDir * 0.72;
    p.dunkTargetY = TUNING.RIM_Y - 2.3;
    p.dunkTargetZ = 0;
    p.dunkIsAlleyOop = isAlleyOop;
    p.setFacing(hoopX - p.x, -p.z);
    p.grounded = false;
    p.squash = 1.28;
    if (!isDemo) this.audio.playJump();
    this.vfx.burstDust(p.x, p.y, p.z, 9, isAlleyOop ? 0x38BDF8 : 0xFFD426);
  }

  _updateDunks(dt, isDemo) {
    for (const p of this.players) {
      if (!p.dunking) continue;
      p.dunkTime += dt;
      const u = Math.min(1, p.dunkTime / TUNING.DUNK_DURATION);
      // High stylized NBA-Jam leap arc directly to the rim!
      p.x = p.dunkStartX + (p.dunkTargetX - p.dunkStartX) * u;
      p.z = p.dunkStartZ + (p.dunkTargetZ - p.dunkStartZ) * u;
      const baseLine = p.dunkStartY + (p.dunkTargetY - p.dunkStartY) * u;
      const arc = Math.sin(u * Math.PI) * 2.15;
      p.y = baseLine + arc;

      if (u >= 1) {
        p.dunking = false;
        p.dunkHangTimer = TUNING.DUNK_HANG_TIME;
        const hoopSide = p.team.attackDir;
        const rimX = hoopSide * TUNING.HOOP_X;
        this.court.triggerDunk(hoopSide);
        this.ball.dropThroughNet(hoopSide);
        this.shake = Math.max(this.shake, TUNING.HIT_SHAKE_DUNK);
        this.slowMoTimer = TUNING.DUNK_SLOWMO_DUR;
        this.vfx.spawnRing(rimX, TUNING.RIM_Y, 0.25, p.dunkIsAlleyOop ? 0x38BDF8 : 0xFFD426, 4.4, 0.36);
        this.vfx.burstConfetti(rimX, TUNING.RIM_Y, 0, 38);
        this.vfx.burstSparks(rimX, TUNING.RIM_Y, 0, 18, [0xFFD426, 0xFF5A1F, 0xFFFFFF], 9.5);
        if (!isDemo) {
          this.audio.playDunkBoom(p.dunkIsAlleyOop);
          if (p.team.id === 0) this.stats.dunks++;
        }
        this._registerScore(p.team.id, 2, p.dunkIsAlleyOop ? 'ALLEY-OOP!' : 'DUNK!', isDemo, p.dunkIsAlleyOop ? '#38BDF8' : '#FFD426', rimX);
      }
    }
  }

  _checkSteals(isDemo) {
    const carrier = this.ball.owner;

    for (const def of this.players) {
      // Handle whiff stumble reliably once lunge finishes without hitting
      if (def.lungeEndedWhiff) {
        def.lungeEndedWhiff = false;
        def.lungeHitChecked = true;
        def.whiffTimer = TUNING.STEAL_WHIFF_TIME;
        this.vfx.burstWhiff(def.x, def.y, def.lungeDirX, def.z, def.lungeDirZ);
        if (!isDemo) this.audio.playWhiff();
        continue;
      }

      if (!carrier || !def.lunging || def.lungeHitChecked || def.team.id === carrier.team.id) continue;

      // Steal only succeeds on grounded carrier without active shield or dunk!
      const dx = carrier.x - def.x;
      const dz = carrier.z - def.z;
      const dist = Math.hypot(dx, dz);
      const facingCarrier = (dx * def.lungeDirX + dz * def.lungeDirZ) >= 0 || dist < 0.85;
      const canSteal =
        carrier.grounded &&
        !carrier.dunking &&
        carrier.shieldTimer <= 0 &&
        facingCarrier &&
        dist <= TUNING.STEAL_GRAB_RADIUS;

      if (canSteal) {
        def.lungeHitChecked = true;
        def.lungeEndedWhiff = false;
        def.lunging = false;
        def.vx = def.lungeDirX * 3.5;
        def.vz = def.lungeDirZ * 3.5;
        def.boostTimer = TUNING.STEAL_SPEED_BOOST;
        carrier.stunTimer = TUNING.STEAL_STUN_TIME;
        carrier.chargingShot = false;
        const pLen = Math.max(0.01, dist);
        const px = dist > 0.05 ? dx / pLen : def.lungeDirX;
        const pz = dist > 0.05 ? dz / pLen : def.lungeDirZ;
        carrier.vx = px * 6.5;
        carrier.vz = pz * 6.5;

        this.ball.assignOwner(def, TUNING.STEAL_SHIELD_TIME);
        this.ball.fireActive = this.fireTeam === def.team.id;
        if (def.team.id === 0 && !isDemo) {
          this._setActiveHuman(def);
          this.stats.steals++;
        }
        this.hitstop = TUNING.STEAL_HITSTOP;
        this.shake = Math.max(this.shake, 0.24);
        this.vfx.spawnRing(carrier.x, carrier.y + 1.4, carrier.z + 0.3, 0x38BDF8, 2.8, 0.28);
        this.vfx.burstSparks(carrier.x, carrier.y + 1.6, carrier.z, 14, [0xFFD426, 0x38BDF8, 0xFFFFFF], 7);
        this.vfx.spawnCallout('STEAL!', def.x, def.y + 3.4, def.z, '#38BDF8', 'md');
        if (!isDemo) this.audio.playSteal();
        return;
      }
    }
  }

  _checkBlocks(isDemo) {
    // Can block active Dunks or ascending Shots (enforce Goaltending: descending shots cannot be blocked!)
    const ballActiveShot = this.ball.state === 'shot' && !this.ball.isDescendingShot();
    const dunker = this.ball.owner && this.ball.owner.dunking ? this.ball.owner : null;
    if (!ballActiveShot && !dunker) return;

    const attackerTeam = dunker ? dunker.team.id : (this.ball.shotMeta ? this.ball.shotMeta.teamId : -1);
    const targetX = dunker ? dunker.x + dunker.facingX * 0.4 : this.ball.x;
    const targetY = dunker ? dunker.y + 2.8 : this.ball.y;
    const targetZ = dunker ? dunker.z + dunker.facingZ * 0.4 : this.ball.z;

    for (const def of this.players) {
      if (def.team.id === attackerTeam || !def.blockActive || def.blockCooldown > 0) continue;
      const handY = def.y + TUNING.PLAYER_REACH_Y * 0.85;
      const dx = targetX - def.x;
      const dy = targetY - handY;
      const dz = targetZ - def.z;
      if (Math.hypot(dx, dy, dz) <= TUNING.BLOCK_RADIUS) {
        def.blockCooldown = TUNING.BLOCK_COOLDOWN;
        def.pickupCooldown = 0.14;
        const swatDir = def.team.attackDir;
        if (dunker) {
          dunker.dunking = false;
          dunker.vx = -swatDir * 6.5;
          dunker.vz = (dunker.z >= def.z ? 1 : -1) * 2.5;
          dunker.vy = 2.0;
          dunker.stunTimer = 0.35;
          dunker.pickupCooldown = 0.45;
        } else if (this.ball.shotMeta && this.ball.shotMeta.shooter) {
          this.ball.shotMeta.shooter.pickupCooldown = 0.45;
        }
        const swatVz = (Math.random() - 0.5) * 3.8;
        this.ball.swatLoose(swatDir * TUNING.BLOCK_SWAT_VX, TUNING.BLOCK_SWAT_VY, swatVz);
        this.hitstop = TUNING.BLOCK_HITSTOP;
        this.shake = Math.max(this.shake, TUNING.HIT_SHAKE_BLOCK);
        this.vfx.spawnRing(targetX, targetY, targetZ + 0.35, 0xFF5A1F, 3.4, 0.3);
        this.vfx.burstSparks(targetX, targetY, targetZ, 16, [0xFFFFFF, 0xFFD426, 0xFF5A1F], 8.5);
        this.vfx.spawnCallout('BLOCK!', def.x, def.y + 3.6, def.z, '#FF5A1F', 'lg');
        if (!isDemo) {
          this.audio.playBlock();
          if (def.team.id === 0) this.stats.blocks++;
        }
        return;
      }
    }
  }

  _resolveShotArrival(meta, isDemo) {
    if (!meta) return;
    const hoopX = meta.hoopSide * TUNING.HOOP_X;
    if (meta.willMake) {
      this.ball.dropThroughNet(meta.hoopSide);
      this.court.triggerSwish(meta.hoopSide, -meta.hoopSide);
      const pts = meta.isThree ? 3 : 2;
      const callout = meta.isThree ? (meta.isSwish ? '3PT SWISH!' : '3PT!') : (meta.isSwish ? 'SWISH!' : 'BUCKET!');
      const col = meta.isThree ? '#FFD426' : '#4ADE80';
      this.vfx.burstConfetti(hoopX, TUNING.RIM_Y, 0, meta.isThree ? 38 : 26);
      if (meta.isSwish) {
        this.vfx.spawnRing(hoopX, TUNING.RIM_Y, 0.25, 0x22C55E, 3.2, 0.34);
      }
      if (!isDemo) {
        this.audio.playSwish(meta.isThree);
        if (meta.teamId === 0 && meta.isThree) this.stats.threes++;
      }
      this._registerScore(meta.teamId, pts, callout, isDemo, col, hoopX);
    } else {
      // Rim bounce -> live loose ball for exciting rebounds!
      this.court.triggerRimHit(meta.hoopSide, 1.0);
      const bounceBack = -meta.hoopSide * (3.6 + Math.random() * 2.8);
      const bounceVz = (Math.random() - 0.5) * 4.5;
      this.ball.swatLoose(bounceBack, 4.8 + Math.random() * 2.6, bounceVz);
      this.vfx.burstSparks(hoopX + meta.rimOffset, TUNING.RIM_Y, meta.rimOffsetZ || 0, 8, [0xFFFFFF, 0xFF9F1C], 4.5);
      if (!isDemo) this.audio.playRimClank(1.0);
    }
  }

  _resolvePassArrival(receiver, isDemo) {
    if (!receiver) {
      this.ball.swatLoose(0, 1.5, 0);
      return;
    }
    this.ball.assignOwner(receiver, TUNING.STEAL_SHIELD_TIME);
    this.ball.fireActive = this.fireTeam === receiver.team.id;
    receiver.squash = 0.88;
    if (!isDemo) this.audio.playCatch();
    this.vfx.burstDust(receiver.x, receiver.y + 1.4, receiver.z, 4, 0xE0F2FE);
  }

  _resolveAlleyOopArrival(receiver, isDemo) {
    if (!receiver) {
      this.ball.swatLoose(0, 2, 0);
      return;
    }
    this.ball.assignOwner(receiver, TUNING.STEAL_SHIELD_TIME);
    this._startDunk(receiver, true, isDemo);
  }

  _checkLooseBallPickup(isDemo) {
    if (this.ball.state !== 'loose') return;
    for (const p of this.players) {
      if (p.pickupCooldown > 0 || p.stunTimer > 0 || p.dunking) continue;
      const distXZ = Math.hypot(this.ball.x - p.x, this.ball.z - p.z);
      const dy = this.ball.y - p.y;
      if (distXZ <= 1.35 && dy >= -0.2 && dy <= TUNING.DROP_GRAB_HEIGHT) {
        this.ball.assignOwner(p, TUNING.STEAL_SHIELD_TIME);
        this.ball.fireActive = this.fireTeam === p.team.id;
        if (p.team.id === 0 && !isDemo) {
          this._setActiveHuman(p);
        }
        p.squash = 0.88;
        if (!isDemo) this.audio.playCatch();
        this.vfx.burstDust(p.x, p.y + 0.6, p.z, 4);
        return;
      }
    }
  }

  _separatePlayers() {
    // True 2D X/Z circle-circle separation so players never clip while moving freely
    const minSep = TUNING.PLAYER_MIN_SEP;
    const limitX = TUNING.COURT_HALF_W - 0.85;
    const limitZ = TUNING.PLAY_HALF_D;
    for (let i = 0; i < this.players.length; i++) {
      for (let j = i + 1; j < this.players.length; j++) {
        const a = this.players[i];
        const b = this.players[j];
        if (a.dunking || b.dunking) continue;
        if (Math.abs(a.y - b.y) > 1.8) continue;
        let dx = b.x - a.x;
        let dz = b.z - a.z;
        const dist = Math.hypot(dx, dz);
        if (dist < minSep) {
          if (dist < 0.001) {
            dx = (i % 2 === 0 ? -1 : 1);
            dz = 0;
          } else {
            dx /= dist;
            dz /= dist;
          }
          const push = (minSep - dist) * 0.5;
          a.x = Math.max(-limitX, Math.min(limitX, a.x - dx * push));
          a.z = Math.max(-limitZ, Math.min(limitZ, a.z - dz * push));
          b.x = Math.max(-limitX, Math.min(limitX, b.x + dx * push));
          b.z = Math.max(-limitZ, Math.min(limitZ, b.z + dz * push));
        }
      }
    }
  }

  _registerScore(teamId, pts, label, isDemo, colorHex, hoopX) {
    this.score[teamId] += pts;
    this.court.triggerCheer(1.4);
    this.shake = Math.max(this.shake, TUNING.HIT_SHAKE_SCORE);

    // Streak / On Fire mode!
    if (this.streakTeam === teamId) {
      this.streakCount++;
      if (this.streakCount >= TUNING.FIRE_STREAK_REQUIRED && this.fireTeam !== teamId) {
        this.fireTeam = teamId;
        if (!isDemo) {
          this.audio.playFireIgnite();
          this.vfx.spawnCallout('ON FIRE!', hoopX, TUNING.RIM_Y + 2.4, 0, '#FF7B00', 'lg');
        }
      }
    } else {
      this.streakTeam = teamId;
      this.streakCount = 1;
      if (this.fireTeam !== -1 && this.fireTeam !== teamId) {
        this.fireTeam = -1;
      }
    }

    this.vfx.spawnCallout(label, hoopX, TUNING.RIM_Y + 1.35, 0.2, colorHex, 'lg');
    this.pendingInboundTeam = 1 - teamId;
    this.celebrateTimer = TUNING.SCORE_CELEBRATE_TIME;

    // Celebrate scorers!
    for (const p of this.players) {
      if (p.team.id === teamId) p.celebrateTimer = TUNING.SCORE_CELEBRATE_TIME;
    }

    // Sudden-death Overtime ends immediately on next bucket!
    if (!isDemo && this.isOvertime) {
      this._finishMatch();
      return;
    }
  }

  _handleTimeExpired() {
    if (this.score[0] === this.score[1]) {
      this.isOvertime = true;
      this.timeLeft = TUNING.OVERTIME_SECONDS;
      this.lastCountdownSec = -1;
      this.audio.playBuzzer();
      this.hud.showBanner('OVERTIME!', '#FF5A1F');
      this.vfx.spawnCallout('NEXT SCORE WINS!', 0, 5.2, 0, '#FFD426', 'lg');
    } else {
      this._finishMatch();
    }
  }

  _finishMatch() {
    this.state = 'GAME_OVER';
    this.audio.playBuzzer();
    const won = this.score[0] > this.score[1];
    setTimeout(() => this.audio.playFanfare(won), 320);
    this.hud.showGameOver(this.score[0], this.score[1], this.stats);
    this.hud.setState('GAME_OVER');
    this._clearAllInputs();
  }

  _updateHUDControls() {
    const me = this.players[this.activeHumanId];
    if (!me) return;
    let primary = 'BLOCK';
    let secondary = 'STEAL';
    let stealCdFrac = me.stealCooldown / TUNING.STEAL_COOLDOWN;

    if (me.hasBall) {
      primary = me.inOpponentDunkZone() ? 'DUNK!' : 'SHOOT';
      const mate = this.players.find((o) => o.team.id === me.team.id && o.id !== me.id);
      const hoopX = me.team.attackDir * TUNING.HOOP_X;
      const mateInFront = mate && (hoopX - mate.x) * me.team.attackDir >= 0.1;
      const mateDist = mate ? Math.hypot(hoopX - mate.x, mate.z) : 99;
      secondary = mateInFront && mateDist <= TUNING.ALLEY_OOP_DIST ? 'OOP!' : 'PASS';
      stealCdFrac = 0;
    } else {
      const mate = this.players.find((o) => o.team.id === me.team.id && o.id !== me.id);
      if (mate && mate.hasBall) {
        secondary = 'CALL';
        stealCdFrac = 0;
      } else if (this.ball.state === 'loose') {
        primary = 'JUMP';
        secondary = 'DASH';
      }
    }
    this.hud.updateActionLabels({ primary, secondary, stealCdFrac });
  }

  _updateCamera(dt) {
    // Elevated ~34° broadcast camera smoothly tracking X & subtle Z depth
    const aspect = Math.max(0.8, this.camera.aspect);
    const portraitPad = aspect < 1.3 ? (1.3 - aspect) * 14 : 0;

    let targetX = Math.max(-TUNING.CAM_TRACK_LIMIT_X, Math.min(TUNING.CAM_TRACK_LIMIT_X, this.ball.x * 0.58));
    let zoomOffset = portraitPad;
    const zFollow = this.ball.z * 0.25;

    const carrier = this.ball.owner;
    const ballSpeed = carrier ? Math.hypot(carrier.vx, carrier.vz) : Math.hypot(this.ball.vx, this.ball.vz);

    const dunker = this.players.find((p) => p.dunking || p.dunkHangTimer > 0);
    if (dunker) {
      targetX = Math.max(-TUNING.CAM_TRACK_LIMIT_X - 1.5, Math.min(TUNING.CAM_TRACK_LIMIT_X + 1.5, dunker.x * 0.72));
      zoomOffset += TUNING.CAM_ZOOM_DUNK;
    } else if (this.ball.state === 'shot') {
      zoomOffset += TUNING.CAM_ZOOM_SHOT;
    } else if (this.hitstop > 0) {
      zoomOffset += TUNING.CAM_ZOOM_STEAL;
    } else if (ballSpeed > 7.8) {
      zoomOffset += TUNING.CAM_ZOOM_FASTBREAK;
    }

    const targetZ = TUNING.CAM_BASE_Z + zoomOffset + zFollow;
    const targetY = TUNING.CAM_BASE_Y + zoomOffset * 0.14;
    const k = 1 - Math.exp(-5.8 * dt);

    this.camX += (targetX - this.camX) * k;
    this.camY += (targetY - this.camY) * k;
    this.camZ += (targetZ - this.camZ) * k;
    this.camLookX += (targetX * 0.9 - this.camLookX) * k;

    // Screen shake decay
    let sx = 0, sy = 0;
    if (this.shake > 0) {
      sx = (Math.random() - 0.5) * this.shake;
      sy = (Math.random() - 0.5) * this.shake;
      this.shake = Math.max(0, this.shake - dt * 2.2);
    }

    this.camera.position.set(this.camX + sx, this.camY + sy, this.camZ);
    this.camera.lookAt(this.camLookX, this.camLookY, this.ball.z * 0.15);
  }

  dispose() {
    if (this.loop) this.loop.stop();
    window.removeEventListener('resize', this._onResize);
    window.removeEventListener('keydown', this._onKeyDown);
    window.removeEventListener('keyup', this._onKeyUp);
    this.audio.dispose();
    this.VS.disposeThree(this.scene, this.renderer);
  }
}
