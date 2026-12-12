/* Prepara una foto antes de subirla a Storage: pasa por el recortador (Cropper) y se guarda como JPEG.
   - Cualquier formato que lea el navegador (JPG, PNG, WebP, AVIF, BMP; de un GIF queda el primer cuadro).
     Las transparencias se rellenan con el fondo oscuro de la app en vez de quedar negras.
   - HEIC/HEIF (fotos de iPhone): solo algunos navegadores (Safari) las leen; si no, se explica qué hacer. */

export const MAX_BYTES = 5 * 1024 * 1024;
const BG = "#141020"; // --s1

/* Error con un mensaje listo para mostrar al usuario */
export class ImageError extends Error {}

const isHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name);

/* ¿Parece una imagen? (algunos navegadores no le ponen tipo a los HEIC) */
export const isImageFile = (f: File) => f.type.startsWith("image/") || isHeic(f) || /\.(jpe?g|png|gif|webp|avif|bmp)$/i.test(f.name);

/* Texto para el atributo accept de los <input type="file"> */
export const IMAGE_ACCEPT = "image/*,.heic,.heif";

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

/* Mensaje de error para cualquier fallo de resizeImage */
export const imageErrorMsg = (e: unknown) => (e instanceof ImageError ? e.message : "No se pudo leer la imagen. Usa JPG, PNG o WebP.");

/* Extensión y tipo con los que se guarda en Storage */
export const storedType = (b: Blob) => (b.type === "image/gif" ? { ext: "gif", type: "image/gif" } : { ext: "jpg", type: "image/jpeg" });

/* Abre la foto para el recortador. La URL queda viva mientras se muestra: el que llama la libera con URL.revokeObjectURL. */
export function loadForCrop(file: File): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => {
      URL.revokeObjectURL(img.src);
      reject(new ImageError(isHeic(file)
        ? "Este navegador no puede leer fotos HEIC (iPhone). Súbela desde Safari, o en el iPhone ve a Ajustes → Cámara → Formatos → «Más compatible»."
        : "No se pudo leer la imagen. Usa JPG, PNG o WebP."));
    };
    img.src = URL.createObjectURL(file);
  });
}
