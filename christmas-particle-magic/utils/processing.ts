import { ParticlePoint } from '../types';

// Constants
const PARTICLE_COUNT = 8000; // Fixed pool of particles
const CANVAS_SIZE = 128; // Downsample for performance

export const getImageParticles = (src: string): Promise<ParticlePoint[]> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "Anonymous";
    img.onload = () => {
      const canvas = document.createElement('canvas');
      canvas.width = CANVAS_SIZE;
      canvas.height = CANVAS_SIZE;
      const ctx = canvas.getContext('2d');
      if (!ctx) return resolve([]);

      // Draw image centered and contained
      const scale = Math.min(CANVAS_SIZE / img.width, CANVAS_SIZE / img.height);
      const w = img.width * scale;
      const h = img.height * scale;
      const x = (CANVAS_SIZE - w) / 2;
      const y = (CANVAS_SIZE - h) / 2;

      ctx.drawImage(img, x, y, w, h);
      const data = ctx.getImageData(0, 0, CANVAS_SIZE, CANVAS_SIZE).data;

      const points: ParticlePoint[] = [];
      
      // Grid based sampling for structure
      for (let i = 0; i < CANVAS_SIZE; i += 1) {
        for (let j = 0; j < CANVAS_SIZE; j += 1) {
          const idx = (j * CANVAS_SIZE + i) * 4;
          const r = data[idx];
          const g = data[idx + 1];
          const b = data[idx + 2];
          const a = data[idx + 3];

          if (a > 128) { // Only opaque pixels
            points.push({
              x: (i - CANVAS_SIZE / 2) / 10, // Scale down to 3D world units
              y: -(j - CANVAS_SIZE / 2) / 10, // Flip Y for standard coord system
              z: 0,
              color: [r / 255, g / 255, b / 255],
              alpha: 1
            });
          }
        }
      }
      resolve(points);
    };
    img.src = src;
  });
};

export const getTextParticles = (text: string): Promise<ParticlePoint[]> => {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 128;
    const ctx = canvas.getContext('2d');
    if (!ctx) return resolve([]);

    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, 256, 128);
    ctx.font = 'bold 40px Arial';
    ctx.fillStyle = '#ff0055'; // Pinkish red for heart/love
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(text, 128, 64);

    const data = ctx.getImageData(0, 0, 256, 128).data;
    const points: ParticlePoint[] = [];

    for (let i = 0; i < 256; i += 2) {
      for (let j = 0; j < 128; j += 2) {
        const idx = (j * 256 + i) * 4;
        if (data[idx] > 50) { // Check Red channel mainly
          points.push({
            x: (i - 128) / 8,
            y: -(j - 64) / 8,
            z: 0,
            color: [1, 0.2, 0.5],
            alpha: 1
          });
        }
      }
    }
    resolve(points);
  });
};

// Normalize point arrays to match fixed pool size
export const normalizePoints = (points: ParticlePoint[]): ParticlePoint[] => {
  if (points.length === 0) return [];
  const result: ParticlePoint[] = [];
  for (let i = 0; i < PARTICLE_COUNT; i++) {
    const p = points[i % points.length]; // Recycle points if not enough
    // Add slight jitter to recycled points to prevent clumps
    result.push({
        ...p,
        x: p.x + (Math.random() - 0.5) * 0.1,
        y: p.y + (Math.random() - 0.5) * 0.1
    });
  }
  return result;
};
