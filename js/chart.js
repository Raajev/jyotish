// North Indian (diamond) chart renderer. Pure SVG, no dependencies.
// Houses are fixed positions; signs rotate with the lagna.

const NS = 'http://www.w3.org/2000/svg';

// House polygons on a 400x400 canvas. House 1 is the top-center rhombus,
// houses proceed counter-clockwise.
const HOUSE_POLYS = [
  [[200, 0], [300, 100], [200, 200], [100, 100]],    // 1
  [[0, 0], [200, 0], [100, 100]],                    // 2
  [[0, 0], [100, 100], [0, 200]],                    // 3
  [[0, 200], [100, 100], [200, 200], [100, 300]],    // 4
  [[0, 200], [0, 400], [100, 300]],                  // 5
  [[0, 400], [100, 300], [200, 400]],                // 6
  [[200, 400], [100, 300], [200, 200], [300, 300]],  // 7
  [[200, 400], [300, 300], [400, 400]],              // 8
  [[400, 400], [300, 300], [400, 200]],              // 9
  [[400, 200], [300, 300], [200, 200], [300, 100]],  // 10
  [[400, 200], [300, 100], [400, 0]],                // 11
  [[200, 0], [400, 0], [300, 100]],                  // 12
];

// Where planet text goes in each house, and where the rasi number goes.
const PLANET_POS = [
  [200, 95], [100, 36], [36, 100], [105, 200], [36, 300], [100, 366],
  [200, 305], [300, 366], [364, 300], [295, 200], [364, 100], [300, 36],
];
const RASI_POS = [
  [200, 178], [100, 80], [80, 100], [178, 200], [80, 300], [100, 322],
  [200, 222], [300, 322], [322, 300], [222, 200], [322, 100], [300, 80],
];

function el(name, attrs, text) {
  const e = document.createElementNS(NS, name);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  if (text !== undefined) e.textContent = text;
  return e;
}

// ascRasi: 0-11 sign index of house 1.
// occupants: array of 12 arrays (by rasi index) of labels like "Su 12°" or "Ma(R)".
export function renderNorthIndian(container, ascRasi, occupants) {
  container.textContent = '';
  const svg = el('svg', { viewBox: '-4 -4 408 408', role: 'img' });

  for (let h = 0; h < 12; h++) {
    const pts = HOUSE_POLYS[h].map(p => p.join(',')).join(' ');
    svg.appendChild(el('polygon', {
      points: pts, fill: 'none', stroke: 'var(--chart-line)', 'stroke-width': 2,
      'stroke-linejoin': 'round',
    }));
  }

  for (let h = 0; h < 12; h++) {
    const rasi = (ascRasi + h) % 12;
    svg.appendChild(el('text', {
      x: RASI_POS[h][0], y: RASI_POS[h][1],
      'text-anchor': 'middle', 'dominant-baseline': 'middle',
      'font-size': 13, fill: 'var(--muted)',
    }, String(rasi + 1)));

    const labels = occupants[rasi] || [];
    const [cx, cy] = PLANET_POS[h];
    const lineH = 15;
    const startY = cy - ((labels.length - 1) * lineH) / 2;
    labels.forEach((label, i) => {
      svg.appendChild(el('text', {
        x: cx, y: startY + i * lineH,
        'text-anchor': 'middle', 'dominant-baseline': 'middle',
        'font-size': 13, 'font-weight': 600, fill: 'var(--chart-planet)',
      }, label));
    });
  }

  container.appendChild(svg);
}
