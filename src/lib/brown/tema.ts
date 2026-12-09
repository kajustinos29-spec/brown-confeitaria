// Tema claro, escuro ou automático (segue o sistema)
import { useEffect } from "react";
import type { Tema } from "./tipos";

const CHAVE = "brown-tema";
export function aplicarTema(tema: Tema) {
  const escuro = tema === "escuro" || (tema === "auto" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  document.documentElement.classList.toggle("dark", escuro);
}
// Sem argumento, usa o último tema escolhido neste aparelho (tela de entrada)
export function useTema(tema?: Tema) {
  useEffect(() => {
    const guardado = window.localStorage.getItem(CHAVE);
    const t: Tema = tema ?? (guardado === "claro" || guardado === "escuro" ? guardado : "auto");
    if (tema) window.localStorage.setItem(CHAVE, tema);
    aplicarTema(t);
    const mq = window.matchMedia("(prefers-color-scheme: dark)");
    const aoMudar = () => aplicarTema(t);
    mq.addEventListener("change", aoMudar);
    return () => mq.removeEventListener("change", aoMudar);
  }, [tema]);
}
