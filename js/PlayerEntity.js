// Reuses the existing procedural voxel animal characters from window.VoxelShared
// (Fox, Penguin, Duck, Turtle) with skinned bones, facial expressions, blinking,
// team headbands/rings, lively basketball animations, and tight 2.5D X/Y physics.

import { TUNING, COLORS } from './tuning.js';

export class PlayerEntity {
  constructor(THREE, scene, opts) {
    this.THREE = THREE;
    this.scene = scene;
    this.id = opts.id;
    this.team = opts.team;           // TEAMS.BLUE or TEAMS.CORAL
    this.animalIndex = opts.animalIndex;
    this.isHuman = Boolean(opts.isHuman);
    this.isTeammateSlot = opts.slot === 'partner';
    this.role = opts.slot;           // 'lead' or 'partner'

    const VS = window.VoxelShared;
    this.VS = VS;
    const animal = VS.ANIMALS[this.animalIndex];
    this.name = animal.name;
    this.defaultExpr = animal.expr || 'happy';

    // Build exact character geometry & skinned skeleton from voxel-shared.js.
    // Keep root at scale (1,1,1) during bind() so boneInverses stay unscaled,
    // and attach SkinnedMesh directly to scene (matching goal-rush.html) so
    // root.scale (CHAR_SCALE + squash/stretch) applies identically to body and head children.
    const parts = VS.buildRig(animal.make, animal.pal);
    this.root = new THREE.Group();
    this.root.rotation.order = 'YXZ';
    scene.add(this.root);

    this.bones = {};
    VS.PART_NAMES.forEach((n) => {
      this.bones[n] = new THREE.Bone();
    });
    VS.PART_NAMES.forEach((n) => {
      const par = VS.PARENT[n];
      const pv = VS.PIVOT[n];
      if (par) {
        const pp = VS.PIVOT[par];
        this.bones[n].position.set(pv[0] - pp[0], pv[1] - pp[1], pv[2] - pp[2]);
        this.bones[par].add(this.bones[n]);
      } else {
        this.bones[n].position.set(pv[0], pv[1], pv[2]);
        this.root.add(this.bones[n]);
      }
      this.bones[n].userData.base = this.bones[n].position.clone();
    });

    this.root.updateMatrixWorld(true);
    const geo = this._buildSkinnedGeo(parts, this.animalIndex * 97);
    const skinMat = new THREE.MeshLambertMaterial({ vertexColors: true, skinning: true });
    this.mesh = new THREE.SkinnedMesh(geo, skinMat);
    this.mesh.frustumCulled = false;
    this.mesh.castShadow = true;
    const skel = new THREE.Skeleton(VS.PART_NAMES.map((n) => this.bones[n]));
    this.mesh.bind(skel);
    scene.add(this.mesh);

    // Facial expression meshes (eyes/mouth/blush) directly from voxel-shared.js
    const faceMat = new THREE.MeshLambertMaterial({ vertexColors: true });
    const f0 = Object.assign({ ey: 14, my: 10, ez: 3, mz: 3 }, animal.face || {});
    this.exprMeshes = {};
    this.blinkMeshes = {};
    VS.EXPRS.forEach((e) => {
      const mPx = VS.mouthFor(e, f0.my);
      const fxPx = VS.fxFor(e, f0.ey, f0.my);
      const layers = [{ px: VS.eyesFor(e, f0.ey), z: f0.ez }, { px: mPx, z: f0.mz }];
      if (fxPx.length) layers.push({ px: fxPx, z: 3 });
      const em = new THREE.Mesh(this._buildExprGeo(layers), faceMat);
      em.visible = false;
      this.bones.head.add(em);
      this.exprMeshes[e] = em;
      if (VS.BLINKS[e]) {
        const blayers = [{ px: VS.eyesFor('blink', f0.ey), z: f0.ez }, { px: mPx, z: f0.mz }];
        if (fxPx.length) blayers.push({ px: fxPx, z: 3 });
        const bm = new THREE.Mesh(this._buildExprGeo(blayers), faceMat);
        bm.visible = false;
        this.bones.head.add(bm);
        this.blinkMeshes[e] = bm;
      }
    });

    // Subtle team-colored voxel headband (keeps character silhouettes unmistakable!)
    const bandMat = new THREE.MeshLambertMaterial({ color: this.team.bandColor });
    const band = new THREE.Mesh(new THREE.BoxGeometry(8.5, 0.95, 6.7), bandMat);
    band.position.set(0, 6.25, -0.5);
    this.bones.head.add(band);

    // Grounded contact shadow disc + team selection ring
    const shGeo = new THREE.CircleGeometry(0.95, 16);
    shGeo.rotateX(-Math.PI / 2);
    this.shadowMat = new THREE.MeshBasicMaterial({
      color: 0x113B57,
      transparent: true,
      opacity: 0.34,
      depthWrite: false,
    });
    this.shadowMesh = new THREE.Mesh(shGeo, this.shadowMat);
    this.shadowMesh.position.y = 0.03;
    scene.add(this.shadowMesh);

    const ringGeo = new THREE.RingGeometry(0.92, 1.24, 24);
    ringGeo.rotateX(-Math.PI / 2);
    this.ringMat = new THREE.MeshBasicMaterial({
      color: this.team.color,
      transparent: true,
      opacity: 0.72,
      depthWrite: false,
    });
    this.ringMesh = new THREE.Mesh(ringGeo, this.ringMat);
    this.ringMesh.position.y = 0.04;
    scene.add(this.ringMesh);

    // Active player gold halo chevron (floating gently above head)
    const chevMat = new THREE.MeshBasicMaterial({ color: 0xFFD426, side: THREE.DoubleSide });
    const chevGeo = new THREE.ConeGeometry(0.32, 0.52, 4);
    chevGeo.rotateX(Math.PI);
    this.activeChevron = new THREE.Mesh(chevGeo, chevMat);
    this.activeChevron.visible = false;
    scene.add(this.activeChevron);

    // Rig animation state
    this.rigAnim = VS.createRigAnim(Math.random() * 6.28);
    this.poseTarget = VS.defaultPoseTarget();
    this.currentExpr = null;
    this.blinkTimer = 1.6 + Math.random() * 2.5;
    this.blinking = 0;

    // Gameplay / Physics state (full 3D court: X length, Y height, Z depth)
    this.x = 0;
    this.y = 0;
    this.z = 0;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.facingX = this.team.attackDir; // Unit facing vector (X, Z)
    this.facingZ = 0;
    this.facing = this.team.attackDir;  // Backwards-friendly horizontal sign
    this.yaw = this.team.attackDir >= 0 ? Math.PI / 2 : -Math.PI / 2;
    this.grounded = true;
    this.hasBall = false;

    // Action states & timers
    this.chargingShot = false;
    this.shotMeter = 0;
    this.shotContested = false;
    this.shotJustReleased = 0;

    this.dunking = false;
    this.dunkTime = 0;
    this.dunkStartX = 0;
    this.dunkStartY = 0;
    this.dunkStartZ = 0;
    this.dunkTargetX = 0;
    this.dunkTargetY = 0;
    this.dunkTargetZ = 0;
    this.dunkIsAlleyOop = false;
    this.dunkHangTimer = 0;

    this.lunging = false;
    this.lungeTimer = 0;
    this.lungeDirX = 1;
    this.lungeDirZ = 0;
    this.lungeHitChecked = false;
    this.lungeEndedWhiff = false;
    this.stealCooldown = 0;
    this.whiffTimer = 0;

    this.shieldTimer = 0;     // Post-steal / post-catch steal immunity
    this.stunTimer = 0;       // Stunned after getting stolen or blocked
    this.boostTimer = 0;      // Brief speed boost after steal
    this.pickupCooldown = 0;  // Prevents instant re-grab right after block
    this.blockCooldown = 0;
    this.blockActive = false;
    this.celebrateTimer = 0;
    this.squash = 1;
    this.dribblePhase = Math.random() * 6.28;
    this.lastDribbleSin = 0;

    // AI memory
    this.aiTimer = 0;
    this.aiStealCooldown = 1.4 + Math.random() * 1.4;
    this.aiIntent = 'idle';
    this.aiTargetX = 0;
    this.aiHoldTime = 0;
    this.aiPassRequest = false;

    this.setFace(this.defaultExpr, false);
    this.syncVisuals(0);
  }

