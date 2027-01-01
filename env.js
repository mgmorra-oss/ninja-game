// Moonlit Shadow — CC0 surface maps and Edo dressing helpers.
// Color and normal maps are ambientCG CC0 textures, compressed for the browser.
import * as THREE from 'three';

const loader = new THREE.TextureLoader();

function map(url, repeat, srgb = true) {
  const t = loader.load(url);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repeat[0], repeat[1]);
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function loadEnvMaps() {
  return {
    paving: map('assets/tex/paving.jpg', [7.0, 130]),
    pavingN: map('assets/tex/paving_n.jpg', [7.0, 130], false),
    roof: map('assets/tex/roof.jpg', [3.4, 2.6]),
    roofN: map('assets/tex/roof_n.jpg', [3.4, 2.6], false),
    siding: map('assets/tex/siding.jpg', [2.2, 1.4]),
    planks: map('assets/tex/planks.jpg', [1.6, 2.4]),
    plaster: map('assets/tex/plaster.jpg', [1.8, 1.6]),
    bark: map('assets/tex/bark.jpg', [1.2, 2.4]),
    grass: map('assets/tex/grass.jpg', [90, 90]),
    rock: map('assets/tex/rock.jpg', [2.4, 1.6]),
    rockN: map('assets/tex/rock_n.jpg', [2.4, 1.6], false),
    tatami: map('assets/tex/tatami.jpg', [1, 1])
  };
}

export function applyMap(mat, colorMap, normalMap) {
  if (!mat) return mat;
  if (colorMap) mat.map = colorMap;
  if (normalMap && 'normalMap' in mat) {
    mat.normalMap = normalMap;
    mat.normalScale = new THREE.Vector2(0.55, 0.55);
  }
  mat.needsUpdate = true;
  return mat;
}

export function needleCard() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 90; i++) {
    const px = 18 + Math.random() * 92;
    const py = 10 + Math.random() * 108;
    const len = 10 + Math.random() * 22;
    const ang = -0.9 + Math.random() * 1.8;
    x.strokeStyle = `rgba(${28 + Math.random() * 30 | 0},${70 + Math.random() * 40 | 0},${42 + Math.random() * 24 | 0},${0.55 + Math.random() * 0.4})`;
    x.lineWidth = 1.1 + Math.random();
    x.beginPath();
    x.moveTo(px, py);
    x.lineTo(px + Math.cos(ang) * len, py + Math.sin(ang) * len);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function blossomCard() {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 128, 128);
  for (let i = 0; i < 46; i++) {
    const px = 16 + Math.random() * 96;
    const py = 16 + Math.random() * 96;
    const r = 4 + Math.random() * 7;
    x.fillStyle = `rgba(${230 + Math.random() * 25 | 0},${150 + Math.random() * 50 | 0},${170 + Math.random() * 40 | 0},${0.55 + Math.random() * 0.4})`;
    x.beginPath();
    x.ellipse(px, py, r, r * 0.72, Math.random() * 3, 0, Math.PI * 2);
    x.fill();
  }
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function leafCard() {
  const c = document.createElement('canvas');
  c.width = 64;
  c.height = 128;
  const x = c.getContext('2d');
  x.clearRect(0, 0, 64, 128);
  x.fillStyle = '#3f7a3a';
  x.beginPath();
  x.moveTo(32, 6);
  x.quadraticCurveTo(60, 50, 34, 122);
  x.quadraticCurveTo(8, 54, 32, 6);
  x.fill();
  x.strokeStyle = '#2a5428';
  x.lineWidth = 2;
  x.beginPath();
  x.moveTo(32, 10);
  x.lineTo(33, 116);
  x.stroke();
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
