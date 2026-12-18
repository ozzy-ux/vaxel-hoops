// Smart, non-clumping full-court 3D (X/Z) 2v2 Arcade Basketball AI.
// - Spreads the floor dynamically in X and Z (cuts to Dunk Zone or open 3PT wing).
// - Guards between attacker and hoop in both X and Z.
// - Uses fair longer steal cooldowns & reaction delays.

import { TUNING } from './tuning.js';

function steerToward(px, pz, tx, tz, stopDist = 0.45) {
  const dx = tx - px;
  const dz = tz - pz;
  const d = Math.hypot(dx, dz);
  if (d <= stopDist) return { x: 0, z: 0 };
  return { x: dx / d, z: dz / d };
}

export class AIController {
  constructor() {
    this.difficulty = 'normal';
  }

  getInput(player, ctx, dt) {
    const out = {
      moveX: 0,
      moveZ: 0,
      wantShootStart: false,
      wantShootRelease: false,
      wantPass: false,
      wantSteal: false,
      wantJump: false,
    };

    if (player.stunTimer > 0 || player.dunking || player.dunkHangTimer > 0) return out;

    const { ball, players, isDemo } = ctx;
    const teamDir = player.team.attackDir;
    const targetHoopX = teamDir * TUNING.HOOP_X;
    const ownHoopX = -teamDir * TUNING.HOOP_X;

    const teammate = players.find((p) => p.team.id === player.team.id && p.id !== player.id);
    const opponents = players.filter((p) => p.team.id !== player.team.id);
    const oppWithBall = opponents.find((p) => p.hasBall);

    let closestOpp = opponents[0];
    let closestOppDist = Math.hypot(closestOpp.x - player.x, closestOpp.z - player.z);
    for (const o of opponents) {
      const d = Math.hypot(o.x - player.x, o.z - player.z);
      if (d < closestOppDist) {
        closestOpp = o;
        closestOppDist = d;
      }
    }

    player.aiTimer -= dt;

    // 1. Incoming Alley-Oop lob -> run underneath & leap!
    if (ball.state === 'alley_oop' && ball.passTarget === player) {
      const s = steerToward(player.x, player.z, ball.arcEndX, ball.arcEndZ, 0.35);
      out.moveX = s.x;
      out.moveZ = s.z;
      if (ball.arcT / ball.arcDur > 0.56 && player.grounded && Math.hypot(ball.arcEndX - player.x, ball.arcEndZ - player.z) < 2.6) {
        out.wantJump = true;
      }
      return out;
    }

    // 2. Incoming regular pass -> step toward ball
    if (ball.state === 'pass' && ball.passTarget === player) {
      const s = steerToward(player.x, player.z, ball.x, ball.z, 0.5);
      out.moveX = s.x * 0.7;
      out.moveZ = s.z * 0.7;
      return out;
    }

    // 3. Loose ball / Rebound scramble
    if (ball.state === 'loose') {
      const mateDist = Math.hypot(teammate.x - ball.x, teammate.z - ball.z);
      const myDist = Math.hypot(player.x - ball.x, player.z - ball.z);
      if (myDist <= mateDist + 0.4) {
        const s = steerToward(player.x, player.z, ball.x, ball.z, 0.35);
        out.moveX = s.x;
        out.moveZ = s.z;
        if (myDist < 1.8 && ball.y > 2.2 && ball.y < 5.2 && ball.vy < 4 && player.grounded) {
          out.wantJump = true;
        }
      } else {
        const spotX = Math.max(-TUNING.COURT_HALF_W + 2.5, Math.min(TUNING.COURT_HALF_W - 2.5, ball.x - teamDir * 4.5));
        const spotZ = ball.z >= 0 ? -2.2 : 2.2;
        const s = steerToward(player.x, player.z, spotX, spotZ, 0.6);
        out.moveX = s.x;
        out.moveZ = s.z;
      }
      return out;
    }

    // 4. Charging a shot -> release near green zone
    if (player.chargingShot) {
      const greenChance = isDemo
        ? 0.58
        : (this.difficulty === 'easy' ? TUNING.AI_SHOT_GREEN_CHANCE_EASY : TUNING.AI_SHOT_GREEN_CHANCE_NORM);
      const targetMeter = player.aiTargetMeter || (Math.random() < greenChance ? TUNING.SHOT_SWEET_CENTER : TUNING.SHOT_SWEET_CENTER + (Math.random() < 0.5 ? -0.17 : 0.16));
      player.aiTargetMeter = targetMeter;
      if (player.shotMeter >= targetMeter) {
        out.wantShootRelease = true;
        player.aiTargetMeter = 0;
      }
      return out;
    }

    // 5. OFFENSE: I have the ball!
    if (player.hasBall) {
      player.aiHoldTime += dt;
      const distToHoop = Math.hypot(targetHoopX - player.x, player.z);

      if (teammate.isHuman && player.aiPassRequest && player.shieldTimer <= 0.4) {
        player.aiPassRequest = false;
        out.wantPass = true;
        player.aiHoldTime = 0;
        return out;
      }

      // Auto-Dunk inside Dunk Zone!
      if (player.inOpponentDunkZone() && distToHoop < 4.9) {
        if (closestOppDist > 1.3 || player.aiHoldTime > 0.55) {
          const s = steerToward(player.x, player.z, targetHoopX, 0, 0.2);
          out.moveX = s.x;
          out.moveZ = s.z;
          out.wantShootStart = true;
          player.aiHoldTime = 0;
          return out;
        }
      }

      // Consider Alley-Oop to teammate near Dunk Zone
      const mateDistToHoop = Math.hypot(targetHoopX - teammate.x, teammate.z);
      if (
        mateDistToHoop > 1.0 &&
        mateDistToHoop <= TUNING.ALLEY_OOP_DIST &&
        player.aiHoldTime > 0.5 &&
        player.aiTimer <= 0 &&
        Math.random() < 0.28
      ) {
        out.wantPass = true;
        player.aiTimer = 0.7;
        player.aiHoldTime = 0;
        return out;
      }

      // Pass to human player after AI teammate gets a steal/rebound
      if (teammate.isHuman && !isDemo && player.aiHoldTime > 0.95 && !player.inOpponentDunkZone()) {
        out.wantPass = true;
        player.aiHoldTime = 0;
        return out;
      }

      // Take smart open jump shots
      if (distToHoop >= 4.2 && distToHoop <= 13.8 && player.aiTimer <= 0 && player.aiHoldTime > 0.75) {
        const contested = closestOppDist < 2.4;
        if (!contested || player.aiHoldTime > 1.9) {
          if (Math.random() < (contested ? 0.35 : 0.65)) {
            out.wantShootStart = true;
            player.aiHoldTime = 0;
            player.aiTargetMeter = 0;
            player.aiTimer = 0.4;
            return out;
          }
        }
        player.aiTimer = 0.35 + Math.random() * 0.35;
      }

      // Drive toward opponent hoop (dodge slightly in Z if defender blocks straight line!)
      let driveZ = 0;
      if (closestOpp && closestOppDist < 3.6 && Math.sign(closestOpp.x - player.x) === teamDir) {
        driveZ = player.z >= closestOpp.z ? 3.2 : -3.2;
      }
      const s = steerToward(player.x, player.z, targetHoopX, driveZ, 0.3);
      out.moveX = s.x;
      out.moveZ = s.z;
      return out;
    }

    player.aiHoldTime = 0;

    // 6. OFFENSE (Off-Ball): Spread the floor on opposite Z wing or cut to Dunk Zone!
    if (teammate.hasBall || (ball.state === 'pass' && ball.passTarget === teammate)) {
      const carrierDist = Math.abs(targetHoopX - teammate.x);
      let idealX;
      let idealZ;
      if (carrierDist > TUNING.DUNK_ZONE_WIDTH + 1.5) {
        // Cut to rim lane for Alley-Oops!
        idealX = targetHoopX - teamDir * 2.8;
        idealZ = teammate.z >= 0 ? -1.4 : 1.4;
      } else {
        // Spread to opposite 3PT wing!
        idealX = targetHoopX - teamDir * (TUNING.THREE_PT_DIST + 0.6);
        idealZ = teammate.z >= 0 ? -3.4 : 3.4;
      }
      idealX = Math.max(-TUNING.COURT_HALF_W + 2.0, Math.min(TUNING.COURT_HALF_W - 2.0, idealX));
      idealZ = Math.max(-TUNING.PLAY_HALF_D + 0.9, Math.min(TUNING.PLAY_HALF_D - 0.9, idealZ));
      const s = steerToward(player.x, player.z, idealX, idealZ, 0.55);
      out.moveX = s.x;
      out.moveZ = s.z;
      return out;
    }

    // 7. DEFENSE: On-ball pressure vs paint / off-ball coverage in full X/Z!
    if (oppWithBall) {
      const mateDist = Math.hypot(teammate.x - oppWithBall.x, teammate.z - oppWithBall.z);
      const myDist = Math.hypot(player.x - oppWithBall.x, player.z - oppWithBall.z);
      const amPrimary = myDist < mateDist || (Math.abs(myDist - mateDist) < 0.45 && player.role === 'lead');

      if (amPrimary && !teammate.isHuman) {
        // Stand between ball-handler and our hoop in both X & Z
        const guardX = oppWithBall.x - teamDir * TUNING.AI_DEFEND_DISTANCE * 0.85;
        const guardZ = oppWithBall.z * 0.86;
        const s = steerToward(player.x, player.z, guardX, guardZ, 0.35);
        out.moveX = s.x;
        out.moveZ = s.z;

        const dToCarrier = Math.hypot(oppWithBall.x - player.x, oppWithBall.z - player.z);
        if ((oppWithBall.chargingShot || oppWithBall.dunking) && dToCarrier < 3.1) {
          if (player.grounded && player.aiTimer <= 0) {
            out.wantJump = true;
            player.aiTimer = TUNING.AI_REACTION_MIN + Math.random() * 0.25;
          }
        } else if (
          oppWithBall.grounded &&
          oppWithBall.shieldTimer <= 0 &&
          !oppWithBall.dunking &&
          player.aiStealCooldown <= 0 &&
          dToCarrier < TUNING.STEAL_GRAB_RADIUS + 0.55 &&
          dToCarrier > 0.65 &&
          player.aiTimer <= 0
        ) {
          const dir = steerToward(player.x, player.z, oppWithBall.x, oppWithBall.z, 0.1);
          out.moveX = dir.x;
          out.moveZ = dir.z;
          out.wantSteal = true;
          player.aiTimer = TUNING.AI_REACTION_MAX;
        }
      } else {
        const offBallOpp = opponents.find((o) => o !== oppWithBall);
        const oppInPaint = Math.abs(oppWithBall.x - ownHoopX) < TUNING.DUNK_ZONE_WIDTH + 1.8;
        let tx, tz;
        if (oppInPaint || !offBallOpp) {
          tx = ownHoopX + teamDir * 3.0;
          tz = oppWithBall.z * 0.4;
        } else {
          tx = offBallOpp.x * 0.65 + (ownHoopX + teamDir * 4.5) * 0.35;
          tz = offBallOpp.z * 0.72;
        }
        const s = steerToward(player.x, player.z, tx, tz, 0.5);
        out.moveX = s.x;
        out.moveZ = s.z;

        const dToCarrier = Math.hypot(oppWithBall.x - player.x, oppWithBall.z - player.z);
        if ((oppWithBall.dunking || oppWithBall.chargingShot) && dToCarrier < 3.2 && player.grounded && player.aiTimer <= 0) {
          out.wantJump = true;
          player.aiTimer = 0.25;
        }
      }
      return out;
    }

    // 8. Shot in flight -> crash the paint for rebound
    if (ball.state === 'shot' && ball.shotMeta) {
      const hoopX = ball.shotMeta.hoopSide * TUNING.HOOP_X;
      const offsetX = -ball.shotMeta.hoopSide * (player.role === 'lead' ? 2.2 : 4.2);
      const offsetZ = player.role === 'lead' ? -1.4 : 1.4;
      const s = steerToward(player.x, player.z, hoopX + offsetX, offsetZ, 0.5);
      out.moveX = s.x;
      out.moveZ = s.z;
    }

    return out;
  }
}