  _pushBox(P, N, C, I, ox, oy, oz, sx, sy, sz, r, g, b, mask, SI, SW, boneIdx) {
    const FACES = this.VS.VOXEL_FACES;
    for (let f = 0; f < 6; f++) {
      if (mask !== undefined && !(mask & (1 << f))) continue;
      const fc = FACES[f];
      const base = P.length / 3;
      for (let k = 0; k < 4; k++) {
        const vv = fc.v[k];
        P.push(ox + vv[0] * sx, oy + vv[1] * sy, oz + vv[2] * sz);
        N.push(fc.n[0], fc.n[1], fc.n[2]);
        C.push(r, g, b);
        if (SI) {
          SI.push(boneIdx, 0, 0, 0);
          SW.push(1, 0, 0, 0);
        }
      }
      I.push(base, base + 1, base + 2, base, base + 2, base + 3);
    }
  }

  _buildSkinnedGeo(parts, seed) {
    const VS = this.VS;
    const COL = new this.THREE.Color();
    const P = [], N = [], C = [], I = [], SI = [], SW = [];
    VS.PART_NAMES.forEach((name, bIdx) => {
      const cells = parts[name];
      if (!cells) return;
      cells.forEach((colHex, key) => {
        const [x, y, z] = key.split(',').map(Number);
        let mask = 0;
        for (let f = 0; f < 6; f++) {
          const d = VS.VOXEL_FACES[f].d;
          if (!cells.has(`${x + d[0]},${y + d[1]},${z + d[2]}`)) mask |= 1 << f;
        }
        if (!mask) return;
        COL.setHex(colHex).multiplyScalar(0.93 + VS.hash3(x + seed, y, z) * 0.1);
        this._pushBox(P, N, C, I, x, y, z, 1, 1, 1, COL.r, COL.g, COL.b, mask, SI, SW, bIdx);
      });
    });
    return VS.buildGeo(this.THREE, P, N, C, I, SI, SW);
  }

