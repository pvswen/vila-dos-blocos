import * as THREE from 'three';

export interface MaterialPalette {
  grassHub: THREE.MeshStandardMaterial;
  grassMouse: THREE.MeshStandardMaterial;
  grassNumbers: THREE.MeshStandardMaterial;
  grassLetters: THREE.MeshStandardMaterial;
  grassWords: THREE.MeshStandardMaterial;
  grassStories: THREE.MeshStandardMaterial;
  grassMusic: THREE.MeshStandardMaterial;
  grassLogic: THREE.MeshStandardMaterial;
  earthCliff: THREE.MeshStandardMaterial;
  sandRim: THREE.MeshStandardMaterial;
  plazaStone: THREE.MeshStandardMaterial;
  wood: THREE.MeshStandardMaterial;
  woodDark: THREE.MeshStandardMaterial;
  stone: THREE.MeshStandardMaterial;
  water: THREE.MeshStandardMaterial;
  foam: THREE.MeshBasicMaterial;
  skin: THREE.MeshStandardMaterial;
  darkInk: THREE.MeshStandardMaterial;
  white: THREE.MeshStandardMaterial;
  gold: THREE.MeshStandardMaterial;
  contactShadow: THREE.MeshBasicMaterial;
  portalGlowMouse: THREE.MeshStandardMaterial;
  portalGlowNumbers: THREE.MeshStandardMaterial;
  portalGlowLetters: THREE.MeshStandardMaterial;
  portalGlowWords: THREE.MeshStandardMaterial;
  portalGlowStories: THREE.MeshStandardMaterial;
  portalGlowMusic: THREE.MeshStandardMaterial;
  portalGlowLogic: THREE.MeshStandardMaterial;
}

function createContactShadowTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    const grad = ctx.createRadialGradient(32, 32, 4, 32, 32, 30);
    grad.addColorStop(0, 'rgba(15, 23, 42, 0.42)');
    grad.addColorStop(0.6, 'rgba(15, 23, 42, 0.16)');
    grad.addColorStop(1, 'rgba(15, 23, 42, 0.0)');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, size, size);
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createBlockyGrassTexture(baseHex: string, speckHex: string): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = baseHex;
    ctx.fillRect(0, 0, size, size);
    ctx.fillStyle = speckHex;
    for (let y = 0; y < size; y += 8) {
      for (let x = 0; x < size; x += 8) {
        if (((x * 7 + y * 13) % 11) < 3) {
          ctx.fillRect(x, y, 4, 4);
        }
      }
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(4, 4);
  tex.magFilter = THREE.NearestFilter;
  return tex;
}

function createPlazaStoneTexture(): THREE.CanvasTexture {
  const size = 64;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d');
  if (ctx) {
    ctx.fillStyle = '#f3e3b8';
    ctx.fillRect(0, 0, size, size);
    ctx.strokeStyle = 'rgba(180, 140, 90, 0.25)';
    ctx.lineWidth = 2;
    for (let i = 0; i <= size; i += 16) {
      ctx.beginPath();
      ctx.moveTo(i, 0);
      ctx.lineTo(i, size);
      ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(0, i);
      ctx.lineTo(size, i);
      ctx.stroke();
    }
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 3);
  return tex;
}

export function createPalette(maxAnisotropy = 1): {
  palette: MaterialPalette;
  oceanUniforms: { uTime: { value: number } };
  dispose: () => void;
} {
  const shadowTex = createContactShadowTexture();
  const plazaTex = createPlazaStoneTexture();
  plazaTex.anisotropy = maxAnisotropy;

  const grassTextures: THREE.CanvasTexture[] = [];
  const grassMat = (baseHex: string, speckHex: string) => {
    const tex = createBlockyGrassTexture(baseHex, speckHex);
    tex.anisotropy = maxAnisotropy;
    grassTextures.push(tex);
    return new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: tex,
      roughness: 0.88,
      metalness: 0.02,
      flatShading: true,
    });
  };

  const std = (
    color: number,
    roughness = 0.8,
    metalness = 0.04,
    emissive = 0x000000,
    emissiveIntensity = 0
  ) =>
    new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      flatShading: true,
      emissive,
      emissiveIntensity,
    });

  const oceanUniforms = { uTime: { value: 0 } };
  const waterMat = new THREE.MeshStandardMaterial({
    color: 0x0284c7,
    roughness: 0.34,
    metalness: 0.1,
    flatShading: true,
  });
  waterMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = oceanUniforms.uTime;
    shader.vertexShader =
      'uniform float uTime;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `#include <begin_vertex>
         transformed.z += sin(position.x * 0.14 + uTime * 1.4) * 0.18 + cos(position.y * 0.14 + uTime * 1.1) * 0.16;`
      );
  };

  const palette: MaterialPalette = {
    grassHub: grassMat('#52c967', '#43b358'),
    grassMouse: grassMat('#4ade80', '#22c55e'),
    grassNumbers: grassMat('#2dd4bf', '#14b8a6'),
    grassLetters: grassMat('#84cc16', '#65a30d'),
    grassWords: grassMat('#34d399', '#10b981'),
    grassStories: grassMat('#6ee7b7', '#34d399'),
    grassMusic: grassMat('#60e89a', '#22c55e'),
    grassLogic: grassMat('#5eead4', '#14b8a6'),
    earthCliff: std(0xa86e44, 0.92, 0.02),
    sandRim: std(0xf3d49b, 0.9, 0.02),
    plazaStone: new THREE.MeshStandardMaterial({
      color: 0xffffff,
      map: plazaTex,
      roughness: 0.85,
      flatShading: true,
    }),
    wood: std(0xb97a45, 0.82, 0.03),
    woodDark: std(0x7c4a21, 0.85, 0.03),
    stone: std(0xcbd5e1, 0.78, 0.05),
    water: waterMat,
    foam: new THREE.MeshBasicMaterial({
      color: 0xe0f2fe,
      transparent: true,
      opacity: 0.68,
      depthWrite: false,
    }),
    skin: std(0xfcd5b5, 0.7, 0.02),
    darkInk: std(0x1e293b, 0.6, 0.05),
    white: std(0xffffff, 0.65, 0.04),
    gold: std(0xfacc15, 0.28, 0.55, 0xca8a04, 0.2),
    contactShadow: new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      depthWrite: false,
      opacity: 0.85,
    }),
    portalGlowMouse: std(0x38bdf8, 0.28, 0.15, 0x0284c7, 0.5),
    portalGlowNumbers: std(0x10b981, 0.28, 0.15, 0x059669, 0.5),
    portalGlowLetters: std(0xfbbf24, 0.28, 0.15, 0xd97706, 0.5),
    portalGlowWords: std(0xf472b6, 0.28, 0.15, 0xdb2777, 0.5),
    portalGlowStories: std(0xa78bfa, 0.28, 0.15, 0x7c3aed, 0.5),
    portalGlowMusic: std(0xf87171, 0.28, 0.15, 0xdc2626, 0.5),
    portalGlowLogic: std(0x22d3ee, 0.28, 0.15, 0x0891b2, 0.55),
  };

  const dispose = () => {
    shadowTex.dispose();
    plazaTex.dispose();
    grassTextures.forEach((t) => t.dispose());
    Object.values(palette).forEach((mat) => mat.dispose());
  };

  return { palette, oceanUniforms, dispose };
}
