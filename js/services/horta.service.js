export const STATUS_LABELS = {
  sementeira: "Em Sementeira",
  canteiro: "No Canteiro",
  colhido: "Colhido",
  falhou: "Falhou"
};

export const FAILURE_REASONS = {
  nao_germinou: "Semente não germinou",
  pragas: "Ataque de pragas",
  fungos: "Doença fúngica / apodrecimento",
  clima: "Estresse climático",
  transplante: "Não resistiu ao transplante",
  outro: "Outro motivo"
};

export function generateCoordinates(rows = 4, cols = 4) {
  const coords = [];
  for (let r = 0; r < rows; r++) {
    const rowLetter = String.fromCharCode(65 + r);
    for (let c = 1; c <= cols; c++) {
      coords.push(`${rowLetter}${c}`);
    }
  }
  return coords;
}

export function calculateDaysElapsed(isoDate) {
  if (!isoDate) return 0;
  const start = new Date(`${isoDate}T00:00:00`);
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const diffMs = today - start;
  return Math.max(0, Math.floor(diffMs / (1000 * 60 * 60 * 24)));
}

export function formatDateBR(isoDate) {
  if (!isoDate) return "—";
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function getTodayISO() {
  return new Date().toISOString().slice(0, 10);
}