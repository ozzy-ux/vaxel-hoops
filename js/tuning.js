// Central gameplay tuning & configuration for Voxel Hoops 2v2.
// Adjust values here to tune feel without digging through engine code.

export const TUNING = {
  // ---- Court & Geometry (3D court: X length, Y height, Z depth) ----
  COURT_HALF_W: 16.5,          // Playable X range: [-16.5, +16.5]
  COURT_HALF_D: 7.2,           // Visual court depth (Z)
  PLAY_HALF_D: 6.2,            // Playable Z range: [-6.2, +6.2]
  HOOP_X: 13.6,                // X coordinate of each rim center (left = -HOOP_X, right = +HOOP_X)
  BACKBOARD_X: 14.75,          // X coordinate of backboard front face
  RIM_Y: 5.55,                 // Height of hoop rim above court (Y = 0)
  RIM_RADIUS: 0.72,            // Rim inner radius
  RIM_TUBE: 0.08,              // Rim torus thickness
  BACKBOARD_W: 0.24,
  BACKBOARD_H: 2.35,
  BACKBOARD_D: 3.1,
  BACKBOARD_BOTTOM_Y: 4.9,
  NET_HEIGHT: 1.05,

  // ---- Court Markings & Scoring Zones ----
  DUNK_ZONE_WIDTH: 5.6,        // Width inward from hoop X where Auto-Dunk & Alley-Oop trigger
  DUNK_ZONE_HALF_D: 3.6,       // Half depth in Z for dunk trigger zone
  THREE_PT_DIST: 9.8,          // Distance from hoop X beyond which shots count as 3PT

  // ---- Character Scale & Physics ----
  CHAR_SCALE: 0.145,           // Matches voxel-shared.js animals (~2.6u tall, Fox ears ~3.05u)
  PLAYER_RADIUS: 0.85,
  PLAYER_HEIGHT: 2.6,
  PLAYER_HAND_Y: 1.65,
  PLAYER_REACH_Y: 3.15,        // Top block/catch reach relative to player feet Y
  GRAVITY: 32.0,               // Gravity for players
  BALL_GRAVITY: 26.5,          // Slightly floatier gravity for crisp readable arcs
  MOVE_SPEED: 9.8,             // Base run speed (units/s)
  CARRIER_SPEED_MULT: 0.94,    // Slight carry factor
  FIRE_SPEED_MULT: 1.12,       // Speed boost when team is On Fire
  ACCEL_GROUND: 64.0,
  DECEL_GROUND: 54.0,
  ACCEL_AIR: 26.0,
  JUMP_VEL: 14.2,              // Player vertical jump (~3.15u peak)
  BLOCK_JUMP_VEL: 14.8,        // Slightly snappier defense jump
  PLAYER_MIN_SEP: 1.35,        // Soft circle separation to prevent stacking

  // ---- Ball ----
  BALL_RADIUS: 0.42,
  BALL_RESTITUTION: 0.68,
  BALL_FRICTION: 0.92,
  DRIBBLE_FREQ: 9.5,
  PICKUP_COOLDOWN: 0.28,       // Prevents instant re-grab right after a block/drop
  DROP_GRAB_HEIGHT: 3.6,       // Max height above feet to grab loose ball

  // ---- Shooting & Timing Meter ----
  SHOT_METER_SPEED: 1.48,      // Normalized sweep speed (0 -> 1)
  SHOT_SWEET_CENTER: 0.72,     // Sweet spot near peak of jump
  SHOT_SWEET_HALF_2PT: 0.125,  // Generous green zone inside 3PT arc
  SHOT_SWEET_HALF_3PT: 0.088,  // Tighter green zone behind 3PT arc
  SHOT_CONTEST_DIST: 2.8,      // Defender distance that shrinks green zone
  SHOT_CONTEST_PENALTY: 0.38,  // Shrink multiplier when contested
  SHOT_MAX_HOLD: 1.12,         // Auto-release if held too long
  SHOT_FLIGHT_TIME_2PT: 0.78,
  SHOT_FLIGHT_TIME_3PT: 1.02,
  SHOT_APEX_EXTRA_2PT: 2.1,
  SHOT_APEX_EXTRA_3PT: 3.4,

  // ---- Dunk & Alley-Oop ----
  DUNK_DURATION: 0.56,         // Stylized launch-to-slam time
  DUNK_HANG_TIME: 0.22,        // Brief heroic rim hang
  DUNK_SLOWMO_DUR: 0.08,       // Micro slow-mo duration
  DUNK_SLOWMO_SCALE: 0.3,
  ALLEY_OOP_DIST: 6.8,         // Teammate distance from opponent hoop for Alley-Oop
  ALLEY_OOP_LOB_TIME: 0.64,    // Lob time before teammate slam

  // ---- Passing ----
  PASS_TIME: 0.34,
  PASS_ARC: 1.15,

  // ---- Stealing (Anti-Spam Tuned) ----
  STEAL_LUNGE_SPEED: 16.5,
  STEAL_LUNGE_TIME: 0.24,
  STEAL_GRAB_RADIUS: 2.15,     // Generous 3D reach from defender front to ball-handler
  STEAL_COOLDOWN: 1.3,         // Player steal cooldown (s)
  STEAL_WHIFF_TIME: 0.4,       // Recovery stumble on miss (s)
  STEAL_SHIELD_TIME: 0.85,     // Immunity after steal/catch/rebound (s)
  STEAL_HITSTOP: 0.05,         // 50ms hitstop
  STEAL_STUN_TIME: 0.52,       // Victim stunned duration
  STEAL_SPEED_BOOST: 0.65,     // Thief boost duration

  // ---- Blocking ----
  BLOCK_HITSTOP: 0.06,         // 60ms hitstop
  BLOCK_RADIUS: 1.85,          // Hand/body 3D block hitbox around jump peak
  BLOCK_MIN_Y: 0.65,           // Must be airborne to block
  BLOCK_SWAT_VX: 11.5,
  BLOCK_SWAT_VY: 6.2,
  BLOCK_COOLDOWN: 0.45,

  // ---- Match Rules & Flow ----
  DEFAULT_MATCH_SECONDS: 90,
  MATCH_OPTIONS: [60, 90],
  OVERTIME_SECONDS: 20,        // Short 20s OT (sudden death next score also wins)
  SCORE_CELEBRATE_TIME: 1.25,  // Crisp post-score pause before inbound
  FIRE_STREAK_REQUIRED: 2,     // Consecutive buckets to ignite On Fire
  HIT_SHAKE_DUNK: 0.55,
  HIT_SHAKE_BLOCK: 0.32,
  HIT_SHAKE_SCORE: 0.18,

  // ---- AI Tuning ----
  AI_STEAL_COOLDOWN_MIN: 2.8,  // Fair longer cooldown for bots
  AI_STEAL_COOLDOWN_MAX: 4.0,
  AI_REACTION_MIN: 0.18,
  AI_REACTION_MAX: 0.36,
  AI_SHOT_GREEN_CHANCE_EASY: 0.42,
  AI_SHOT_GREEN_CHANCE_NORM: 0.58,
  AI_TEAMMATE_SPACING: 4.8,
  AI_DEFEND_DISTANCE: 2.2,

  // ---- Camera (elevated ~34° broadcast angle for full X/Z readability) ----
  CAM_FOV: 40,
  CAM_BASE_Z: 22.8,
  CAM_BASE_Y: 16.5,
  CAM_LOOK_Y: 1.35,
  CAM_ZOOM_DUNK: -4.0,
  CAM_ZOOM_SHOT: -1.6,
  CAM_ZOOM_STEAL: -2.2,
  CAM_ZOOM_FASTBREAK: 1.8,
  CAM_TRACK_LIMIT_X: 6.2,
};