  _buildExprGeo(layers) {
    const VS = this.VS;
    const COL = new this.THREE.Color();
    const pv = VS.PIVOT.head;
    const P = [], N = [], C = [], I = [];
    const mask = 0b011111;
    layers.forEach(({ px, z }) => {
      px.forEach(([x, y, c]) => {
        COL.setHex(c);
        this._pushBox(P, N, C, I, x - pv[0], y - pv[1], z + 1 - pv[2], 1, 1, 0.28, COL.r, COL.g, COL.b, mask);
      });
    });
    return VS.buildGeo(this.THREE, P, N, C, I);
  }

  setFace(e, blink = false) {
    const target = this.exprMeshes[e] ? e : this.defaultExpr;
    if (this.currentExpr && this.currentExpr !== target) {
      this.exprMeshes[this.currentExpr].visible = false;
      if (this.blinkMeshes[this.currentExpr]) this.blinkMeshes[this.currentExpr].visible = false;
    }
    this.currentExpr = target;
    const canBlink = blink && Boolean(this.blinkMeshes[target]);
    this.exprMeshes[target].visible = !canBlink;
    if (this.blinkMeshes[target]) this.blinkMeshes[target].visible = canBlink;
  }

  resetForPosition(x, z, facingX = 1, facingZ = 0) {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.vx = 0;
    this.vy = 0;
    this.vz = 0;
    this.setFacing(facingX, facingZ);
    this.yaw = Math.atan2(this.facingX, this.facingZ);
    this.grounded = true;
    this.chargingShot = false;
    this.shotMeter = 0;
    this.shotJustReleased = 0;
    this.dunking = false;
    this.dunkHangTimer = 0;
    this.lunging = false;
    this.lungeTimer = 0;
    this.lungeEndedWhiff = false;
    this.whiffTimer = 0;
    this.stunTimer = 0;
    this.boostTimer = 0;
    this.pickupCooldown = 0;
    this.blockActive = false;
    this.celebrateTimer = 0;
    this.squash = 1;
    this.aiPassRequest = false;
    this.syncVisuals(0);
  }

