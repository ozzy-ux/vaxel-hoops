// Procedural bright voxel park/rooftop basketball court, animated hoops, and parallax sky world.

import { TUNING, COLORS, TEAMS } from './tuning.js';

export class CourtBuilder {
  constructor(THREE, scene, renderer) {
    this.THREE = THREE;
    this.scene = scene;
    this.renderer = renderer;

    this.hoops = []; // [0] = left hoop (Player defends), [1] = right hoop (Player attacks)
    this.clouds = [];
    this.balloons = [];
    this.spectators = [];
    this.cheerTimer = 0;

    this._buildLighting();
    this._buildGroundAndCourt();
    this._buildHoops();
    this._buildPerimeterProps();
    this._buildParallaxWorld();
  }

  _buildLighting() {
    const THREE = this.THREE;
    // Bright pastel sky & horizon fog matching repo aesthetic
    this.scene.background = new THREE.Color(COLORS.SKY);
    this.scene.fog = new THREE.Fog(COLORS.FOG, 46, 130);

    // Cool sky / warm ground hemisphere fill
    const hemi = new THREE.HemisphereLight(0xFFFFFF, 0xD6C29F, 0.88);
    hemi.position.set(0, 30, 0);
    this.scene.add(hemi);

    // Warm key sun with soft shadows
    const sun = new THREE.DirectionalLight(0xFFF6E5, 0.72);
    sun.position.set(-14, 28, 22);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 1024;
    sun.shadow.mapSize.height = 1024;
    sun.shadow.camera.near = 6;
    sun.shadow.camera.far = 78;
    sun.shadow.camera.left = -22;
    sun.shadow.camera.right = 22;
    sun.shadow.camera.top = 14;
    sun.shadow.camera.bottom = -12;
    sun.shadow.bias = -0.0005;
    sun.shadow.normalBias = 0.03;
    this.scene.add(sun);

    // Subtle cool rim/backlight from behind court for crisp voxel silhouettes
    const rim = new THREE.DirectionalLight(0xBFE8FF, 0.28);
    rim.position.set(16, 14, -18);
    this.scene.add(rim);
  }

  _createCourtTexture() {
    const THREE = this.THREE;
    const W = 2048;
    const H = 1024;
    const cv = document.createElement('canvas');
    cv.width = W;
    cv.height = H;
    const ctx = cv.getContext('2d');

    const courtW = TUNING.COURT_HALF_W * 2;
    const courtD = TUNING.COURT_HALF_D * 2;
    const wx = (x) => ((x + TUNING.COURT_HALF_W) / courtW) * W;
    const wz = (z) => ((z + TUNING.COURT_HALF_D) / courtD) * H;
    const ws = (units) => (units / courtW) * W;
    const hs = (units) => (units / courtD) * H;

    // 1. Bright outer border apron (teal-sky rooftop deck edge)
    ctx.fillStyle = '#38A3B8';
    ctx.fillRect(0, 0, W, H);

    // Inner playable court surface: vibrant sunlit maple planks
    const padX = 36;
    const padY = 44;
    ctx.fillStyle = '#EBB97B';
    ctx.fillRect(padX, padY, W - padX * 2, H - padY * 2);

    // Subtle wooden plank stripes
    const plankRows = 22;
    const plankH = (H - padY * 2) / plankRows;
    for (let i = 0; i < plankRows; i++) {
      ctx.fillStyle = i % 2 === 0 ? '#EBB97B' : '#E3AD6A';
      ctx.fillRect(padX, padY + i * plankH, W - padX * 2, plankH);
      ctx.fillStyle = 'rgba(130, 74, 24, 0.12)';
      ctx.fillRect(padX, padY + i * plankH, W - padX * 2, 1.5);
      // Plank staggered seams
      const offset = (i * 173) % 240;
      for (let x = padX + offset; x < W - padX; x += 240) {
        ctx.fillRect(x, padY + i * plankH, 2, plankH);
      }
    }

    // 2. Highlighted 3-Point Outer Zones (slightly richer amber tone behind arcs so 3PT zone pops!)
    const drawThreePtArc = (side) => {
      const hx = side * TUNING.HOOP_X;
      const cx = wx(hx);
      const cy = wz(0);
      const rx = ws(TUNING.THREE_PT_DIST);
      const ry = hs(TUNING.THREE_PT_DIST * 0.62);

      // Tint inside the 2PT arc slightly brighter cream-maple so behind-arc looks distinct
      ctx.save();
      ctx.beginPath();
      if (side === 1) {
        ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.5, Math.PI * 1.5, false);
        ctx.lineTo(W - padX, padY);
        ctx.lineTo(W - padX, H - padY);
      } else {
        ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI * 0.5, Math.PI * 0.5, false);
        ctx.lineTo(padX, H - padY);
        ctx.lineTo(padX, padY);
      }
      ctx.closePath();
      ctx.fillStyle = 'rgba(255, 248, 224, 0.28)';
      ctx.fill();
      ctx.restore();

