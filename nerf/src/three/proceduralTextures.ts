import * as THREE from 'three';
import { ArenaId } from '../types/game';

export function createArenaFloorTexture(arenaId: ArenaId, maxAnisotropy = 4): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  if (arenaId === 'pinball') {
    ctx.fillStyle = '#0F1A33';
    ctx.fillRect(0, 0, 512, 512);
    // Arcade circuit grid
    ctx.strokeStyle = 'rgba(29, 107, 255, 0.28)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= 512; i += 64) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, 512);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(512, i);
      ctx.stroke();
    }
    // Pinball lane chevrons
    ctx.strokeStyle = 'rgba(255, 90, 31, 0.22)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.arc(256, 256, 120, 0, Math.PI * 2);
    ctx.stroke();
  } else if (arenaId === 'castle') {
    ctx.fillStyle = '#2A3342';
    ctx.fillRect(0, 0, 512, 512);
    const brickW = 128;
    const brickH = 64;
    for (let row = 0; row < 8; row++) {
      const offset = (row % 2) * (brickW / 2);
      for (let col = -1; col < 5; col++) {
        const shade = 40 + ((row * 7 + col * 13) % 16);
        ctx.fillStyle = `rgb(${shade}, ${shade + 8}, ${shade + 20})`;
        ctx.fillRect(col * brickW + offset + 3, row * brickH + 3, brickW - 6, brickH - 6);
      }
    }
  } else if (arenaId === 'oldtown') {
    ctx.fillStyle = '#7C5332';
    ctx.fillRect(0, 0, 512, 512);
    // Sandy desert ground with subtle wagon tracks / dust grain
    for (let i = 0; i < 650; i++) {
      const x = (i * 73) % 512;
      const y = (i * 137) % 512;
      ctx.fillStyle = i % 2 === 0 ? 'rgba(245, 198, 130, 0.14)' : 'rgba(65, 36, 15, 0.18)';
      ctx.fillRect(x, y, 4 + (i % 5), 3);
    }
    ctx.strokeStyle = 'rgba(250, 204, 21, 0.12)';
    ctx.lineWidth = 2;
    ctx.strokeRect(16, 16, 480, 480);
  } else {
    // Temple carved moss tiles
    ctx.fillStyle = '#1B3A34';
    ctx.fillRect(0, 0, 512, 512);
    ctx.strokeStyle = '#0F2622';
    ctx.lineWidth = 4;
    for (let x = 0; x < 512; x += 128) {
      for (let y = 0; y < 512; y += 128) {
        ctx.fillStyle = ((x + y) / 128) % 2 === 0 ? '#1F433B' : '#183630';
        ctx.fillRect(x + 3, y + 3, 122, 122);
        ctx.strokeStyle = 'rgba(132, 204, 22, 0.16)';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 18, y + 18, 92, 92);
      }
    }
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(16, 16);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAnisotropy;
  return tex;
}

export function createContactShadowTexture(): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 128;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(0, 0, 0, 0.6)');
  grad.addColorStop(0.6, 'rgba(0, 0, 0, 0.25)');
  grad.addColorStop(1, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createSkyGradientTexture(topColor: string, bottomColor: string): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 32;
  canvas.height = 256;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0, topColor);
  grad.addColorStop(0.65, bottomColor);
  grad.addColorStop(1, bottomColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 32, 256);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
