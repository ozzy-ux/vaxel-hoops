// Basketball physics, deterministic parabolic shots (Swish vs Rim/Rebound),
// pass/alley-oop lobs, dribble animation, always-visible ground shadow,
// steal-shield shimmer ring, and On-Fire aura.

import { TUNING, COLORS } from './tuning.js';

export class BallController {
  constructor(THREE, scene) {
    this.THREE = THREE;
    this.scene = scene;

    // Procedural basketball texture (vibrant orange pebble + crisp dark seams)
    const cv = document.createElement('canvas');
    cv.width = 256;
    cv.height = 128;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#FF6E1A';
    ctx.fillRect(0, 0, 256, 128);
    // Subtle pebble speckles
    for (let i = 0; i < 650; i++) {
      ctx.fillStyle = i % 2 === 0 ? 'rgba(255, 220, 160, 0.16)' : 'rgba(120, 35, 0, 0.14)';
      ctx.fillRect(Math.random() * 256, Math.random() * 128, 2, 2);
    }
    // Crisp dark seams
    ctx.strokeStyle = '#1E1720';
    ctx.lineWidth = 6;
    ctx.beginPath();
    ctx.moveTo(0, 64);
    ctx.lineTo(256, 64);
    ctx.moveTo(64, 0);
    ctx.lineTo(64, 128);
    ctx.moveTo(192, 0);
    ctx.lineTo(192, 128);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, 64, 42, -Math.PI * 0.5, Math.PI * 0.5);
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(256, 64, 42, Math.PI * 0.5, Math.PI * 1.5);
    ctx.stroke();

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;

    this.mesh = new THREE.Mesh(
      new THREE.SphereGeometry(TUNING.BALL_RADIUS, 18, 14),
      new THREE.MeshStandardMaterial({
        map: tex,
        roughness: 0.48,
        metalness: 0.05,
        emissive: new THREE.Color(0x000000),
        emissiveIntensity: 0,
      })
    );
    this.mesh.castShadow = true;
    scene.add(this.mesh);

    // Always-visible ground shadow circle right below the ball
    const shGeo = new THREE.CircleGeometry(TUNING.BALL_RADIUS * 1.15, 16);
    shGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x0B253B,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    this.shadow = new THREE.Mesh(shGeo, this.shadowMat);
    this.shadow.position.y = 0.05;
    scene.add(this.shadow);

