"use client";
import { Fragment } from "react";

type Props = { text: string; as: "h1" | "h2" | "h3"; id?: string; delay?: number };

/* Título que entra letra por letra. El texto completo queda en aria-label. */
export function SplitText({ text, as: Tag, id, delay = 0 }: Props) {
  const words = text.split(" ");
  let n = 0;
  return (
    <Tag id={id} aria-label={text}>
      {words.map((w, wi) => (
        <Fragment key={wi}>
          {w.length > 12
            // Palabras muy largas (p. ej. un nombre sin espacios) sin animar, para que puedan partirse en el celular
            ? <span className="sw long" aria-hidden="true">{w}</span>
            : <span className="sw" aria-hidden="true">
              {[...w].map((ch, ci) => (
                <span key={ci} className="ch" style={{ animationDelay: `${delay + n++ * 28}ms` }}>{ch}</span>
              ))}
            </span>}
          {wi < words.length - 1 && " "}
        </Fragment>
      ))}
    </Tag>
  );
}
