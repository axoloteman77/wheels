/* URL pública del sitio (vistas previas, sitemap, enlaces canónicos). En Vercel sale sola del dominio de producción;
   NEXT_PUBLIC_SITE_URL permite forzarla (p. ej. con un dominio propio). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");

/* Soporte: aparece cuando se acaban los correos y en el pie de página */
export const SUPPORT_EMAIL = "canamanimijael@gmail.com";
