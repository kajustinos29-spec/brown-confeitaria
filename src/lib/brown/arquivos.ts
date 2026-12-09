// Exportações: CSV, backup em JSON e cópia de texto
export function baixar(nome: string, conteudo: string, tipo: string) {
  const url = URL.createObjectURL(new Blob([conteudo], { type: tipo }));
  const a = document.createElement("a");
  a.href = url;
  a.download = nome;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
export function baixarCSV(nome: string, cabecalho: string[], linhas: (string | number)[][]) {
  const cel = (v: string | number) => {
    const s = typeof v === "number" ? String(v).replace(".", ",") : v;
    return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  // Ponto e vírgula e BOM: abre certo no Excel em português
  const texto = [cabecalho, ...linhas].map((l) => l.map(cel).join(";")).join("\r\n");
  baixar(nome, "\ufeff" + texto, "text/csv;charset=utf-8");
}
export async function copiar(texto: string): Promise<boolean> {
  try {
    await navigator.clipboard.writeText(texto);
    return true;
  } catch {
    return false;
  }
}
