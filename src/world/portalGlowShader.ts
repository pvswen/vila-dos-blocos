import * as THREE from 'three';

/**
 * Lightweight instanced vertex shader for portal glow effects.
 * Compatible with Three.js InstancedMesh (USE_INSTANCING) and WebGL 1/2 low-end GPUs.
 */
export const PORTAL_GLOW_VERTEX_SHADER = /* glsl */ `
  attribute vec3 aColor;
  attribute vec3 aState;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vState;

  void main() {
    vUv = uv;
    vColor = aColor;
    vState = aState;

    vec4 localPosition = vec4(position, 1.0);
    #ifdef USE_INSTANCING
      localPosition = instanceMatrix * localPosition;
    #endif
    gl_Position = projectionMatrix * modelViewMatrix * localPosition;
  }
`;

/**
 * Vertical portal curtain shader:
 * Soft elliptical vignette + gentle upward shimmer + smooth heartbeat pulse.
 * Uses simple math (no loops, no texture lookups) for fast execution on weak GPUs.
 */
export const PORTAL_VEIL_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReducedMotion;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vState;

  void main() {
    float unlocked = vState.x;
    if (unlocked < 0.5) discard;

    float highlight = vState.y;
    float phase = vState.z;

    vec2 centered = (vUv - vec2(0.5, 0.48)) * vec2(2.05, 1.85);
    float dist = length(centered);

    // Soft rounded portal silhouette fading cleanly to zero at edges
    float edgeMask = 1.0 - smoothstep(0.48, 0.98, dist);
    float innerCore = 1.0 - smoothstep(0.0, 0.62, dist);

    // Gentle pulse + soft rising wave (static calm glow when reducedMotion is enabled)
    float motionScale = 1.0 - uReducedMotion;
    float pulse = 0.78 + 0.22 * sin(uTime * 2.5 + phase) * motionScale;
    float wave = 0.14 * sin(vUv.y * 9.0 - uTime * 3.2 + phase) * motionScale;

    float glowStrength = (edgeMask * (0.52 + wave) + innerCore * 0.42) * pulse * (1.0 + highlight * 0.35);
    vec3 warmCenter = vec3(1.0, 0.99, 0.90);
    vec3 col = mix(vColor, warmCenter, innerCore * 0.55 + highlight * 0.18);

    float alpha = clamp(glowStrength * edgeMask, 0.0, 0.80) * unlocked;
    gl_FragColor = vec4(col, alpha);
  }
`;

/**
 * Ground radial aura shader:
 * Soft expanding pulse ring + warm center glow around unlocked portals.
 */
export const PORTAL_AURA_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uReducedMotion;

  varying vec2 vUv;
  varying vec3 vColor;
  varying vec3 vState;

  void main() {
    float unlocked = vState.x;
    if (unlocked < 0.5) discard;

    float highlight = vState.y;
    float phase = vState.z;

    float dist = length((vUv - vec2(0.5)) * 2.0);
    float outerFade = 1.0 - smoothstep(0.28, 0.98, dist);

    float motionScale = 1.0 - uReducedMotion;
    float pulse = 0.76 + 0.24 * sin(uTime * 2.5 + phase) * motionScale;

    // Gentle outward traveling ripple ring
    float ringPos = mix(0.62, fract(uTime * 0.38 + phase * 0.15915), motionScale);
    float ringBand = 1.0 - smoothstep(0.0, 0.18, abs(dist - ringPos));
    float ringFade = (1.0 - ringPos) * ringBand * 0.55;

    float baseGlow = outerFade * (0.45 + 0.25 * (1.0 - dist));
    float intensity = (baseGlow + ringFade * outerFade) * pulse * (1.0 + highlight * 0.38);

    vec3 col = mix(vColor, vec3(1.0, 0.98, 0.88), ringFade * 0.65 + highlight * 0.15);
    float alpha = clamp(intensity, 0.0, 0.72) * unlocked;
    gl_FragColor = vec4(col, alpha);
  }
`;

export interface PortalGlowUniforms {
  uTime: { value: number };
  uReducedMotion: { value: number };
}

export function createPortalVeilShaderMaterial(sharedUniforms: PortalGlowUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uReducedMotion: sharedUniforms.uReducedMotion,
    },
    vertexShader: PORTAL_GLOW_VERTEX_SHADER,
    fragmentShader: PORTAL_VEIL_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}

export function createPortalAuraShaderMaterial(sharedUniforms: PortalGlowUniforms): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: sharedUniforms.uTime,
      uReducedMotion: sharedUniforms.uReducedMotion,
    },
    vertexShader: PORTAL_GLOW_VERTEX_SHADER,
    fragmentShader: PORTAL_AURA_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
  });
}
