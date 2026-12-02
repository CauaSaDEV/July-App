const PALETTE = [
  // Primárias suaves
  "#F4978E", // Vermelho suave
  "#F9DC78", // Amarelo suave
  "#90CDF4", // Azul suave

  // Secundárias suaves
  "#F8AD9D", // Laranja suave
  "#9AE6B4", // Verde suave
  "#C4B5FD", // Roxo / Violeta suave

  // Terciárias suaves
  "#FBB6CE", // Vermelho-arroxeado / Rosa pastel
  "#FBD38D", // Vermelho-alaranjado / Pêssego suave
  "#FAF089", // Amarelo-alaranjado / Baunilha suave
  "#C6F6D5", // Amarelo-esverdeado / Lima pastel
  "#81E6D9", // Azul-esverdeado / Menta suave
  "#A3BFFA", // Azul-arroxeado / Índigo pastel
];

export function colorFromString(str = "") {
  let hash = 0;
  for (let i = 0; i < str.length; i++) {
    hash = str.charCodeAt(i) + ((hash << 5) - hash);
  }
  const index = Math.abs(hash) % PALETTE.length;
  return PALETTE[index];
}
