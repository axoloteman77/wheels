/* Categorías de coleccionables. En la base: posts.channel = categoría, posts.scale = subcategoría, posts.brand = marca. */
export type CatId = "autos" | "lego" | "figuras" | "gunpla" | "cartas" | "otros";

export const CATS: { id: CatId; label: string; short: string; subs: string[] }[] = [
  { id: "autos", label: "Autos a escala", short: "Autos", subs: ["1:64", "1:43", "1:24", "1:18", "Otra"] },
  { id: "lego", label: "LEGO", short: "LEGO", subs: ["Technic", "Icons", "Star Wars", "City", "Speed Champions", "Otro"] },
  { id: "figuras", label: "Figuras", short: "Figuras", subs: ["Anime", "Hot Toys", "Funko", "Acción", "Otra"] },
  { id: "gunpla", label: "Gunpla y maquetas", short: "Gunpla", subs: ["HG", "RG", "MG", "PG", "SD", "Otra"] },
  { id: "cartas", label: "Cartas", short: "Cartas", subs: ["Pokémon", "Yu-Gi-Oh!", "Magic", "One Piece", "Otra"] },
  { id: "otros", label: "Trenes y otros", short: "Otros", subs: ["Trenes", "Aviones", "Otro"] },
];

/* Marcas (solo autos a escala) */
export const BRANDS = ["Hot Wheels", "Matchbox", "Majorette", "Tomica", "Mini GT", "Otra"];

export const cat = (id: string) => CATS.find(c => c.id === id);
export const catLabel = (id: string) => cat(id)?.label ?? id;
export const catShort = (id: string) => cat(id)?.short ?? id;

/* "Autos a escala · 1:64 · Hot Wheels" */
export const describe = (p: { c: string; sc: string; brand?: string }) => [catLabel(p.c), p.sc, p.brand].filter(Boolean).join(" · ");
