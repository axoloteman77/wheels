/* Compartir un enlace: en el celular abre el menú nativo (WhatsApp, Instagram…); si no hay, lo copia. */
export async function shareLink(url: string, title: string, say: (m: string) => void) {
  if (navigator.share && matchMedia("(pointer: coarse)").matches) {
    try { await navigator.share({ title, url }); return; }
    catch (e) { if (e instanceof DOMException && e.name === "AbortError") return; } // canceló: no hacer nada
  }
  try { await navigator.clipboard.writeText(url); say("Enlace copiado."); }
  catch { say("No se pudo copiar. Copia la dirección desde el navegador."); }
}
