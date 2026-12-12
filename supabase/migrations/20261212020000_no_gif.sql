-- Sin GIF: las fotos nuevas siempre se suben como JPEG (la app convierte todo al recortar).
-- Los GIF que ya estaban siguen viéndose; solo se dejan de aceptar nuevos.
update storage.buckets set allowed_mime_types = array['image/jpeg'] where id = 'posts';