  setFacing(fx, fz = 0) {
    const len = Math.hypot(fx, fz);
    if (len > 0.001) {
      this.facingX = fx / len;
      this.facingZ = fz / len;
      if (Math.abs(this.facingX) > 0.08) this.facing = this.facingX >= 0 ? 1 : -1;
    }
  }

  inOpponentDunkZone() {
    const hoopX = this.team.attackDir * TUNING.HOOP_X;
    const dist = (hoopX - this.x) * this.team.attackDir;
    return dist >= -0.8 && dist <= TUNING.DUNK_ZONE_WIDTH && Math.abs(this.z) <= TUNING.DUNK_ZONE_HALF_D;
  }

  isBeyondThreePt() {
    const hoopX = this.team.attackDir * TUNING.HOOP_X;
    // Matches the painted elliptical 3PT arc on the floor (rx = THREE_PT_DIST, rz = THREE_PT_DIST * 0.62)
    const nx = (this.x - hoopX) / TUNING.THREE_PT_DIST;
    const nz = this.z / (TUNING.THREE_PT_DIST * 0.62);
    return nx * nx + nz * nz >= 1.0;
  }

  getHandWorldPos(out) {
    out.set(
      this.x + this.facingX * 0.68,
      this.y + TUNING.PLAYER_HAND_Y,
      this.z + this.facingZ * 0.68
    );
    return out;
  }

  updateTimers(dt) {
    if (this.stealCooldown > 0) this.stealCooldown = Math.max(0, this.stealCooldown - dt);
    if (this.aiStealCooldown > 0) this.aiStealCooldown = Math.max(0, this.aiStealCooldown - dt);
    if (this.whiffTimer > 0) this.whiffTimer = Math.max(0, this.whiffTimer - dt);
    if (this.shieldTimer > 0) this.shieldTimer = Math.max(0, this.shieldTimer - dt);
    if (this.stunTimer > 0) this.stunTimer = Math.max(0, this.stunTimer - dt);
    if (this.boostTimer > 0) this.boostTimer = Math.max(0, this.boostTimer - dt);
    if (this.pickupCooldown > 0) this.pickupCooldown = Math.max(0, this.pickupCooldown - dt);
    if (this.blockCooldown > 0) this.blockCooldown = Math.max(0, this.blockCooldown - dt);
    if (this.shotJustReleased > 0) this.shotJustReleased = Math.max(0, this.shotJustReleased - dt);
    if (this.celebrateTimer > 0) this.celebrateTimer = Math.max(0, this.celebrateTimer - dt);

    // Smooth squash recovery
    this.squash += (1 - this.squash) * Math.min(1, dt * 14);
  }