      // Painted 3PT zone marker band behind the line (subtle team tint)
      ctx.save();
      ctx.strokeStyle = side === 1 ? 'rgba(239, 68, 68, 0.55)' : 'rgba(37, 99, 235, 0.55)';
      ctx.lineWidth = 22;
      ctx.beginPath();
      if (side === 1) {
        ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.54, Math.PI * 1.46, false);
      } else {
        ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI * 0.46, Math.PI * 0.46, false);
      }
      ctx.stroke();

      // Crisp white 3PT line
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 10;
      ctx.beginPath();
      if (side === 1) {
        ctx.ellipse(cx, cy, rx, ry, 0, Math.PI * 0.54, Math.PI * 1.46, false);
      } else {
        ctx.ellipse(cx, cy, rx, ry, 0, -Math.PI * 0.46, Math.PI * 0.46, false);
      }
      ctx.stroke();
      ctx.restore();

      // Bold "3PT" painted label on floor just outside the arc
      ctx.save();
      ctx.font = '800 54px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 253, 247, 0.88)';
      const lx = side === 1 ? wx(TUNING.HOOP_X - TUNING.THREE_PT_DIST - 1.15) : wx(-TUNING.HOOP_X + TUNING.THREE_PT_DIST + 1.15);
      ctx.fillText('3PT', lx, wz(3.9));
      ctx.fillText('3PT', lx, wz(-3.9));
      ctx.restore();
    };

    drawThreePtArc(-1);
    drawThreePtArc(1);

    // 3. Painted Dunk / Key Zones under each hoop (unmistakable color + dashed rim)
    const drawDunkZone = (side, fillHex, accentHex, label) => {
      const xOuter = side * (TUNING.HOOP_X - TUNING.DUNK_ZONE_WIDTH);
      const xBase = side * (TUNING.COURT_HALF_W - 0.6);
      const px = Math.min(wx(xOuter), wx(xBase));
      const pw = Math.abs(wx(xBase) - wx(xOuter));
      const py = wz(-2.95);
      const ph = wz(2.95) - py;

      ctx.fillStyle = fillHex;
      ctx.fillRect(px, py, pw, ph);

      // Bold stripe accents in paint
      ctx.fillStyle = accentHex;
      ctx.fillRect(side === 1 ? px : px + pw - 24, py, 24, ph);

      // Crisp white key outline
      ctx.strokeStyle = '#FFFDF7';
      ctx.lineWidth = 9;
      ctx.strokeRect(px, py, pw, ph);

      // Free throw semicircle
      const fx = wx(xOuter);
      ctx.beginPath();
      ctx.ellipse(fx, wz(0), ws(1.9), hs(1.9), 0, 0, Math.PI * 2);
      ctx.fillStyle = accentHex;
      ctx.fill();
      ctx.stroke();

      // Dunk chevron arrows pointing toward the rim
      ctx.save();
      ctx.font = '800 38px Fredoka, system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = 'rgba(255, 255, 255, 0.72)';
      const tx = side === 1 ? wx(TUNING.HOOP_X - 2.9) : wx(-TUNING.HOOP_X + 2.9);
      ctx.fillText(label, tx, wz(0));
      ctx.restore();
    };

    drawDunkZone(-1, '#2563EB', '#1D4ED8', 'DEF');
    drawDunkZone(1, '#EF4444', '#DC2626', 'DUNK');

    // 4. Center court line & bold star circle
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 10;
    ctx.beginPath();
    ctx.moveTo(W / 2, padY);
    ctx.lineTo(W / 2, H - padY);
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(W / 2, H / 2, hs(2.4), 0, Math.PI * 2);
    ctx.fillStyle = '#17324A';
    ctx.fill();
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 12;
    ctx.stroke();

    // Inner bright yellow basketball emblem
    ctx.beginPath();
    ctx.arc(W / 2, H / 2, hs(1.6), 0, Math.PI * 2);
    ctx.fillStyle = '#FF9F1C';
    ctx.fill();
    ctx.strokeStyle = '#17324A';
    ctx.lineWidth = 8;
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(W / 2 - hs(1.6), H / 2);
    ctx.lineTo(W / 2 + hs(1.6), H / 2);
    ctx.moveTo(W / 2, H / 2 - hs(1.6));
    ctx.lineTo(W / 2, H / 2 + hs(1.6));
    ctx.stroke();

    // Outer white boundary line
    ctx.strokeStyle = '#FFFDF7';
    ctx.lineWidth = 11;
    ctx.strokeRect(padX, padY, W - padX * 2, H - padY * 2);

    const tex = new THREE.CanvasTexture(cv);
    tex.encoding = THREE.sRGBEncoding;
    if (this.renderer && this.renderer.capabilities) {
      tex.anisotropy = Math.min(8, this.renderer.capabilities.getMaxAnisotropy() || 1);
    }
    return tex;
  }

  _buildGroundAndCourt() {
    const THREE = this.THREE;
    const courtW = TUNING.COURT_HALF_W * 2;
    const courtD = TUNING.COURT_HALF_D * 2;

    // Raised vibrant rooftop/park court slab
    const topMat = new THREE.MeshLambertMaterial({ map: this._createCourtTexture() });
    const sideMat = new THREE.MeshLambertMaterial({ color: 0x1E5E72 });
    const slabGeo = new THREE.BoxGeometry(courtW + 2.4, 0.9, courtD + 1.8);
    const slab = new THREE.Mesh(slabGeo, [sideMat, sideMat, topMat, sideMat, sideMat, sideMat]);
    slab.position.set(0, -0.45, 0);
    slab.receiveShadow = true;
    this.scene.add(slab);

    // Wide lower park grass terrace extending to the horizon (no floating void box!)
    const parkGeo = new THREE.PlaneGeometry(240, 200);
    const parkMat = new THREE.MeshLambertMaterial({ color: 0x5CC869 });
    const park = new THREE.Mesh(parkGeo, parkMat);
    park.rotation.x = -Math.PI / 2;
    park.position.set(0, -1.65, -25);
    park.receiveShadow = true;
    this.scene.add(park);

    // Rooftop stepped concrete terrace lip
    const terraceGeo = new THREE.BoxGeometry(courtW + 10.5, 0.8, courtD + 8.5);
    const terraceMat = new THREE.MeshLambertMaterial({ color: 0x8BAEC2 });
    const terrace = new THREE.Mesh(terraceGeo, terraceMat);
    terrace.position.set(0, -1.25, -0.8);
    terrace.receiveShadow = true;
    this.scene.add(terrace);
  }

  _buildHoops() {
    this.hoops.push(this._createSingleHoop(-1, TEAMS.BLUE.color));
    this.hoops.push(this._createSingleHoop(1, TEAMS.CORAL.color));
  }

  _createSingleHoop(side, accentColor) {
    const THREE = this.THREE;
    const root = new THREE.Group();
    const inward = -side; // Direction toward center court

    const poleX = side * (TUNING.BACKBOARD_X + 1.45);
    const poleMat = new THREE.MeshLambertMaterial({ color: 0x1E293B });
    const padMat = new THREE.MeshLambertMaterial({ color: accentColor });
    const trimMat = new THREE.MeshLambertMaterial({ color: 0xFFFDF8 });

    // Grounded heavy base plinth
    const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.65, 2.2), new THREE.MeshLambertMaterial({ color: 0x334155 }));
    base.position.set(poleX, 0.325, 0);
    base.castShadow = true;
    base.receiveShadow = true;
    root.add(base);

    // Padded safety sleeve around pole
    const pad = new THREE.Mesh(new THREE.BoxGeometry(0.68, 2.4, 0.68), padMat);
    pad.position.set(poleX, 1.85, 0);
    pad.castShadow = true;
    root.add(pad);

    // Vertical main steel pole
    const pole = new THREE.Mesh(new THREE.BoxGeometry(0.42, 6.95, 0.42), poleMat);
    pole.position.set(poleX, 3.475, 0);
    pole.castShadow = true;
    root.add(pole);

    // Overhang horizontal arm + diagonal brace
    const armLen = Math.abs(poleX - side * TUNING.BACKBOARD_X) + 0.15;
    const arm = new THREE.Mesh(new THREE.BoxGeometry(armLen, 0.36, 0.36), poleMat);
    arm.position.set((poleX + side * TUNING.BACKBOARD_X) / 2, 6.45, 0);
    arm.castShadow = true;
    root.add(arm);

    const brace = new THREE.Mesh(new THREE.BoxGeometry(armLen * 1.15, 0.22, 0.22), poleMat);
    brace.position.set((poleX + side * TUNING.BACKBOARD_X) / 2, 5.75, 0);
    brace.rotation.z = side * 0.56;
    root.add(brace);

    // Backboard group (shakes on dunks!)
    const boardGroup = new THREE.Group();
    boardGroup.position.set(side * TUNING.BACKBOARD_X, TUNING.RIM_Y + 0.55, 0);
    root.add(boardGroup);

    // Backboard procedural canvas texture with shooter's square
    const bcv = document.createElement('canvas');
    bcv.width = 256;
    bcv.height = 192;
    const bctx = bcv.getContext('2d');
    bctx.fillStyle = '#F8FAFC';
    bctx.fillRect(0, 0, 256, 192);
    // Bold border frame
    bctx.strokeStyle = '#17324A';
    bctx.lineWidth = 18;
    bctx.strokeRect(9, 9, 238, 174);
    // Inner team-colored stripe
    bctx.strokeStyle = side === 1 ? '#EF4444' : '#2563EB';
    bctx.lineWidth = 6;
    bctx.strokeRect(20, 20, 216, 152);
    // Shooter's square
    bctx.strokeStyle = '#FF5A1F';
    bctx.lineWidth = 10;
    bctx.strokeRect(86, 86, 84, 72);
    const boardTex = new THREE.CanvasTexture(bcv);
    boardTex.encoding = THREE.sRGBEncoding;

    const boardFaceMat = new THREE.MeshLambertMaterial({ map: boardTex });
    const boardSideMat = new THREE.MeshLambertMaterial({ color: 0x17324A });
    const board = new THREE.Mesh(
      new THREE.BoxGeometry(TUNING.BACKBOARD_W, TUNING.BACKBOARD_H, TUNING.BACKBOARD_D),
      [boardFaceMat, boardFaceMat, boardSideMat, boardSideMat, boardSideMat, boardSideMat]
    );
    board.castShadow = true;
    boardGroup.add(board);

    // Backboard flash glow plane (flashes on score / bank!)
    const flashMat = new THREE.MeshBasicMaterial({
      color: 0xFFD426,
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const flash = new THREE.Mesh(new THREE.PlaneGeometry(TUNING.BACKBOARD_D * 0.92, TUNING.BACKBOARD_H * 0.88), flashMat);
    flash.position.set(inward * (TUNING.BACKBOARD_W / 2 + 0.02), 0, 0);
    flash.rotation.y = inward > 0 ? Math.PI / 2 : -Math.PI / 2;
    boardGroup.add(flash);

    // Rim pivot at backboard mounting bracket (allows realistic downward wobble on dunks!)
    const rimPivot = new THREE.Group();
    const mountX = inward * (TUNING.BACKBOARD_W / 2);
    rimPivot.position.set(mountX, TUNING.RIM_Y - (TUNING.RIM_Y + 0.55), 0);
    boardGroup.add(rimPivot);

    const rimOffsetX = inward * (TUNING.BACKBOARD_X - TUNING.HOOP_X - TUNING.BACKBOARD_W / 2);
    const bracket = new THREE.Mesh(new THREE.BoxGeometry(Math.max(0.28, Math.abs(rimOffsetX) - TUNING.RIM_RADIUS + 0.12), 0.14, 0.34), padMat);
    bracket.position.set(rimOffsetX * 0.45, -0.02, 0);
    rimPivot.add(bracket);

    const rimMat = new THREE.MeshStandardMaterial({
      color: COLORS.RIM_ORANGE,
      roughness: 0.32,
      metalness: 0.45,
    });
    const rim = new THREE.Mesh(new THREE.TorusGeometry(TUNING.RIM_RADIUS, TUNING.RIM_TUBE, 10, 22), rimMat);
    rim.rotation.x = Math.PI / 2;
    rim.position.set(rimOffsetX, 0, 0);
    rim.castShadow = true;
    rimPivot.add(rim);

    // Animated segmented voxel net (multiple hanging voxel rings that sway & ripple!)
    const netRoot = new THREE.Group();
    netRoot.position.set(rimOffsetX, -0.04, 0);
    rimPivot.add(netRoot);

    const netSegs = [];
    const tiers = 4;
    const strands = 10;
    const netMat = trimMat;
    for (let t = 0; t < tiers; t++) {
      const frac = t / (tiers - 1);
      const r = TUNING.RIM_RADIUS * (1 - frac * 0.42);
      const y = -t * (TUNING.NET_HEIGHT / tiers) - 0.12;
      const tierGroup = new THREE.Group();
      tierGroup.position.y = y;
      netRoot.add(tierGroup);
      for (let s = 0; s < strands; s++) {
        const a = (s / strands) * Math.PI * 2 + (t % 2) * (Math.PI / strands);
        const cube = new THREE.Mesh(new THREE.BoxGeometry(0.085, 0.24, 0.085), netMat);
        cube.position.set(Math.cos(a) * r, 0, Math.sin(a) * r);
        cube.rotation.z = Math.cos(a) * 0.22;
        cube.rotation.x = Math.sin(a) * 0.22;
        tierGroup.add(cube);
      }
      netSegs.push({ group: tierGroup, baseY: y, baseScale: 1 });
    }

    // Visual target indicator glow ring beneath hoop on dunk zone edge (very subtle)
    const glowMat = new THREE.MeshBasicMaterial({
      color: accentColor,
      transparent: true,
      opacity: 0.25,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -1,
    });
    const spot = new THREE.Mesh(new THREE.CircleGeometry(1.15, 20), glowMat);
    spot.rotation.x = -Math.PI / 2;
    spot.position.set(side * TUNING.HOOP_X, 0.02, 0);
    root.add(spot);

    this.scene.add(root);

    return {
      side,
      x: side * TUNING.HOOP_X,
      y: TUNING.RIM_Y,
      backboardX: side * (TUNING.BACKBOARD_X - TUNING.BACKBOARD_W / 2),
      boardGroup,
      rimPivot,
      netRoot,
      netSegs,
      flashMat,
      wobble: 0,
      wobbleVel: 0,
      swishTime: 0,
      swishDir: 1,
      flashTimer: 0,
    };
  }

  triggerSwish(side, dir = 1) {
    const h = this.hoops[side < 0 ? 0 : 1];
    if (!h) return;
    h.swishTime = 0.85;
    h.swishDir = dir;
    h.wobbleVel += 1.2;
    h.flashTimer = 0.45;
  }

  triggerDunk(side) {
    const h = this.hoops[side < 0 ? 0 : 1];
    if (!h) return;
    h.wobble = -0.32;
    h.wobbleVel = 3.8;
    h.swishTime = 1.1;
    h.swishDir = -side;
    h.flashTimer = 0.65;
  }

  triggerRimHit(side, strength = 1) {
    const h = this.hoops[side < 0 ? 0 : 1];
    if (!h) return;
    h.wobbleVel += (1.8 + Math.random() * 1.1) * strength;
  }

  triggerCheer(duration = 1.3) {
    this.cheerTimer = Math.max(this.cheerTimer, duration);
  }

  _buildPerimeterProps() {
    const THREE = this.THREE;
    const fenceMat = new THREE.MeshLambertMaterial({ color: 0xFFFDF8 });
    const postMat = new THREE.MeshLambertMaterial({ color: 0x17324A });
    const backZ = -TUNING.COURT_HALF_D - 1.5;

    // Crisp low white voxel fence along back edge (keeps view completely open)
    const rail = new THREE.Mesh(new THREE.BoxGeometry(TUNING.COURT_HALF_W * 2 + 6, 0.22, 0.22), fenceMat);
    rail.position.set(0, 1.35, backZ);
    this.scene.add(rail);
    const railLow = new THREE.Mesh(new THREE.BoxGeometry(TUNING.COURT_HALF_W * 2 + 6, 0.16, 0.16), fenceMat);
    railLow.position.set(0, 0.55, backZ);
    this.scene.add(railLow);

    for (let x = -19; x <= 19; x += 3.8) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.32, 1.65, 0.32), postMat);
      post.position.set(x, 0.825, backZ);
      post.castShadow = true;
      this.scene.add(post);
    }

    // Two colorful voxel team benches flanking half court
    const makeBench = (bx, col) => {
      const g = new THREE.Group();
      const seat = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.24, 0.95), new THREE.MeshLambertMaterial({ color: col }));
      seat.position.set(0, 0.68, 0);
      seat.castShadow = true;
      g.add(seat);
      const back = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.55, 0.2), new THREE.MeshLambertMaterial({ color: col }));
      back.position.set(0, 1.15, -0.4);
      g.add(back);
      for (const lx of [-1.4, 1.4]) {
        const leg = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.65, 0.8), postMat);
        leg.position.set(lx, 0.325, 0);
        g.add(leg);
      }
      g.position.set(bx, 0, backZ + 0.95);
      this.scene.add(g);
    };
    makeBench(-7.5, 0x3B82F6);
    makeBench(7.5, 0xEF4444);

    // Cute voxel crowd spectators behind the fence (bounce when scores happen!)
    const specColors = [0xFFD23F, 0xFF7FAE, 0x38BDF8, 0x4ADE80, 0xA78BFA, 0xFB923C, 0xF472B6, 0xFACC15];
    const headColors = [0xFFE0C8, 0xF6C7A3, 0xD99B6C, 0xFDE6D4];
    for (let i = 0; i < 16; i++) {
      const x = -17 + i * 2.25 + (Math.random() - 0.5) * 0.4;
      if (Math.abs(x) < 1.8) continue;
      const g = new THREE.Group();
      const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.75, 0.95, 0.65),
        new THREE.MeshLambertMaterial({ color: specColors[i % specColors.length] })
      );
      body.position.y = 0.475;
      body.castShadow = true;
      g.add(body);
      const head = new THREE.Mesh(
        new THREE.BoxGeometry(0.68, 0.68, 0.68),
        new THREE.MeshLambertMaterial({ color: headColors[i % headColors.length] })
      );
      head.position.y = 1.3;
      g.add(head);
      const hat = new THREE.Mesh(
        new THREE.BoxGeometry(0.74, 0.22, 0.74),
        new THREE.MeshLambertMaterial({ color: i < 8 ? 0x2563EB : 0xEF4444 })
      );
      hat.position.y = 1.72;
      g.add(hat);
      const baseY = 0;
      g.position.set(x, baseY, backZ - 1.35 - (i % 2) * 0.9);
      this.scene.add(g);
      this.spectators.push({ group: g, baseY, phase: Math.random() * 6.28 });
    }
  }

  _createVoxelTree(x, y, z, scale, isPink) {
    const THREE = this.THREE;
    const g = new THREE.Group();
    const trunk = new THREE.Mesh(
      new THREE.BoxGeometry(0.75, 2.2, 0.75),
      new THREE.MeshLambertMaterial({ color: 0x8B5A3C })
    );
    trunk.position.y = 1.1;
    trunk.castShadow = true;
    g.add(trunk);

    const leafPal = isPink ? [0xFF9EC7, 0xFFB8D6, 0xFF7FB6] : [0x4ADE80, 0x22C55E, 0x6EE79A];
    const crownParts = [
      [2.6, 1.5, 2.4, 0, 2.8, 0, leafPal[0]],
      [1.9, 1.3, 1.9, 0.35, 3.85, 0.1, leafPal[1]],
      [1.4, 1.0, 1.4, -0.5, 3.65, -0.2, leafPal[2]],
      [1.1, 0.85, 1.1, 0, 4.7, 0, leafPal[1]],
    ];
    for (const [w, h, d, px, py, pz, col] of crownParts) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), new THREE.MeshLambertMaterial({ color: col }));
      m.position.set(px, py, pz);
      m.castShadow = true;
      g.add(m);
    }
    g.scale.setScalar(scale);
    g.position.set(x, y, z);
    this.scene.add(g);
  }

  _buildParallaxWorld() {
    const THREE = this.THREE;

    // Stylized pink (cherry blossom) & lush green voxel trees ringing the park
    const treeSpecs = [
      [-23, -1.65, -8, 1.35, true],
      [-20, -1.65, -14, 1.15, false],
      [-14, -1.65, -15, 1.25, true],
      [-8, -1.65, -16, 1.05, false],
      [-2, -1.65, -17, 1.2, true],
      [5, -1.65, -15.5, 1.3, false],
      [12, -1.65, -15, 1.15, true],
      [19, -1.65, -13, 1.35, false],
      [24, -1.65, -7.5, 1.25, true],
    ];
    for (const [x, y, z, sc, pink] of treeSpecs) {
      this._createVoxelTree(x, y, z, sc, pink);
    }

    // Distant layered pastel voxel hills for vibrant parallax depth
    const hills = [
      [-38, -2, -38, 28, 11, 14, 0x7ED89A],
      [-12, -2, -44, 34, 15, 16, 0x6EC896],
      [18, -2, -42, 32, 13, 15, 0x82D9A0],
      [42, -2, -37, 26, 10, 14, 0x71CE94],
      [-26, -2, -56, 36, 20, 18, 0x9AD9E6],
      [8, -2, -62, 46, 24, 20, 0xA8DCE8],
      [38, -2, -55, 34, 19, 18, 0x9AD9E6],
    ];
    for (const [x, y, z, w, h, d, col] of hills) {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        new THREE.MeshLambertMaterial({ color: col })
      );
      m.position.set(x, y + h / 2 - 1, z);
      this.scene.add(m);
    }

    // Fluffy drifting voxel clouds
    const cloudMat = new THREE.MeshLambertMaterial({ color: 0xFFFFFF });
    const cloudCoords = [
      [-24, 9.6, -24, 1.15],
      [-6, 11.4, -30, 1.4],
      [14, 10.2, -27, 1.15],
      [30, 12.0, -34, 1.3],
      [-34, 12.4, -40, 1.45],
    ];
    for (const [x, y, z, sc] of cloudCoords) {
      const g = new THREE.Group();
      const b1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.3, 2.1), cloudMat);
      const b2 = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.4, 1.9), cloudMat);
      b2.position.set(-0.6, 0.9, 0);
      const b3 = new THREE.Mesh(new THREE.BoxGeometry(2.1, 1.1, 1.6), cloudMat);
      b3.position.set(1.1, 0.7, 0.1);
      g.add(b1, b2, b3);
      g.scale.setScalar(sc);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.clouds.push({ group: g, speed: 0.45 + Math.random() * 0.45 });
    }

    // Cheerful floating voxel hot-air balloons
    const balloonSpecs = [
      [-16, 8.2, -33, 0xFF6B6B, 0xFFD23F],
      [21, 9.4, -39, 0x38BDF8, 0xFFFFFF],
      [3, 10.6, -44, 0xF472B6, 0xFDE047],
    ];
    for (const [x, y, z, c1, c2] of balloonSpecs) {
      const g = new THREE.Group();
      const top = new THREE.Mesh(new THREE.BoxGeometry(2.3, 2.5, 2.3), new THREE.MeshLambertMaterial({ color: c1 }));
      top.position.y = 1.6;
      const stripe = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.75, 2.5), new THREE.MeshLambertMaterial({ color: c2 }));
      stripe.position.y = 1.6;
      const basket = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.9), new THREE.MeshLambertMaterial({ color: 0x9A6B3F }));
      basket.position.y = -0.35;
      g.add(top, stripe, basket);
      g.position.set(x, y, z);
      this.scene.add(g);
      this.balloons.push({ group: g, baseY: y, phase: Math.random() * 6.28 });
    }
  }

  update(dt, time) {
    // Animate drifting clouds
    for (const c of this.clouds) {
      c.group.position.x += c.speed * dt;
      if (c.group.position.x > 46) c.group.position.x = -46;
    }
    // Gently bob hot-air balloons
    for (const b of this.balloons) {
      b.group.position.y = b.baseY + Math.sin(time * 0.75 + b.phase) * 0.7;
    }
    // Cheer spectators
    if (this.cheerTimer > 0) this.cheerTimer = Math.max(0, this.cheerTimer - dt);
    const cheerMult = this.cheerTimer > 0 ? 1.0 : 0.16;
    for (const s of this.spectators) {
      const hop = Math.abs(Math.sin(time * (this.cheerTimer > 0 ? 9.5 : 2.1) + s.phase));
      s.group.position.y = s.baseY + hop * (this.cheerTimer > 0 ? 0.85 : 0.14) * cheerMult * (this.cheerTimer > 0 ? 1 : 2.5);
    }

    // Animate hoop rim wobbles, backboard shake, flash, and net ripple
    for (const h of this.hoops) {
      // Second-order spring on rim tilt
      const spring = -h.wobble * 95 - h.wobbleVel * 9.5;
      h.wobbleVel += spring * dt;
      h.wobble += h.wobbleVel * dt;
      const tilt = h.side * h.wobble;
      h.rimPivot.rotation.z = tilt;
      h.boardGroup.rotation.z = tilt * 0.16;

      // Flash fade
      if (h.flashTimer > 0) {
        h.flashTimer = Math.max(0, h.flashTimer - dt);
        h.flashMat.opacity = Math.min(0.65, h.flashTimer * 1.4);
      } else {
        h.flashMat.opacity = 0;
      }

      // Segmented voxel net swish ripple
      if (h.swishTime > 0) {
        h.swishTime = Math.max(0, h.swishTime - dt);
        const amp = h.swishTime * 0.42;
        const wave = Math.sin(time * 24) * amp;
        h.netRoot.rotation.z = wave * 0.9 * h.swishDir;
        for (let i = 0; i < h.netSegs.length; i++) {
          const seg = h.netSegs[i];
          const k = (i + 1) / h.netSegs.length;
          seg.group.position.x = Math.sin(time * 22 - i * 0.7) * amp * k * 0.85;
          seg.group.scale.set(1 + amp * k * 0.65, 1 + amp * 0.25, 1 + amp * k * 0.65);
          seg.group.position.y = seg.baseY + Math.sin(time * 20 - i * 0.5) * amp * 0.22;
        }
      } else {
        h.netRoot.rotation.z *= Math.pow(0.86, dt * 60);
        for (let i = 0; i < h.netSegs.length; i++) {
          const seg = h.netSegs[i];
          seg.group.position.x *= 0.85;
          seg.group.scale.lerp(new this.THREE.Vector3(1, 1, 1), 0.18);
          seg.group.position.y = seg.baseY;
        }
      }
    }
  }
}
