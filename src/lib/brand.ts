export const DEFAULT_LOGO_URL = "/brand/kolam-mandala-logo.png";
export const DEFAULT_POOL_PHOTO_URL = "/images/kolam-mandala-pool.jpg";
export const DEFAULT_HERO_VIDEO_URL = "/videos/hero-vidio.mp4";

/**
 * Resolves the active Kolam Mandala logo URL, upgrading empty or legacy studio defaults
 * to the canonical transparent-background emblem.
 */
export function resolveBrandLogoUrl(configuredUrl?: string | null): string {
  const trimmed = String(configuredUrl || "").trim();
  if (!trimmed || trimmed === "/brand/kolam-mandala-logo-studio.png") {
    return DEFAULT_LOGO_URL;
  }
  return trimmed;
}

/**
 * Resolves the active Kolam Mandala pool photo URL, falling back to the canonical
 * local pool photo when no custom URL is configured.
 */
export function resolvePoolPhotoUrl(configuredUrl?: string | null): string {
  const trimmed = String(configuredUrl || "").trim();
  return trimmed || DEFAULT_POOL_PHOTO_URL;
}

/**
 * Resolves the active Kolam Mandala hero video URL, falling back to the canonical
 * local hero video when no custom URL is configured.
 */
export function resolveHeroVideoUrl(configuredUrl?: string | null): string {
  const trimmed = String(configuredUrl || "").trim();
  return trimmed || DEFAULT_HERO_VIDEO_URL;
}
