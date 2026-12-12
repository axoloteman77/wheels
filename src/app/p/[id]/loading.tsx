/* Se muestra al instante al tocar un enlace, mientras llega la página */
export default function Loading() {
  return (
    <section className="detail" aria-busy="true" aria-label="Cargando">
      <div className="sk h320 w100p mb16" />
      <div className="sk h40 w60p mb16" />
      <div className="sk h120 w100p" />
    </section>
  );
}
