// Lightweight pooled voxel cube particle system & impact rings + floating world callouts.

const MAX_PARTICLES = 260;

export class VFXManager {
  constructor(THREE, scene, camera, calloutLayer) {
    this.THREE = THREE;
    this.scene = scene;
    this.camera = camera;
    this.calloutLayer = calloutLayer;

    // Reusable math helpers (zero GC inside update loop)
    this._m4 = new THREE.Matrix4();
    this._pos = new THREE.Vector3();
    this._quat = new THREE.Quaternion();
    this._euler = new THREE.Euler();
    this._scl = new THREE.Vector3();
    this._col = new THREE.Color();
    this._proj = new THREE.Vector3();

    // Instanced voxel cubes
    const geo = new THREE.BoxGeometry(1, 1, 1);
    const mat = new THREE.MeshLambertMaterial({ color: 0xffffff });
    this.mesh = new THREE.InstancedMesh(geo, mat, MAX_PARTICLES);
    this.mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.mesh.frustumCulled = false;

    // Initialize instance colors once so Three.js creates instanceColor attribute
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this._m4.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, this._m4);
      this.mesh.setColorAt(i, this._col.setHex(0xffffff));
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
    scene.add(this.mesh);

    // Particle pool
    this.pool = [];
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool.push({
        active: false,
        x: 0, y: -50, z: 0,
        vx: 0, vy: 0, vz: 0,
        rx: 0, ry: 0, rz: 0,
        vrx: 0, vry: 0,
        size: 0.2,
        life: 0, maxLife: 0.5,
        gravity: 16,
        grow: 0,
        drag: 0.96,
      });
    }
    this.cursor = 0;

    // Pooled expanding impact rings (for block, dunk, steal)
    this.rings = [];
    const ringGeo = new THREE.RingGeometry(0.45, 0.72, 22);
    for (let i = 0; i < 6; i++) {
      const rm = new THREE.MeshBasicMaterial({
        color: 0xffffff,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        side: THREE.DoubleSide,
      });
      const mesh = new THREE.Mesh(ringGeo, rm);
      mesh.visible = false;
      scene.add(mesh);
      this.rings.push({ mesh, mat: rm, active: false, life: 0, maxLife: 0.35, maxScale: 3.5 });
    }
    this.ringCursor = 0;

    // Active floating DOM callouts
    this.callouts = [];
  }

  _spawn(opts) {
    const p = this.pool[this.cursor];
    this.cursor = (this.cursor + 1) % MAX_PARTICLES;
    p.active = true;
    p.x = opts.x;
    p.y = opts.y;
    p.z = opts.z !== undefined ? opts.z : 0;
    p.vx = opts.vx || 0;
    p.vy = opts.vy || 0;
    p.vz = opts.vz || 0;
    p.rx = Math.random() * 6.28;
    p.ry = Math.random() * 6.28;
    p.rz = Math.random() * 6.28;
    p.vrx = (Math.random() - 0.5) * (opts.spin || 8);
    p.vry = (Math.random() - 0.5) * (opts.spin || 8);
    p.size = opts.size || 0.22;
    p.life = opts.life || 0.5;
    p.maxLife = p.life;
    p.gravity = opts.gravity !== undefined ? opts.gravity : 14;
    p.grow = opts.grow || 0;
    p.drag = opts.drag !== undefined ? opts.drag : 0.96;
    const idx = (this.cursor - 1 + MAX_PARTICLES) % MAX_PARTICLES;
    this.mesh.setColorAt(idx, this._col.setHex(opts.color || 0xffffff));
    if (this.mesh.instanceColor) this.mesh.instanceColor.needsUpdate = true;
  }

  spawnRing(x, y, z, color, maxScale = 3.2, maxLife = 0.32) {
    const r = this.rings[this.ringCursor];
    this.ringCursor = (this.ringCursor + 1) % this.rings.length;
    r.active = true;
    r.life = maxLife;
    r.maxLife = maxLife;
    r.maxScale = maxScale;
    r.mat.color.setHex(color);
    r.mat.opacity = 0.9;
    r.mesh.position.set(x, y, z);
    r.mesh.scale.set(0.3, 0.3, 0.3);
    r.mesh.visible = true;
  }

  burstDust(x, y, z = 0, count = 6, color = 0xFFF4E0) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 1.2 + Math.random() * 2.6;
      this._spawn({
        x: x + (Math.random() - 0.5) * 0.4,
        y: y + 0.1,
        z: z + (Math.random() - 0.5) * 0.4,
        vx: Math.cos(a) * spd,
        vy: 0.9 + Math.random() * 1.8,
        vz: Math.sin(a) * spd * 0.7,
        size: 0.16 + Math.random() * 0.14,
        life: 0.28 + Math.random() * 0.18,
        gravity: 3.5,
        grow: 0.25,
        color,
        spin: 3,
      });
    }
  }

  burstWhiff(x, y, dirX = 1, z = 0, dirZ = 0) {
    for (let i = 0; i < 8; i++) {
      this._spawn({
        x: x + dirX * (Math.random() * 0.4),
        y: y + 0.2 + Math.random() * 0.4,
        z: z + dirZ * (Math.random() * 0.4) + (Math.random() - 0.5) * 0.35,
        vx: dirX * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.5,
        vy: 0.8 + Math.random() * 2.2,
        vz: dirZ * (1.5 + Math.random() * 2.5) + (Math.random() - 0.5) * 1.5,
        size: 0.22 + Math.random() * 0.14,
        life: 0.34 + Math.random() * 0.2,
        gravity: 2.0,
        grow: 0.45,
        color: 0xE2E8F0,
        spin: 4,
      });
    }
  }

  burstSparks(x, y, z = 0, count = 14, palette = [0xFFD426, 0xFFFFFF, 0xFF7B00], speed = 7) {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.25) * Math.PI * 0.7;
      const spd = speed * (0.45 + Math.random() * 0.65);
      this._spawn({
        x, y, z,
        vx: Math.cos(a) * Math.cos(e) * spd,
        vy: Math.abs(Math.sin(e)) * spd + 2.0,
        vz: Math.sin(a) * Math.cos(e) * spd * 0.65,
        size: 0.16 + Math.random() * 0.15,
        life: 0.38 + Math.random() * 0.25,
        gravity: 16,
        color: palette[i % palette.length],
        spin: 12,
      });
    }
  }

  burstConfetti(x, y, z = 0, count = 36) {
    const pal = [0xFFD426, 0xFF5A1F, 0x38BDF8, 0x4ADE80, 0xF472B6, 0xFFFFFF];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const spd = 2.8 + Math.random() * 6.5;
      this._spawn({
        x: x + (Math.random() - 0.5) * 0.6,
        y: y + Math.random() * 0.5,
        z: z + (Math.random() - 0.5) * 0.6,
        vx: Math.cos(a) * spd,
        vy: 4.0 + Math.random() * 7.0,
        vz: Math.sin(a) * spd * 0.7,
        size: 0.18 + Math.random() * 0.18,
        life: 0.85 + Math.random() * 0.65,
        gravity: 11.5,
        drag: 0.94,
        color: pal[i % pal.length],
        spin: 14,
      });
    }
  }

  spawnFireTrail(x, y, z = 0) {
    const pal = [0xFF5A1F, 0xFF9F1C, 0xFFD93D];
    this._spawn({
      x: x + (Math.random() - 0.5) * 0.38,
      y: y + (Math.random() - 0.5) * 0.38,
      z: z + (Math.random() - 0.5) * 0.32,
      vx: (Math.random() - 0.5) * 0.9,
      vy: 1.8 + Math.random() * 2.2,
      vz: (Math.random() - 0.5) * 0.8,
      size: 0.19 + Math.random() * 0.15,
      life: 0.24 + Math.random() * 0.16,
      gravity: -3.5,
      grow: -0.25,
      color: pal[Math.floor(Math.random() * pal.length)],
      spin: 9,
    });
  }

  spawnCallout(text, x, y, z, color = '#FFD426', size = 'md') {
    if (!this.calloutLayer) return;
    const el = document.createElement('div');
    el.className = `callout callout--${size}`;
    el.textContent = text;
    el.style.color = color;
    this.calloutLayer.appendChild(el);
    this.callouts.push({
      el,
      x, y, z,
      vy: 2.0,
      life: size === 'lg' ? 1.15 : 0.88,
      maxLife: size === 'lg' ? 1.15 : 0.88,
      rot: (Math.random() - 0.5) * 10,
    });
  }

  update(dt) {
    // Update voxel cube instances
    let anyActive = false;
    for (let i = 0; i < MAX_PARTICLES; i++) {
      const p = this.pool[i];
      if (!p.active) continue;
      anyActive = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this._m4.makeScale(0, 0, 0);
        this.mesh.setMatrixAt(i, this._m4);
        continue;
      }
      p.vy -= p.gravity * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vz *= damp;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.z += p.vz * dt;
      if (p.y < 0.08 && p.gravity > 0) {
        p.y = 0.08;
        p.vy = -p.vy * 0.32;
        p.vx *= 0.72;
        p.vz *= 0.72;
      }
      p.rx += p.vrx * dt;
      p.ry += p.vry * dt;

      const t = 1 - p.life / p.maxLife;
      const s = Math.max(0.01, p.size * (1 + p.grow * t) * (1 - t * 0.85));
      this._pos.set(p.x, p.y, p.z);
      this._euler.set(p.rx, p.ry, p.rz);
      this._quat.setFromEuler(this._euler);
      this._scl.set(s, s, s);
      this._m4.compose(this._pos, this._quat, this._scl);
      this.mesh.setMatrixAt(i, this._m4);
    }
    if (anyActive || this._hadActive) {
      this.mesh.instanceMatrix.needsUpdate = true;
    }
    this._hadActive = anyActive;

    // Update impact rings
    for (let i = 0; i < this.rings.length; i++) {
      const r = this.rings[i];
      if (!r.active) continue;
      r.life -= dt;
      if (r.life <= 0) {
        r.active = false;
        r.mesh.visible = false;
        continue;
      }
      const t = 1 - r.life / r.maxLife;
      const sc = 0.4 + r.maxScale * (1 - Math.pow(1 - t, 3));
      r.mesh.scale.set(sc, sc, 1);
      r.mat.opacity = 0.88 * (1 - t);
    }

    // Update projected DOM callouts
    const w = window.innerWidth;
    const h = window.innerHeight;
    for (let i = this.callouts.length - 1; i >= 0; i--) {
      const c = this.callouts[i];
      c.life -= dt;
      if (c.life <= 0) {
        c.el.remove();
        this.callouts.splice(i, 1);
        continue;
      }
      c.y += c.vy * dt;
      c.vy *= Math.pow(0.92, dt * 60);
      this._proj.set(c.x, c.y, c.z).project(this.camera);
      const sx = (this._proj.x * 0.5 + 0.5) * w;
      const sy = (-this._proj.y * 0.5 + 0.5) * h;
      const progress = 1 - c.life / c.maxLife;
      let scale = 1;
      let alpha = 1;
      if (progress < 0.16) {
        const k = progress / 0.16;
        scale = 0.35 + k * 0.92;
      } else if (progress < 0.28) {
        scale = 1.27 - ((progress - 0.16) / 0.12) * 0.27;
      }
      if (progress > 0.68) {
        alpha = 1 - (progress - 0.68) / 0.32;
      }
      c.el.style.transform = `translate3d(${sx.toFixed(1)}px, ${sy.toFixed(1)}px, 0) translate(-50%, -50%) scale(${scale.toFixed(3)}) rotate(${c.rot.toFixed(1)}deg)`;
      c.el.style.opacity = alpha.toFixed(2);
    }
  }

  clear() {
    for (let i = 0; i < MAX_PARTICLES; i++) {
      this.pool[i].active = false;
      this._m4.makeScale(0, 0, 0);
      this.mesh.setMatrixAt(i, this._m4);
    }
    this.mesh.instanceMatrix.needsUpdate = true;
    for (const r of this.rings) {
      r.active = false;
      r.mesh.visible = false;
    }
    for (const c of this.callouts) c.el.remove();
    this.callouts.length = 0;
  }
}
