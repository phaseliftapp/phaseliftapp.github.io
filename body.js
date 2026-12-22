// Body figure for the stats heat map: outlines of the right half, filled with mirrored hexagon tiles by hexBody().
// Each entry: [muscle group, path]. Coordinates are in a 100 x 206 box with the midline at x = 50.
const BODY_SHAPE = 'M42 12.5 a8 10.5 0 1 0 16 0 a8 10.5 0 1 0 -16 0 M50 22 L55 22 C55 29 57 32 62 34 C71 36 77 39 78 48 C79 55 80 61 82 69 C84 77 86 87 87.5 96 C89 100 90.5 104 88.5 107.5 C86.5 109.5 84 107.5 83 103 C80 93 76 84 74 76 C72 68 71 62 70 57 C70 67 66.5 76 66 86 C66 92 69.5 98 70 108 C70.5 124 68.5 136 66.5 146 C67.5 156 66.5 170 63.5 184 C62.5 190 63.5 193 66 197 C65 201 56.5 201 55 198 C56 190 55 176 54 164 C53 152 52 132 50.7 113 L50 113 Z';
const UPPER_ARM = 'M71.8 53.5 C75 53 77.5 54 78.2 59 C79.2 65 80.4 70 80 74.5 C77 76 75 73 73.8 68 C72.6 63 71.4 58 71.8 53.5 Z';
const BODY = {
  front: [
    ['shoulders', 'M63.5 36.2 C71 37 76 40.5 76.8 48 C77 51 74.5 52 72 51 C70.5 45.5 67.5 41.5 62.5 38.6 Z'],
    ['chest', 'M51 40.5 C55 38 61 38.5 65 41.8 C69 45.5 70.2 50 69 54 C65 59.5 56 60.5 51 57.5 Z'],
    ['biceps', UPPER_ARM],
    ['core', 'M51 61 C55 62.8 58.5 62.2 61 61 C61.5 70 61 80 60 88 C58 97 54.5 103 51 106 Z'],
    ['core', 'M63 60.2 L68.4 57.4 C68.4 67 65.5 76 64.6 86 C63.8 89 62.8 90 62.2 88.5 C63 79 63.4 70 63 60.2 Z'],
    ['legs', 'M52.3 112 C56 106 62 98.5 65.8 95 C69.3 104 69 126 66 141 C62.5 146 58.5 145 56.8 140 C54.3 130 52.8 120 52.3 112 Z'],
    ['legs', 'M56 151.5 C59.5 149.5 63.5 149.5 65.6 152 C66.2 164 64 176 62 186 C59 184 56.8 170 56 151.5 Z'],
  ],
  back: [
    ['back', 'M51 25 L53.8 25 C54.8 32 58 35.2 62 36.6 C67 41 70 47 69.3 56 C68.5 67 64.5 78 61.5 85 C58 85.5 54 87.5 51 91 Z'],
    ['shoulders', 'M64.5 36.2 C71 37 76 40.5 76.8 48 C77 51 74.5 52 72 51 C71 45.5 68.5 40.5 64.5 36.2 Z'],
    ['triceps', UPPER_ARM],
    ['legs', 'M51 95 C56 89.5 62.5 88.5 65.5 92 C68.6 99 69 107 66.5 111.5 C61.5 116 54.5 115 51 112 Z'],
    ['legs', 'M52.6 116.5 C57 118.8 63 118.2 68.3 114.5 C68.6 127 67.2 137 65 145 C61.5 147 58.5 146 57 144 C55 135 53.2 126 52.6 116.5 Z'],
    ['legs', 'M56.2 149.5 C59.5 152 63 152 65.8 148.8 C67.6 158 65.8 170 62.8 178.5 C60 178.5 58 174 57.2 168 C56.4 162 56.3 156 56.2 149.5 Z'],
  ],
};

// Tiles the figure once: returns { muscle: svg path of its hexagons }, with 'skin' for the rest of the body.
function hexBody(side) {
  const R = 2.35, W = Math.sqrt(3) * R, ctx = document.createElement('canvas').getContext('2d');
  const shape = new Path2D(BODY_SHAPE), parts = BODY[side].map(([m, d]) => [m, new Path2D(d)]);
  const corner = (x, y, r, i) => [x + r * Math.sin(i * Math.PI / 3), y - r * Math.cos(i * Math.PI / 3)];
  const out = {};
  for (let row = 0, y = 3; y < 203; row++, y += 1.5 * R) {
    for (let x = 50 + (row % 2) * W / 2; x < 92; x += W) {
      // sample the tile's centre and corners; the body part covering most of them owns the tile
      const pts = [[x, y], ...[0, 1, 2, 3, 4, 5].map(i => corner(x, y, R * .7, i))].map(([a, b]) => [50 + Math.abs(a - 50), b]);
      if (pts.filter(p => ctx.isPointInPath(shape, ...p)).length < 4) continue;
      const hits = {};
      parts.forEach(([m, path]) => { hits[m] = (hits[m] || 0) + pts.filter(p => ctx.isPointInPath(path, ...p)).length; });
      const best = Object.keys(hits).reduce((a, b) => hits[b] > hits[a] ? b : a), m = hits[best] > 2 ? best : 'skin';
      for (const cx of x > 50 ? [x, 100 - x] : [x])
        out[m] = (out[m] || '') + 'M' + [0, 1, 2, 3, 4, 5].map(i => corner(cx, y, R * .88, i).map(n => n.toFixed(2)).join(' ')).join('L') + 'Z';
    }
  }
  return out;
}