  applyMoveInput(moveX, moveZ, dt, isTeamOnFire) {
    if (this.dunking || this.lunging || this.stunTimer > 0) return;

    let mag = Math.hypot(moveX, moveZ);
    let ix = moveX;
    let iz = moveZ;
    if (mag > 1) {
      ix /= mag;
      iz /= mag;
      mag = 1;
    }

    let speedMult = 1.0;
    if (this.hasBall) speedMult *= TUNING.CARRIER_SPEED_MULT;
    if (isTeamOnFire) speedMult *= TUNING.FIRE_SPEED_MULT;
    if (this.boostTimer > 0) speedMult *= 1.24;
    if (this.whiffTimer > 0) speedMult *= 0.35;
    if (this.chargingShot) speedMult *= 0.25;

    const maxSpeed = TUNING.MOVE_SPEED * speedMult;
    const tvx = ix * maxSpeed;
    const tvz = iz * maxSpeed;
    const accel = this.grounded
      ? (mag > 0.08 ? TUNING.ACCEL_GROUND : TUNING.DECEL_GROUND)
      : TUNING.ACCEL_AIR;

    const dvx = tvx - this.vx;
    const dvz = tvz - this.vz;
    const dvLen = Math.hypot(dvx, dvz);
    const maxStep = accel * dt;
    if (dvLen <= maxStep) {
      this.vx = tvx;
      this.vz = tvz;
    } else if (dvLen > 0.0001) {
      this.vx += (dvx / dvLen) * maxStep;
      this.vz += (dvz / dvLen) * maxStep;
    }

    if (mag > 0.12 && !this.chargingShot) {
      this.setFacing(ix, iz);
    }
  }

  jump(vel = TUNING.JUMP_VEL) {
    if (!this.grounded || this.dunking || this.stunTimer > 0 || this.whiffTimer > 0) return false;
    this.vy = vel;
    this.grounded = false;
    this.squash = 1.24;
    return true;
  }

  startLunge(dirX, dirZ) {
    if (this.lunging || this.dunking || this.stunTimer > 0 || this.whiffTimer > 0) return false;
    const cd = this.isHuman ? this.stealCooldown : this.aiStealCooldown;
    if (cd > 0) return false;
    let dx = dirX;
    let dz = dirZ;
    const len = Math.hypot(dx, dz);
    if (len < 0.12) {
      dx = this.facingX;
      dz = this.facingZ;
    } else {
      dx /= len;
      dz /= len;
    }
    this.lunging = true;
    this.lungeTimer = TUNING.STEAL_LUNGE_TIME;
    this.lungeDirX = dx;
    this.lungeDirZ = dz;
    this.setFacing(dx, dz);
    this.lungeHitChecked = false;
    this.lungeEndedWhiff = false;
    this.vx = dx * TUNING.STEAL_LUNGE_SPEED;
    this.vz = dz * TUNING.STEAL_LUNGE_SPEED;
    this.squash = 0.88;
    if (this.isHuman) {
      this.stealCooldown = TUNING.STEAL_COOLDOWN;
    } else {
      this.aiStealCooldown =
        TUNING.AI_STEAL_COOLDOWN_MIN +
        Math.random() * (TUNING.AI_STEAL_COOLDOWN_MAX - TUNING.AI_STEAL_COOLDOWN_MIN);
    }
    return true;
  }

