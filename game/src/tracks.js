// tracks.js — the three circuits as closed control-point loops.
// Each loop is smoothed into a 720-sample centreline by track.js (Catmull-Rom).
// Coordinates are world units; the start/finish line sits at control point 0
// and the cars run counter-clockwise. Shapes are original, drawn for this game.
// Circuits are compact (~1,700 units a lap) so a lap takes ~40 s and a
// 3-lap race ~2 minutes.

// EMBER RIDGE — fast ridge circuit. A long main straight, a fast kink, a
// tight hairpin at the far end, flowing S-curves, then a left sweeper home.
export const TRACK_POINTS = {
  ridge: [
    [0, -252], [156, -258], [282, -198], [312, -72], [258, 36],
    [312, 156], [258, 252], [108, 282], [-48, 258], [-156, 282],
    [-258, 198], [-282, 72], [-216, -24], [-282, -144], [-180, -240],
  ],
  // HARBOUR LIGHTS — tight street circuit. Mostly ninety-degree corners,
  // a chicane through the middle, walls close on both sides. Rewards
  // braking early and a car that can accelerate out of slow corners.
  harbour: [
    [0, -198], [144, -198], [216, -138], [216, -24], [132, 24],
    [216, 90], [216, 198], [108, 228], [0, 192], [-108, 228],
    [-216, 198], [-234, 78], [-156, 24], [-234, -48], [-234, -156], [-120, -198],
  ],
  // SWITCHBACK PASS — mountain switchbacks. Hairpin after hairpin: the
  // slowest, most technical track. Grip and acceleration beat top speed.
  switchback: [
    [0, -216], [132, -198], [198, -126], [90, -78], [198, -12],
    [84, 36], [198, 96], [84, 150], [198, 204], [72, 240],
    [-72, 216], [-180, 156], [-78, 102], [-192, 36], [-78, -18],
    [-192, -84], [-84, -144], [-180, -198],
  ],
};

// Decorations placed by the renderer: [x, y, kind] in world units, per track.
// kind: 'tree' | 'stand' | 'rock' | 'crane' | 'lamp'. Positions sit outside
// the asphalt so they never block the road.
export const TRACK_DECOR = {
  ridge: [
    [72, -312, 'stand'], [-72, -312, 'stand'], [372, -156, 'tree'], [372, 72, 'tree'],
    [-336, -96, 'tree'], [-336, 180, 'tree'], [36, 336, 'tree'], [-156, 336, 'tree'],
    [372, 228, 'rock'], [-36, 72, 'tree'], [180, 72, 'tree'], [-108, -72, 'tree'],
  ],
  harbour: [
    [282, -198, 'crane'], [282, 24, 'crane'], [-288, -156, 'crane'], [36, 282, 'lamp'],
    [-156, 282, 'lamp'], [132, -258, 'lamp'], [-36, -258, 'lamp'], [282, 144, 'lamp'],
    [-288, 144, 'lamp'], [36, 72, 'lamp'],
  ],
  switchback: [
    [258, -198, 'rock'], [258, 36, 'rock'], [258, 156, 'rock'], [-252, -144, 'rock'],
    [-252, 96, 'rock'], [36, -276, 'rock'], [-36, 288, 'rock'], [132, 288, 'tree'],
    [-132, -264, 'tree'], [24, -24, 'tree'], [-24, 180, 'tree'], [144, -72, 'tree'],
  ],
};
