export interface RenderQualityInput {
  isSoftwareGl: boolean;
  viewportWidth: number;
  devicePixelRatio: number;
  isCoarsePointer: boolean;
}
export interface RenderQualityProfile {
  isCompactViewport: boolean;
  antialias: boolean;
  maxPixelRatio: number;
  minPixelRatio: number;
}
/** Mobile/coarse-pointer devices use the lightweight path even in landscape. */
export function getRenderQualityProfile(input: RenderQualityInput): RenderQualityProfile {
  const compact = input.viewportWidth < 900 || input.isCoarsePointer;
  const dpr = Number.isFinite(input.devicePixelRatio) && input.devicePixelRatio > 0 ? input.devicePixelRatio : 1;
  const maxPixelRatio = Math.min(dpr, input.isSoftwareGl ? 0.9 : compact ? 1.25 : 1.5);
  const minBase = input.isSoftwareGl ? 0.65 : compact ? 0.78 : 0.9;
  return { isCompactViewport: compact, antialias: !input.isSoftwareGl && !compact, maxPixelRatio, minPixelRatio: Math.min(minBase, maxPixelRatio) };
}
