/* URL pública del sitio (vistas previas, sitemap, enlaces canónicos). En Vercel sale sola del dominio de producción;
   NEXT_PUBLIC_SITE_URL permite forzarla (p. ej. con un dominio propio). */
export const SITE = (process.env.NEXT_PUBLIC_SITE_URL
  ?? (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000")).replace(/\/$/, "");

/* Soporte (WhatsApp de Mijael): aparece cuando se acaban los correos y en el pie de página */
export const SUPPORT_PHONE = "+591 64727294";
export const SUPPORT_WA = "https://wa.me/59164727294";
