"use client";

/* Contador tipo odómetro: cada dígito es una columna 0-9 que rueda al cambiar. */
export function Odometer({ value }: { value: number }) {
  const digits = String(value).split("");
  return (
    <span className="odo" role="img" aria-label={String(value)}>
      {digits.map((d, i) => (
        <span className="odo-col" key={digits.length - i} aria-hidden="true">
          <span className="odo-strip" style={{ transform: `translateY(${-Number(d) * 10}%)` }}>
            {"0123456789".split("").map(n => <span key={n}>{n}</span>)}
          </span>
        </span>
      ))}
    </span>
  );
}
