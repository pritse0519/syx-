export interface ParticlePoint {
  x: number;
  y: number;
  z: number;
  color: [number, number, number]; // RGB 0-1
  alpha: number;
}

export type AppMode = 'SETUP' | 'EXPERIENCE';
export type ParticleState = 'METEOR' | 'ASSEMBLED' | 'EXPLODING' | 'TEXT_BLOOM';

export interface AppState {
  images: string[];
  text: string;
  mode: AppMode;
  currentImageIndex: number;
  particleState: ParticleState;
  gestureFeedback: string;
}
