import type { QualityPreset } from '../learning/types';

export interface ResolvedQuality {
  level: 'low' | 'medium';
  pixelRatio: number;
  antialias: boolean;
  isSoftwareGl: boolean;
  foliageScale: number;
}

export function detectSoftwareWebGL(): boolean {
  if (typeof document === 'undefined') return false;
  try {
    const canvas = document.createElement('canvas');
    const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
    if (!gl) return true;
    const ext = gl.getExtension('WEBGL_debug_renderer_info');
    const param = ext ? ext.UNMASKED_RENDERER_WEBGL : gl.RENDERER;
    const gpu = String(gl.getParameter(param) || '');
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return /SwiftShader|llvmpipe|softpipe|Software|Basic Render|WARP/i.test(gpu);
  } catch {
    return false;
  }
}

export function resolveQuality(preset: QualityPreset, isSoftwareGl: boolean, autoDowngraded = false): ResolvedQuality {
  if (isSoftwareGl) {
    return {
      level: 'low',
      pixelRatio: 1,
      antialias: false,
      isSoftwareGl: true,
      foliageScale: 1,
    };
  }
  const effective: 'low' | 'medium' =
    preset === 'low' || (preset === 'auto' && autoDowngraded) ? 'low' : 'medium';

  return {
    level: effective,
    pixelRatio: effective === 'low' ? 1 : Math.min(typeof window !== 'undefined' ? window.devicePixelRatio : 1, 1.5),
    antialias: effective === 'medium',
    isSoftwareGl: false,
    foliageScale: effective === 'low' ? 0.85 : 1,
  };
}