    // Post-steal / post-catch steal shield shimmer ring around ball
    const shieldGeo = new THREE.TorusGeometry(TUNING.BALL_RADIUS * 1.48, 0.055, 8, 22);
    this.shieldMat = new THREE.MeshBasicMaterial({
      color: COLORS.SHIELD_CYAN,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.shieldRing = new THREE.Mesh(shieldGeo, this.shieldMat);
    scene.add(this.shieldRing);

    // Subtle On-Fire glow shell around ball
    this.fireMat = new THREE.MeshBasicMaterial({
      color: COLORS.FIRE_ORANGE,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    this.fireAura = new THREE.Mesh(new THREE.SphereGeometry(TUNING.BALL_RADIUS * 1.38, 12, 10), this.fireMat);
    scene.add(this.fireAura);

    this._handPos = new THREE.Vector3();
    this.reset();
  }

  reset() {
    this.x = 0;
    this.y = 2.6;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.owner = null;
    this.lastOwner = null;
    this.lastTeamId = -1;
    this.state = 'loose'; // 'held' | 'shot' | 'pass' | 'alley_oop' | 'loose' | 'scored'

    // Deterministic 3D arc data
    this.arcT = 0;
    this.arcDur = 0.8;
    this.arcStartX = 0;
    this.arcStartY = 0;
    this.arcStartZ = 0;
    this.arcEndX = 0;
    this.arcEndY = 0;
    this.arcEndZ = 0;
    this.arcApexY = 7;
    this.shotMeta = null;     // { shooter, teamId, hoopSide, isThree, willMake, isSwish, rimOffset }
    this.passTarget = null;   // PlayerEntity receiver
    this.fireActive = false;
    this.scoredTimer = 0;
    this.bounceIgnoreRim = 0;
    this.fireTrailAccum = 0;
    this.dribbleTick = 0;
    this.lastDribbleLow = false;
    this.syncVisuals(0);
  }

  assignOwner(player, shieldTime = 0) {
    if (this.owner && this.owner !== player) {
      this.owner.hasBall = false;
    }
    this.owner = player;
    this.lastOwner = player;
    this.lastTeamId = player.team.id;
    player.hasBall = true;
    if (shieldTime > 0) player.shieldTimer = Math.max(player.shieldTimer, shieldTime);
    this.state = 'held';
    this.passTarget = null;
    this.shotMeta = null;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
  }

  releaseOwner() {
    if (this.owner) {
      this.owner.hasBall = false;
      this.lastOwner = this.owner;
      this.lastTeamId = this.owner.team.id;
      this.owner = null;
    }
  }

  launchShot(shooter, quality, isThree, isOnFire) {
    const hoopSide = shooter.team.attackDir;
    const hoopX = hoopSide * TUNING.HOOP_X;
    const dist = Math.hypot(hoopX - shooter.x, shooter.z);

    this.releaseOwner();
    this.state = 'shot';
    this.arcT = 0;
    this.arcDur = isThree
      ? TUNING.SHOT_FLIGHT_TIME_3PT
      : Math.max(0.62, Math.min(0.88, TUNING.SHOT_FLIGHT_TIME_2PT * (0.72 + dist / 16)));
    this.arcStartX = shooter.x + shooter.facingX * 0.45;
    this.arcStartY = shooter.y + 2.5;
    this.arcStartZ = shooter.z + shooter.facingZ * 0.45;
    this.x = this.arcStartX;
    this.y = this.arcStartY;
    this.z = this.arcStartZ;

    // Determine deterministic make vs rim miss for live rebound!
    let willMake = false;
    let isSwish = false;
    let rimOffset = 0;
    let rimOffsetZ = 0;

    if (quality === 'perfect') {
      willMake = true;
      isSwish = true;
      rimOffset = 0;
    } else if (quality === 'good') {
      willMake = Math.random() < (isOnFire ? 0.72 : (isThree ? 0.42 : 0.62));
      isSwish = willMake && Math.random() < 0.35;
      rimOffset = willMake ? 0 : (Math.random() < 0.5 ? -0.58 : 0.58) * hoopSide;
      rimOffsetZ = willMake ? 0 : (Math.random() - 0.5) * 0.5;
    } else {
      willMake = Math.random() < (isOnFire ? 0.22 : 0.12);
      isSwish = false;
      rimOffset = quality === 'early' ? -0.68 * hoopSide : 0.68 * hoopSide;
      rimOffsetZ = (Math.random() - 0.5) * 0.7;
    }

    this.arcEndX = hoopX + rimOffset;
    this.arcEndY = TUNING.RIM_Y + 0.08;
    this.arcEndZ = rimOffsetZ;
    const apexExtra = isThree ? TUNING.SHOT_APEX_EXTRA_3PT : TUNING.SHOT_APEX_EXTRA_2PT;
    this.arcApexY = Math.max(this.arcStartY, TUNING.RIM_Y) + apexExtra;
    this.fireActive = isOnFire;

    this.shotMeta = {
      shooter,
      teamId: shooter.team.id,
      hoopSide,
      isThree,
      willMake,
      isSwish,
      rimOffset,
      rimOffsetZ,
      isDunk: false,
      isAlleyOop: false,
    };
    return this.shotMeta;
  }

  launchPass(passer, receiver, isAlleyOop = false) {
    this.releaseOwner();
    this.state = isAlleyOop ? 'alley_oop' : 'pass';
    this.passTarget = receiver;
    this.arcT = 0;
    this.arcStartX = passer.x + passer.facingX * 0.55;
    this.arcStartY = passer.y + 1.95;
    this.arcStartZ = passer.z + passer.facingZ * 0.55;
    this.x = this.arcStartX;
    this.y = this.arcStartY;
    this.z = this.arcStartZ;

    if (isAlleyOop) {
      const hoopSide = passer.team.attackDir;
      const rimX = hoopSide * TUNING.HOOP_X;
      this.arcDur = TUNING.ALLEY_OOP_LOB_TIME;
      this.arcEndX = rimX - hoopSide * 1.15;
      this.arcEndY = TUNING.RIM_Y + 1.15;
      this.arcEndZ = 0;
      this.arcApexY = TUNING.RIM_Y + 2.9;
    } else {
      const dist = Math.hypot(receiver.x - passer.x, receiver.z - passer.z);
      this.arcDur = Math.max(0.22, Math.min(0.46, TUNING.PASS_TIME * (0.65 + dist / 16)));
      this.arcEndX = receiver.x;
      this.arcEndY = receiver.y + 1.8;
      this.arcEndZ = receiver.z;
      this.arcApexY = Math.max(this.arcStartY, this.arcEndY) + TUNING.PASS_ARC;
    }
  }

  swatLoose(vx, vy, vz = 0) {
    this.releaseOwner();
    this.state = 'loose';
    this.passTarget = null;
    this.shotMeta = null;
    this.vx = vx;
    this.vy = vy;
    this.vz = vz;
    this.bounceIgnoreRim = 0.25;
  }

  dropThroughNet(hoopSide) {
    this.releaseOwner();
    this.state = 'scored';
    this.x = hoopSide * TUNING.HOOP_X;
    this.y = TUNING.RIM_Y - 0.15;
    this.z = 0;
    this.vx = -hoopSide * 0.45;
    this.vy = -3.8;
    this.vz = (Math.random() - 0.5) * 0.4;
    this.scoredTimer = 0.35;
    this.shotMeta = null;
  }

  // Returns true if shot is currently descending (for Goaltending rule)
  isDescendingShot() {
    if (this.state !== 'shot') return false;
    return this.arcT / this.arcDur > 0.52;
  }

  isShotActive() {
    return this.state === 'shot' || this.state === 'alley_oop';
  }

  // Quadratic bezier evaluation for crisp, deterministic 3D parabolic flight
  _evalArc(t) {
    const u = Math.max(0, Math.min(1, t));
    const px = this.arcStartX + (this.arcEndX - this.arcStartX) * u;
    const pz = this.arcStartZ + (this.arcEndZ - this.arcStartZ) * u;
    const y0 = this.arcStartY;
    const y2 = this.arcEndY;
    const cy = 2 * this.arcApexY - 0.5 * (y0 + y2);
    const inv = 1 - u;
    const py = inv * inv * y0 + 2 * inv * u * cy + u * u * y2;
    return { x: px, y: py, z: pz };
  }

  update(dt, time, callbacks) {
    if (this.bounceIgnoreRim > 0) this.bounceIgnoreRim -= dt;

    if (this.state === 'held' && this.owner) {
      const p = this.owner;
      if (p.dunking || p.dunkHangTimer > 0) {
        this.x = p.x + p.facingX * 0.55;
        this.y = p.y + 3.05;
        this.z = p.z + p.facingZ * 0.55;
      } else if (p.chargingShot || p.shotJustReleased > 0) {
        this.x = p.x + p.facingX * 0.4;
        this.y = p.y + 2.55;
        this.z = p.z + p.facingZ * 0.4;
      } else if (!p.grounded) {
        this.x = p.x + p.facingX * 0.58;
        this.y = p.y + 1.9;
        this.z = p.z + p.facingZ * 0.58;
      } else {
        // Grounded dribble bounce synced with character dribble hand
        p.getHandWorldPos(this._handPos);
        const s = Math.sin(p.dribblePhase);
        const bounceH = (s * 0.5 + 0.5) * (this._handPos.y - TUNING.BALL_RADIUS);
        this.x = this._handPos.x;
        this.y = TUNING.BALL_RADIUS + bounceH;
        this.z = this._handPos.z;
        const isLow = s < -0.78;
        if (isLow && !this.lastDribbleLow && callbacks.onDribble) {
          callbacks.onDribble(this.x, 0.08, this.z);
        }
        this.lastDribbleLow = isLow;
      }
      this.mesh.rotation.z -= p.vx * dt * 1.4;
      this.mesh.rotation.x += p.vz * dt * 1.4;
    } else if (this.state === 'shot') {
      const prevX = this.x;
      const prevY = this.y;
      const prevZ = this.z;
      this.arcT += dt;
      const u = this.arcT / this.arcDur;
      const pt = this._evalArc(u);
      this.x = pt.x;
      this.y = pt.y;
      this.z = pt.z;
      this.vx = dt > 0 ? (this.x - prevX) / dt : 0;
      this.vy = dt > 0 ? (this.y - prevY) / dt : 0;
      this.vz = dt > 0 ? (this.z - prevZ) / dt : 0;
      this.mesh.rotation.z -= this.shotMeta.hoopSide * dt * 11;

      if (u >= 1) {
        const meta = this.shotMeta;
        if (callbacks.onShotArrive) callbacks.onShotArrive(meta);
      }
    } else if (this.state === 'pass') {
      this.arcT += dt;
      if (this.passTarget) {
        this.arcEndX = this.passTarget.x;
        this.arcEndY = this.passTarget.y + 1.85;
        this.arcEndZ = this.passTarget.z;
      }
      const u = this.arcT / this.arcDur;
      const pt = this._evalArc(u);
      this.x = pt.x;
      this.y = pt.y;
      this.z = pt.z;
      this.mesh.rotation.z += dt * 14;
      if (u >= 1) {
        const rec = this.passTarget;
        this.passTarget = null;
        if (callbacks.onPassArrive) callbacks.onPassArrive(rec);
      }
    } else if (this.state === 'alley_oop') {
      this.arcT += dt;
      const u = this.arcT / this.arcDur;
      const pt = this._evalArc(u);
      this.x = pt.x;
      this.y = pt.y;
      this.z = pt.z;
      this.mesh.rotation.z += dt * 12;
      if (u >= 0.92) {
        const rec = this.passTarget;
        this.passTarget = null;
        if (callbacks.onAlleyOopArrive) callbacks.onAlleyOopArrive(rec);
      }
    } else if (this.state === 'loose' || this.state === 'scored') {
      if (this.scoredTimer > 0) this.scoredTimer -= dt;
      this.vy -= TUNING.BALL_GRAVITY * dt;
      this.x += this.vx * dt;
      this.y += this.vy * dt;
      this.z += this.vz * dt;

      // Floor bounce
      if (this.y < TUNING.BALL_RADIUS) {
        this.y = TUNING.BALL_RADIUS;
        if (Math.abs(this.vy) > 1.8) {
          this.vy = -this.vy * TUNING.BALL_RESTITUTION;
          this.vx *= TUNING.BALL_FRICTION;
          this.vz *= TUNING.BALL_FRICTION;
          if (callbacks.onBounce) callbacks.onBounce(this.x, this.z, Math.abs(this.vy));
        } else {
          this.vy = 0;
          const fric = Math.pow(TUNING.BALL_FRICTION, dt * 6);
          this.vx *= fric;
          this.vz *= fric;
        }
      }

      // Soft court walls keep ball in play across both X and Z
      const maxX = TUNING.COURT_HALF_W - TUNING.BALL_RADIUS - 0.1;
      const maxZ = TUNING.PLAY_HALF_D + 0.35;
      if (this.x < -maxX) {
        this.x = -maxX;
        this.vx = Math.abs(this.vx) * 0.72;
      } else if (this.x > maxX) {
        this.x = maxX;
        this.vx = -Math.abs(this.vx) * 0.72;
      }
      if (this.z < -maxZ) {
        this.z = -maxZ;
        this.vz = Math.abs(this.vz) * 0.72;
      } else if (this.z > maxZ) {
        this.z = maxZ;
        this.vz = -Math.abs(this.vz) * 0.72;
      }

      // Backboard collision on loose balls
      if (
        this.bounceIgnoreRim <= 0 &&
        Math.abs(this.z) <= TUNING.BACKBOARD_D * 0.55 &&
        this.y >= TUNING.BACKBOARD_BOTTOM_Y &&
        this.y <= TUNING.BACKBOARD_BOTTOM_Y + TUNING.BACKBOARD_H + 0.3
      ) {
        for (const side of [-1, 1]) {
          const faceX = side * (TUNING.BACKBOARD_X - TUNING.BACKBOARD_W / 2);
          if (Math.abs(this.x - faceX) < TUNING.BALL_RADIUS + 0.08 && Math.sign(this.vx) === side) {
            this.x = faceX - side * (TUNING.BALL_RADIUS + 0.08);
            this.vx = -this.vx * 0.65;
            if (callbacks.onBackboard) callbacks.onBackboard(side);
          }
        }
      }

      this.mesh.rotation.z -= this.vx * dt * 1.9;
      this.mesh.rotation.x += this.vz * dt * 1.9;
    }

    // Fire trail cubes when On Fire!
    if (this.fireActive && callbacks.onFireTrail) {
      const rate = this.state === 'held' ? 0.065 : 0.025;
      this.fireTrailAccum += dt;
      if (this.fireTrailAccum >= rate) {
        this.fireTrailAccum = 0;
        callbacks.onFireTrail(this.x, this.y, this.z);
      }
    }

    this.syncVisuals(time);
  }

  syncVisuals(time) {
    this.mesh.position.set(this.x, this.y, this.z);

    // Always-visible crisp shadow circle directly underneath the ball
    const shScale = Math.max(0.42, 1.15 - this.y * 0.09);
    this.shadow.position.set(this.x, 0.05, this.z);
    this.shadow.scale.setScalar(shScale);
    this.shadowMat.opacity = Math.max(0.18, 0.45 - this.y * 0.032);

    // Steal shield shimmer ring when carrier has immunity
    const shielded = this.owner && this.owner.shieldTimer > 0;
    if (shielded) {
      this.shieldRing.position.set(this.x, this.y, this.z);
      this.shieldRing.rotation.y = time * 5.2;
      this.shieldRing.rotation.x = Math.sin(time * 4) * 0.5;
      this.shieldMat.opacity = 0.55 + Math.sin(time * 18) * 0.2;
    } else {
      this.shieldMat.opacity = 0;
    }

    // On-Fire glow shell
    if (this.fireActive) {
      this.fireAura.position.set(this.x, this.y, this.z);
      const pulse = 1 + Math.sin(time * 22) * 0.12;
      this.fireAura.scale.setScalar(pulse);
      this.fireMat.opacity = 0.34;
      this.mesh.material.emissive.setHex(COLORS.FIRE_ORANGE);
      this.mesh.material.emissiveIntensity = 0.28 + Math.sin(time * 16) * 0.08;
    } else {
      this.fireMat.opacity = 0;
      this.mesh.material.emissive.setHex(0x000000);
      this.mesh.material.emissiveIntensity = 0;
    }
  }
}