  integratePhysics(dt, onLand) {
    // Dunk hang on rim
    if (this.dunkHangTimer > 0) {
      this.dunkHangTimer -= dt;
      this.vx = 0;
      this.vy = 0;
      this.vz = 0;
      if (this.dunkHangTimer <= 0) {
        this.vy = -1.5;
      }
      return;
    }

    // Active dunk arc is controlled by GameEngine
    if (this.dunking) return;

    // Lunge deceleration
    if (this.lunging) {
      this.lungeTimer -= dt;
      const damp = Math.pow(0.92, dt * 60);
      this.vx *= damp;
      this.vz *= damp;
      if (this.lungeTimer <= 0) {
        this.lunging = false;
        if (!this.lungeHitChecked) {
          this.lungeEndedWhiff = true;
        }
      }
    }

    // Integrate X & Z inside court bounds
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    const limitX = TUNING.COURT_HALF_W - 0.85;
    const limitZ = TUNING.PLAY_HALF_D;
    if (this.x < -limitX) {
      this.x = -limitX;
      if (this.vx < 0) this.vx = 0;
    } else if (this.x > limitX) {
      this.x = limitX;
      if (this.vx > 0) this.vx = 0;
    }
    if (this.z < -limitZ) {
      this.z = -limitZ;
      if (this.vz < 0) this.vz = 0;
    } else if (this.z > limitZ) {
      this.z = limitZ;
      if (this.vz > 0) this.vz = 0;
    }

    // Integrate Y
    const wasAir = !this.grounded;
    if (!this.grounded || this.vy > 0) {
      this.vy -= TUNING.GRAVITY * dt;
      this.y += this.vy * dt;
      if (this.y <= 0) {
        this.y = 0;
        this.vy = 0;
        this.grounded = true;
        this.blockActive = false;
        if (wasAir) {
          this.squash = 0.78;
          if (onLand) onLand(this);
        }
      }
    }

    // Active block hitbox window on defense (airborne near peak)
    this.blockActive = !this.hasBall && !this.grounded && this.y >= TUNING.BLOCK_MIN_Y && this.vy > -6.5;
  }

  animate(dt, time, isTeamOnFire) {
    const VS = this.VS;
    const out = this.poseTarget;
    // Reset default target baseline
    Object.assign(out, VS.defaultPoseTarget());

    const absSpd = Math.hypot(this.vx, this.vz);
    let expr = this.defaultExpr;

    if (this.stunTimer > 0) {
      VS.poseStun(this.rigAnim, out, time);
      expr = 'dizzy';
    } else if (this.celebrateTimer > 0) {
      VS.poseWin(this.rigAnim, out, time);
      expr = 'happy';
    } else if (this.dunking || this.dunkHangTimer > 0) {
      // Heroic slam pose: arms raised high, legs tucked!
      out.armL_x = -2.45;
      out.armR_x = -2.65;
      out.armL_z = 0.3;
      out.armR_z = 0.3;
      out.legL_x = -0.55;
      out.legR_x = 0.45;
      out.lean = 0.22;
      out.headPitch = -0.25;
      expr = 'fierce';
    } else if (this.lunging) {
      // Reaching forward for steal!
      out.lean = 0.52;
      out.armL_x = -1.65;
      out.armR_x = -1.45;
      out.armL_z = 0.22;
      out.armR_z = 0.22;
      out.legL_x = -0.7;
      out.legR_x = 0.85;
      expr = 'fierce';
    } else if (this.whiffTimer > 0) {
      // Stumble recovery
      out.lean = 0.4 + Math.sin(time * 18) * 0.14;
      out.bodyRoll = Math.sin(time * 16) * 0.18;
      out.armL_z = 1.65;
      out.armR_z = 1.65;
      expr = 'surprised';
    } else if (this.chargingShot || this.shotJustReleased > 0) {
      // High jump-shot form
      out.armR_x = this.chargingShot ? -2.25 : -2.6;
      out.armL_x = -2.05;
      out.armL_z = 0.25;
      out.armR_z = 0.25;
      out.legL_x = 0.18;
      out.legR_x = -0.18;
      out.lean = -0.06;
      out.headPitch = -0.2;
      expr = 'fierce';
    } else if (!this.grounded) {
      // Airborne block / rebound jump pose
      const blockPose = !this.hasBall;
      out.armL_x = blockPose ? -2.6 : -1.4;
      out.armR_x = blockPose ? -2.6 : -1.4;
      out.armL_z = 0.35;
      out.armR_z = 0.35;
      out.legL_x = this.vy > 0 ? -0.45 : 0.3;
      out.legR_x = this.vy > 0 ? 0.35 : -0.25;
      expr = blockPose ? 'surprised' : 'happy';
    } else if (absSpd > 0.65) {
      VS.poseRun(this.rigAnim, out, time, dt, {
        spd: absSpd * 4.5,
        maxSpd: 48,
        strideBase: 7.5,
        strideScale: 0.2,
        bounceAmp: 0.85,
      });
      if (this.hasBall) {
        // Dribble arm pumping motion
        this.dribblePhase += dt * TUNING.DRIBBLE_FREQ;
        const ds = Math.sin(this.dribblePhase);
        out.armR_x = -0.95 + ds * 0.55;
        out.armR_z = 0.25;
        out.armL_x = -0.55;
        out.armL_z = 0.48;
      }
      expr = isTeamOnFire ? 'fierce' : this.defaultExpr;
    } else {
      VS.poseIdle(this.rigAnim, out, time, dt, { breathAmp: 0.18, armOut: 0.95 });
      if (this.hasBall) {
        this.dribblePhase += dt * (TUNING.DRIBBLE_FREQ * 0.82);
        const ds = Math.sin(this.dribblePhase);
        out.armR_x = -0.85 + ds * 0.55;
        out.armR_z = 0.22;
      }
      expr = isTeamOnFire ? 'fierce' : this.defaultExpr;
    }

    // Periodic blinking on neutral/default expressions
    this.blinkTimer -= dt;
    if (this.blinkTimer <= 0) {
      this.blinkTimer = 2.0 + Math.random() * 2.8;
      this.blinking = 0.14;
    }
    if (this.blinking > 0) this.blinking -= dt;
    this.setFace(expr, this.blinking > 0 && expr === this.defaultExpr);

    VS.stepRigAnim(this.rigAnim, this.bones, out, dt, 18);
    this.syncVisuals(time);
  }

