import React, { useMemo, useRef, useEffect, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { ParticlePoint, ParticleState } from '../types';

interface ParticleSystemProps {
  targetPoints: ParticlePoint[];
  state: ParticleState;
}

const COUNT = 8000;

export const ParticleSystem: React.FC<ParticleSystemProps> = ({ targetPoints, state }) => {
  const pointsRef = useRef<THREE.Points>(null);
  
  // Store current physics state
  const particles = useMemo(() => {
    const pos = new Float32Array(COUNT * 3);
    const col = new Float32Array(COUNT * 3);
    const vels = new Float32Array(COUNT * 3); // Velocities
    
    // Initial random positions (Meteor shower setup)
    for (let i = 0; i < COUNT; i++) {
      pos[i * 3] = (Math.random() - 0.5) * 50;
      pos[i * 3 + 1] = (Math.random() - 0.5) * 50;
      pos[i * 3 + 2] = (Math.random() - 0.5) * 20;
      
      // Meteors are colorful
      const color = new THREE.Color().setHSL(Math.random(), 0.8, 0.8);
      col[i * 3] = color.r;
      col[i * 3 + 1] = color.g;
      col[i * 3 + 2] = color.b;

      vels[i * 3] = (Math.random() - 0.5) * 0.2;
      vels[i * 3 + 1] = -Math.random() * 0.5 - 0.1; // Falling down
      vels[i * 3 + 2] = 0;
    }
    return { pos, col, vels };
  }, []);

  const geometryRef = useRef<THREE.BufferGeometry>(null);

  useFrame((stateObj) => {
    if (!geometryRef.current || !pointsRef.current) return;

    const { pos, col, vels } = particles;
    const positions = geometryRef.current.attributes.position.array as Float32Array;
    const colors = geometryRef.current.attributes.color.array as Float32Array;
    
    const time = stateObj.clock.getElapsedTime();

    for (let i = 0; i < COUNT; i++) {
      const i3 = i * 3;
      
      if (state === 'METEOR') {
        // Meteor Shower Logic
        positions[i3] += vels[i3]; // X drift
        positions[i3 + 1] += vels[i3 + 1]; // Fall down
        
        // Reset if out of bounds
        if (positions[i3 + 1] < -20) {
          positions[i3] = (Math.random() - 0.5) * 40;
          positions[i3 + 1] = 20;
          vels[i3 + 1] = -Math.random() * 0.5 - 0.2;
        }

        // Color twinkling
        const hue = (time * 0.1 + i * 0.001) % 1;
        const c = new THREE.Color().setHSL(hue, 1, 0.7);
        colors[i3] = c.r;
        colors[i3 + 1] = c.g;
        colors[i3 + 2] = c.b;

      } else if (state === 'ASSEMBLED' || state === 'TEXT_BLOOM') {
        // Move towards target
        const target = targetPoints[i] || { x: 0, y: 0, z: 0, color: [1,1,1] };
        
        // Attraction force
        const dx = target.x - positions[i3];
        const dy = target.y - positions[i3 + 1];
        const dz = target.z - positions[i3 + 2];
        
        // Simple lerp for smooth assembly
        positions[i3] += dx * 0.05;
        positions[i3 + 1] += dy * 0.05;
        positions[i3 + 2] += dz * 0.05;

        // Add slight noise/hover effect
        positions[i3] += Math.sin(time * 2 + i) * 0.005;
        positions[i3 + 1] += Math.cos(time * 3 + i) * 0.005;

        // Color Lerp
        colors[i3] += (target.color[0] - colors[i3]) * 0.05;
        colors[i3 + 1] += (target.color[1] - colors[i3 + 1]) * 0.05;
        colors[i3 + 2] += (target.color[2] - colors[i3 + 2]) * 0.05;

      } else if (state === 'EXPLODING') {
        // Move outwards from center
        // We use the stored velocity if available, or generate new outward velocity
        
        // Vector from center (approx 0,0)
        const mx = positions[i3];
        const my = positions[i3 + 1];
        const dist = Math.sqrt(mx*mx + my*my) + 0.1;
        
        const force = 0.5;
        positions[i3] += (mx / dist) * force + (Math.random() - 0.5) * 0.2;
        positions[i3 + 1] += (my / dist) * force + (Math.random() - 0.5) * 0.2;
        positions[i3 + 2] += (Math.random() - 0.5) * 0.5;

        // Fade to fire color
        colors[i3] += (1.0 - colors[i3]) * 0.1; // Red/Orange
        colors[i3 + 1] += (0.5 - colors[i3 + 1]) * 0.1;
        colors[i3 + 2] += (0.0 - colors[i3 + 2]) * 0.1;
      }
    }

    geometryRef.current.attributes.position.needsUpdate = true;
    geometryRef.current.attributes.color.needsUpdate = true;
  });

  return (
    <points ref={pointsRef}>
      <bufferGeometry ref={geometryRef}>
        <bufferAttribute
          attach="attributes-position"
          count={particles.pos.length / 3}
          array={particles.pos}
          itemSize={3}
        />
        <bufferAttribute
          attach="attributes-color"
          count={particles.col.length / 3}
          array={particles.col}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={0.15}
        vertexColors
        transparent
        opacity={0.9}
        blending={THREE.AdditiveBlending}
        sizeAttenuation={true}
        depthWrite={false}
      />
    </points>
  );
};
