// Guarda os dados da conta na tela e grava as alterações no Lovable Cloud.
// Toda gravação passa por "gravar": se falhar, nada muda e a usuária é avisada.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { toast } from "sonner";
import { supabase } from "@/integrations/supabase/client";
import type { Json } from "@/integrations/supabase/types";
import { aplicarOps } from "./automacoes";
import { cfgDe, estadoVazio } from "./calculos";
import { definirMoeda } from "./formato";
import { completar } from "./padroes";
import { COLECOES, type Colecoes, type Config, type Estado, type NomeColecao, type Op } from "./tipos";

interface Contexto {
  e: Estado;
  cfg: Config;
  uid: string;
  email: string;
  gravar: (ops: Op[], mensagem?: string) => Promise<boolean>;
  salvar: <K extends NomeColecao>(t: K, reg: Colecoes[K], mensagem?: string) => Promise<boolean>;
  excluir: (t: NomeColecao, id: string, mensagem?: string) => Promise<boolean>;
  substituirTudo: (novo: Estado) => Promise<boolean>;
}
const Ctx = createContext<Contexto | null>(null);

async function carregarColecao<K extends NomeColecao>(t: K): Promise<Colecoes[K][]> {
  const out: Colecoes[K][] = [];
  // A leitura vem em páginas de até 1000 registros
  for (let de = 0; ; de += 1000) {
    const { data, error } = await supabase
      .from(t as "insumos")
      .select("id,dados")
      .order("criado_em", { ascending: true })
      .range(de, de + 999);
    if (error) throw error;
    for (const linha of data) out.push(completar(t, linha.id, linha.dados));
    if (data.length < 1000) break;
  }
  return out;
}
async function carregarTudo(): Promise<Estado> {
  const estado = estadoVazio() as Record<NomeColecao, unknown[]>;
  const listas = await Promise.all(COLECOES.map((t) => carregarColecao(t)));
  COLECOES.forEach((t, i) => {
    estado[t] = listas[i] ?? [];
  });
  return estado as unknown as Estado;
}
export function opsDe(estado: Estado): Op[] {
  const ops: Op[] = [];
  for (const t of COLECOES)
    for (const reg of estado[t]) {
      const { id, ...dados } = reg;
      ops.push({ t, op: "upsert", id, dados: dados as Record<string, unknown> });
    }
  return ops;
}

export function ProvedorDados({ children }: { children: ReactNode }) {
  const [estado, setEstado] = useState<Estado | null>(null);
  const [erro, setErro] = useState(false);
  const [usuario, setUsuario] = useState({ uid: "", email: "" });

  const carregar = useCallback(async () => {
    setErro(false);
    try {
      const { data } = await supabase.auth.getUser();
      setUsuario({ uid: data.user?.id ?? "", email: data.user?.email ?? "" });
      setEstado(await carregarTudo());
    } catch (err) {
      console.error(err);
      setErro(true);
    }
  }, []);
  useEffect(() => {
    void carregar();
  }, [carregar]);

  const gravar = useCallback(async (ops: Op[], mensagem?: string) => {
    if (!ops.length) return true;
    const { error } = await supabase.rpc("salvar_lote", { ops: ops as unknown as Json });
    if (error) {
      console.error(error);
      toast.error("Não foi possível salvar. Nada foi perdido: confira a internet e tente de novo.");
      return false;
    }
    setEstado((atual) => (atual ? aplicarOps(atual, ops) : atual));
    if (mensagem) toast.success(mensagem);
    return true;
  }, []);

  const valor = useMemo<Contexto | null>(() => {
    if (!estado) return null;
    const cfg = cfgDe(estado);
    definirMoeda(cfg.moeda);
    return {
      e: estado,
      cfg,
      ...usuario,
      gravar,
      salvar: (t, reg, mensagem) => {
        const { id, ...dados } = reg;
        return gravar([{ t, op: "upsert", id, dados: dados as Record<string, unknown> }], mensagem ?? "Salvo");
      },
      excluir: (t, id, mensagem) => gravar([{ t, op: "delete", id }], mensagem ?? "Excluído"),
      substituirTudo: async (novo) => {
        const { error } = await supabase.rpc("salvar_lote", { ops: opsDe(novo) as unknown as Json, limpar: true });
        if (error) {
          console.error(error);
          toast.error("Não foi possível concluir. Seus dados continuam como estavam.");
          return false;
        }
        setEstado(novo);
        return true;
      },
    };
  }, [estado, usuario, gravar]);

  if (erro)
    return (
      <div className="flex min-h-screen items-center justify-center p-6">
        <div className="glass max-w-sm rounded-3xl p-8 text-center">
          <h1 className="text-lg font-semibold">Não foi possível carregar seus dados</h1>
          <p className="mt-2 text-sm text-muted-foreground">Confira a internet e tente novamente.</p>
          <button onClick={() => void carregar()} className="mt-5 rounded-xl bg-primary px-4 py-2 text-sm font-medium text-primary-foreground">
            Tentar de novo
          </button>
        </div>
      </div>
    );
  if (!valor)
    return (
      <div className="flex min-h-screen items-center justify-center" role="status">
        <p className="text-sm text-muted-foreground">Carregando seus dados...</p>
      </div>
    );
  return <Ctx.Provider value={valor}>{children}</Ctx.Provider>;
}

export function useDados(): Contexto {
  const c = useContext(Ctx);
  if (!c) throw new Error("useDados precisa estar dentro de ProvedorDados");
  return c;
}
