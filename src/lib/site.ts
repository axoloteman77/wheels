/* URL pública del sitio (vistas previas, sitemap, enlaces canónicos). En Vercel sale sola del dominio de producción;
   NEXT_PUBLIC_SITE_URL permite forzarla (p. ej. con un dominio propio). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");
