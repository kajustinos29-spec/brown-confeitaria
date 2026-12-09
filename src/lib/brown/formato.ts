// Formatação de dinheiro, números e datas (padrão brasileiro)
let moedaAtual = "BRL";
export function definirMoeda(m: string) {
  moedaAtual = m || "BRL";
}

export function brl(v: number, casas = 2): string {
  const n = Number.isFinite(v) ? v : 0;
  try {
    return new Intl.NumberFormat("pt-BR", {
      style: "currency",
      currency: moedaAtual,
      minimumFractionDigits: 2,
      maximumFractionDigits: casas,
    }).format(n);
  } catch {
    return "R$ " + n.toFixed(2).replace(".", ",");
  }
}
// Custo por unidade pode ser bem pequeno (ex.: R$ 0,0125 por grama)
export const brlFino = (v: number) => brl(v, 4);

export function qtd(v: number): string {
  return (Number.isFinite(v) ? v : 0).toLocaleString("pt-BR", { maximumFractionDigits: 3 });
}
export function pct(v: number): string {
  return (Number.isFinite(v) ? v : 0).toLocaleString("pt-BR", { maximumFractionDigits: 1 }) + "%";
}

// Converte o que foi digitado ("1.234,56", "12,5", "12.5") em número; vazio ou inválido vira 0
export function num(v: string | number | null | undefined): number {
  if (typeof v === "number") return Number.isFinite(v) ? v : 0;
  if (!v) return 0;
  let s = String(v).trim().replace(/[^\d,.-]/g, "");
  if (s.includes(",")) s = s.replace(/\./g, "").replace(",", ".");
  const n = parseFloat(s);
  return Number.isFinite(n) ? n : 0;
}

const dois = (n: number) => String(n).padStart(2, "0");
export function isoDe(d: Date): string {
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}-${dois(d.getDate())}`;
}
export function isoHoraDe(d: Date): string {
  return `${isoDe(d)}T${dois(d.getHours())}:${dois(d.getMinutes())}`;
}
export const hojeISO = () => isoDe(new Date());
export function paraData(iso: string): Date {
  const [dia = "", hora = ""] = iso.split("T");
  const [a = 1970, m = 1, d = 1] = dia.split("-").map(Number);
  const [h = 0, mi = 0] = hora ? hora.split(":").map(Number) : [];
  return new Date(a, m - 1, d, h, mi);
}
export function dataBR(iso: string): string {
  if (!iso) return "";
  const [a = "", m = "", d = ""] = iso.slice(0, 10).split("-");
  return `${d}/${m}/${a}`;
}
export function dataHoraBR(iso: string): string {
  if (!iso) return "";
  const h = iso.slice(11, 16);
  return h ? `${dataBR(iso)} ${h}` : dataBR(iso);
}
export const mesDe = (iso: string) => iso.slice(0, 7);
export function somarDias(iso: string, n: number): string {
  const d = paraData(iso.slice(0, 10));
  d.setDate(d.getDate() + n);
  return isoDe(d);
}
export function somarMinutos(isoHora: string, minutos: number): string {
  const d = paraData(isoHora);
  d.setMinutes(d.getMinutes() + minutos);
  return isoHoraDe(d);
}
export function diasEntre(a: string, b: string): number {
  return Math.round(
    (paraData(b.slice(0, 10)).getTime() - paraData(a.slice(0, 10)).getTime()) / 86400000,
  );
}
const MESES = [
  "janeiro",
  "fevereiro",
  "março",
  "abril",
  "maio",
  "junho",
  "julho",
  "agosto",
  "setembro",
  "outubro",
  "novembro",
  "dezembro",
];
export function nomeMes(mes: string, curto = false): string {
  const [a = "", m = "1"] = mes.split("-");
  const nome = MESES[Number(m) - 1] ?? "";
  return curto ? nome.slice(0, 3) : `${nome} de ${a}`;
}
export function somarMeses(mes: string, n: number): string {
  const [a = 1970, m = 1] = mes.split("-").map(Number);
  const d = new Date(a, m - 1 + n, 1);
  return `${d.getFullYear()}-${dois(d.getMonth() + 1)}`;
}
export function dataExtenso(d = new Date()): string {
  return d.toLocaleDateString("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric" });
}
export const numeroPedido = (n: number) => "#" + String(n).padStart(5, "0");
export const novoId = () => crypto.randomUUID();
export function contem(texto: string, busca: string): boolean {
  const n = (s: string) =>
    s
      .toLowerCase()
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "");
  return n(texto).includes(n(busca.trim()));
}