  syncVisuals(time) {
    this.root.position.set(this.x, this.y, this.z);
    // Smooth 360° yaw rotation using shortest angular delta
    const targetYaw = Math.atan2(this.facingX, this.facingZ);
    const delta = Math.atan2(Math.sin(targetYaw - this.yaw), Math.cos(targetYaw - this.yaw));
    this.yaw += delta * 0.26;
    this.root.rotation.y = this.yaw;

    // Squash & stretch preserving volume
    const sy = this.squash;
    const sxz = 1 / Math.sqrt(Math.max(0.5, sy));
    this.root.scale.set(
      TUNING.CHAR_SCALE * sxz,
      TUNING.CHAR_SCALE * sy,
      TUNING.CHAR_SCALE * sxz
    );

    // Ground contact shadow shrinks with jump height
    const shScale = Math.max(0.35, 1 - this.y * 0.13);
    this.shadowMesh.position.set(this.x, 0.03, this.z);
    this.shadowMesh.scale.setScalar(shScale);
    this.shadowMat.opacity = Math.max(0.14, 0.36 - this.y * 0.05);

    // Ring under feet (highlights active human player in bright gold!)
    this.ringMesh.position.set(this.x, 0.04, this.z);
    if (this.isHuman) {
      this.ringMat.color.setHex(0xFFD426);
      this.ringMat.opacity = 0.92;
      this.ringMesh.scale.setScalar(1.12 + Math.sin(time * 7) * 0.04);
      this.activeChevron.visible = true;
      this.activeChevron.position.set(this.x, this.y + 3.55 + Math.sin(time * 7) * 0.14, this.z);
      this.activeChevron.rotation.y = time * 2.2;
    } else {
      this.ringMat.color.setHex(this.team.color);
      this.ringMat.opacity = this.hasBall ? 0.72 : 0.36;
      this.ringMesh.scale.setScalar(this.hasBall ? 1.05 : 0.92);
      this.activeChevron.visible = false;
    }
  }

  dispose() {
    this.scene.remove(this.root);
    this.scene.remove(this.mesh);
    this.scene.remove(this.shadowMesh);
    this.scene.remove(this.ringMesh);
    this.scene.remove(this.activeChevron);
  }
}
