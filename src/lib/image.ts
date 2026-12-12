/* Prepara una foto antes de subirla a Storage.
   - GIF: se sube tal cual para no perder la animación (máx. 5 MB, el límite del bucket).
   - JPG, PNG, WebP, AVIF, BMP…: se reduce (lado mayor ≤ max) y se guarda como JPEG.
     Las transparencias se rellenan con el fondo oscuro de la app en vez de quedar negras.
   - HEIC/HEIF (fotos de iPhone): solo algunos navegadores (Safari) las leen; si no, se explica qué hacer. */

export const MAX_BYTES = 5 * 1024 * 1024;
const BG = "#141020"; // --s1

/* Error con un mensaje listo para mostrar al usuario */
export class ImageError extends Error {}

const isHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);
const isGif = (f: File) => f.type === "image/gif" || (!f.type && /\.gif$/i.test(f.name));

/* ¿Parece una imagen? (algunos navegadores no le ponen tipo a los HEIC) */
export const isImageFile = (f: File) => f.type.startsWith("image/") || isHeic(f) || /\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(f.name);

/* Texto para el atributo accept de los <input type="file"> */
export const IMAGE_ACCEPT = "image/*,.heic,.heif";

function decode(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => { URL.revokeObjectURL(url); resolve(img); };
    img.onerror = () => { URL.revokeObjectURL(url); reject(new Error("decode")); };
    img.src = url;
  });
}

async function load(file: File): Promise<HTMLImageElement | Blob> {
  if (isGif(file)) {
    if (file.size > MAX_BYTES) throw new ImageError("El GIF pesa más de 5 MB. Prueba con uno más corto o más chico.");
    return file.type ? file : new Blob([file], { type: "image/gif" });
  }
  try { return await decode(file); }
  catch {
    throw new ImageError(isHeic(file)
      ? "Este navegador no puede leer fotos HEIC (iPhone). Súbela desde Safari, o en el iPhone ve a Ajustes → Cámara → Formatos → «Más compatible»."
      : "No se pudo leer la imagen. Usa JPG, PNG, WebP o GIF.");
  }
}

/* Dibuja el recorte (sx, sy, sw, sh) de la imagen en un lienzo w×h y lo devuelve como JPEG */
export async function cropToBlob(img: HTMLImageElement, src: [number, number, number, number], w: number, h: number, quality: number): Promise<Blob> {
  const c = document.createElement("canvas");
  c.width = Math.max(1, Math.round(w));
  c.height = Math.max(1, Math.round(h));
  const g = c.getContext("2d");
  if (!g) throw new ImageError("Tu navegador no pudo procesar la imagen.");
  g.fillStyle = BG;
  g.fillRect(0, 0, c.width, c.height);
  g.drawImage(img, ...src, 0, 0, c.width, c.height);
  const blob = await new Promise<Blob | null>(r => c.toBlob(r, "image/jpeg", quality));
  if (!blob) throw new ImageError("Tu navegador no pudo procesar la imagen.");
  if (blob.size > MAX_BYTES) throw new ImageError("La foto pesa demasiado incluso reducida. Prueba con otra.");
  return blob;
}

export async function resizeImage(file: File, max = 960, quality = 0.82): Promise<Blob> {
  const img = await load(file);
  if (img instanceof Blob) return img;
  const W = img.naturalWidth, H = img.naturalHeight, k = Math.min(1, max / Math.max(W, H));
  return cropToBlob(img, [0, 0, W, H], W * k, H * k, quality);
}

/* Recorta al centro con la proporción w:h y reduce a w×h como máximo (portada del perfil). Los GIF van tal cual. */
export async function cropImage(file: File, w = 1500, h = 500, quality = 0.82): Promise<Blob> {
  const img = await load(file);
  if (img instanceof Blob) return img;
  const W = img.naturalWidth, H = img.naturalHeight, ratio = w / h;
  const sw = Math.min(W, H * ratio), sh = sw / ratio;
  const k = Math.min(1, w / sw);
  return cropToBlob(img, [(W - sw) / 2, (H - sh) / 2, sw, sh], sw * k, sh * k, quality);
}

/* Mensaje de error para cualquier fallo de resizeImage */
export const imageErrorMsg = (e: unknown) => (e instanceof ImageError ? e.message : "No se pudo leer la imagen. Usa JPG, PNG, WebP o GIF.");

/* Extensión y tipo con los que se guarda en Storage */
export const storedType = (b: Blob) => (b.type === "image/gif" ? { ext: "gif", type: "image/gif" } : { ext: "jpg", type: "image/jpeg" });

/* ¿Se sube tal cual (GIF animado) o pasa por el recortador? */
export const isAnimated = (f: File) => isGif(f);

/* Abre la foto para el recortador. La URL queda viva mientras se muestra: el que llama la libera con URL.revokeObjectURL. */
export function loadForCrop(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new ImageError(isHeic(file)
        ? "Este navegador no puede leer fotos HEIC (iPhone). Súbela desde Safari, o en el iPhone ve a Ajustes → Cámara → Formatos → «Más compatible»."
        : "No se pudo leer la imagen. Usa JPG, PNG, WebP o GIF."));
    };
    img.src = URL.createObjectURL(file);
  });
}
