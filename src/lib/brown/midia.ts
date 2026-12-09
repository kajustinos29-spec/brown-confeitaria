// Fotos e vídeos dos produtos: ficam na pasta privada da conta
import { useEffect, useState } from "react";
import { supabase } from "@/integrations/supabase/client";
import { novoId } from "./formato";

const BALDE = "midias";
const cache = new Map<string, { url: string; expira: number }>();

export async function urlMidia(caminho: string): Promise<string> {
  if (!caminho) return "";
  const c = cache.get(caminho);
  if (c && c.expira > Date.now()) return c.url;
  const { data, error } = await supabase.storage.from(BALDE).createSignedUrl(caminho, 3600);
  if (error || !data) return "";
  cache.set(caminho, { url: data.signedUrl, expira: Date.now() + 50 * 60 * 1000 });
  return data.signedUrl;
}
export function useUrlMidia(caminho: string): string {
  const [url, setUrl] = useState("");
  useEffect(() => {
    let vivo = true;
    setUrl("");
    void urlMidia(caminho).then((u) => vivo && setUrl(u));
    return () => {
      vivo = false;
    };
  }, [caminho]);
  return url;
}

// Reduz e comprime a imagem antes de enviar (lado maior com até "max" pixels)
export function reduzirImagem(arquivo: File, max = 1400, qualidade = 0.82): Promise<Blob> {
  return new Promise((ok, falha) => {
    const img = new Image();
    const endereco = URL.createObjectURL(arquivo);
    img.onload = () => {
      const escala = Math.min(1, max / Math.max(img.width, img.height));
      const tela = document.createElement("canvas");
      tela.width = Math.round(img.width * escala);
      tela.height = Math.round(img.height * escala);
      tela.getContext("2d")?.drawImage(img, 0, 0, tela.width, tela.height);
      URL.revokeObjectURL(endereco);
      tela.toBlob((b) => (b ? ok(b) : falha(new Error("imagem inválida"))), "image/jpeg", qualidade);
    };
    img.onerror = () => {
      URL.revokeObjectURL(endereco);
      falha(new Error("imagem inválida"));
    };
    img.src = endereco;
  });
}
export async function imagemParaDataUrl(arquivo: File, max = 256): Promise<string> {
  const blob = await reduzirImagem(arquivo, max, 0.85);
  return new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result));
    leitor.onerror = () => falha(new Error("imagem inválida"));
    leitor.readAsDataURL(blob);
  });
}

export const LIMITE_VIDEO_MB = 50;
export async function enviarMidia(uid: string, arquivo: File): Promise<{ tipo: "foto" | "video"; caminho: string }> {
  const video = arquivo.type.startsWith("video/");
  if (video && arquivo.size > LIMITE_VIDEO_MB * 1024 * 1024) throw new Error(`O vídeo passa de ${LIMITE_VIDEO_MB} MB. Use um link no lugar.`);
  if (!video && !arquivo.type.startsWith("image/")) throw new Error("Envie uma foto ou um vídeo.");
  const corpo = video ? arquivo : await reduzirImagem(arquivo);
  const ext = video ? (arquivo.name.split(".").pop() ?? "mp4").toLowerCase().replace(/[^a-z0-9]/g, "") : "jpg";
  const caminho = `${uid}/${novoId()}.${ext}`;
  const { error } = await supabase.storage.from(BALDE).upload(caminho, corpo, { contentType: video ? arquivo.type : "image/jpeg" });
  if (error) throw new Error("Não foi possível enviar o arquivo. Tente de novo.");
  return { tipo: video ? "video" : "foto", caminho };
}
export async function removerMidias(caminhos: string[]) {
  if (caminhos.length) await supabase.storage.from(BALDE).remove(caminhos);
}
export async function removerTodasMidias(uid: string) {
  const { data } = await supabase.storage.from(BALDE).list(uid, { limit: 1000 });
  if (data?.length) await supabase.storage.from(BALDE).remove(data.map((f) => `${uid}/${f.name}`));
}