// Existing animal indices in window.VoxelShared.ANIMALS:
// 0=Fox, 1=Penguin, 2=Duck, 6=Turtle
export const CHARACTER_ROSTER = [
  { id: 'fox', animalIndex: 0, name: 'Fox', accent: '#FF6B1A' },
  { id: 'duck', animalIndex: 2, name: 'Duck', accent: '#FFD23F' },
  { id: 'penguin', animalIndex: 1, name: 'Penguin', accent: '#3B82F6' },
  { id: 'turtle', animalIndex: 6, name: 'Turtle', accent: '#14B8A6' },
];

export const TEAMS = {
  BLUE: {
    id: 0,
    name: 'SUNSET SQUAD',
    short: 'YOU',
    hex: '#2563EB',
    color: 0x2563EB,
    lightHex: '#60A5FA',
    lightColor: 0x60A5FA,
    bandColor: 0x2563EB,
    attackDir: 1, // Attacks +X hoop (right)
  },
  CORAL: {
    id: 1,
    name: 'COOL CREW',
    short: 'CPU',
    hex: '#EF4444',
    color: 0xEF4444,
    lightHex: '#FCA5A5',
    lightColor: 0xFCA5A5,
    bandColor: 0xEF4444,
    attackDir: -1, // Attacks -X hoop (left)
  },
};

export const COLORS = {
  SKY: 0x8ED6F4,
  FOG: 0xBCE8FA,
  COURT_WOOD: 0xE8B474,
  COURT_WOOD_ALT: 0xDFA460,
  PAINT_BLUE: 0x3B82F6,
  PAINT_CORAL: 0xF45B69,
  THREE_ZONE_BLUE: 0xD89B56,
  THREE_ZONE_CORAL: 0xD89B56,
  LINE_WHITE: 0xFFF9F0,
  RIM_ORANGE: 0xFF5A1F,
  NET_WHITE: 0xFFFDF8,
  BALL_ORANGE: 0xFF6B1A,
  FIRE_ORANGE: 0xFF7B00,
  FIRE_YELLOW: 0xFFD93D,
  GREEN_PERFECT: 0x22C55E,
  SHIELD_CYAN: 0x38BDF8,
};
