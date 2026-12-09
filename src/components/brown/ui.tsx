// Peças visuais reutilizadas em todas as telas do Brown
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type InputHTMLAttributes,
  type ReactNode,
  type SelectHTMLAttributes,
  type TextareaHTMLAttributes,
} from "react";
import { Pencil, Search, Trash2, type LucideIcon } from "lucide-react";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { num } from "@/lib/brown/formato";
import { cn } from "@/lib/utils";

/* ---------- Painel de vidro ---------- */
export function Painel({ className, children, titulo, acao }: { className?: string; children: ReactNode; titulo?: string; acao?: ReactNode }) {
  return (
    <section className={cn("glass rounded-3xl p-5", className)}>
      {(titulo || acao) && (
        <div className="mb-4 flex items-center justify-between gap-3">
          {titulo && <h2 className="truncate text-base font-semibold">{titulo}</h2>}
          {acao}
        </div>
      )}
      {children}
    </section>
  );
}

/* ---------- Campos de formulário ---------- */
const estilo =
  "w-full rounded-xl border border-input bg-background/70 px-3 text-sm outline-hidden transition focus:ring-2 focus:ring-ring disabled:opacity-60";
export function Campo({ rotulo, erro, dica, children, className }: { rotulo: string; erro?: string | undefined; dica?: string; children: ReactNode; className?: string }) {
  return (
    <label className={cn("block text-sm", className)}>
      <span className="mb-1 block font-medium text-foreground/80">{rotulo}</span>
      {children}
      {dica && !erro && <span className="mt-1 block text-xs text-muted-foreground">{dica}</span>}
      {erro && (
        <span role="alert" className="mt-1 block text-xs font-medium text-destructive">
          {erro}
        </span>
      )}
    </label>
  );
}
export function Entrada({ className, ...p }: InputHTMLAttributes<HTMLInputElement>) {
  return <input {...p} className={cn(estilo, "h-10", className)} />;
}
export function Selecao({ className, children, ...p }: SelectHTMLAttributes<HTMLSelectElement>) {
  return (
    <select {...p} className={cn(estilo, "h-10", className)}>
      {children}
    </select>
  );
}
export function AreaTexto({ className, ...p }: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea rows={3} {...p} className={cn(estilo, "py-2", className)} />;
}
// Campo numérico: aceita vírgula, ignora letras e nunca devolve valor negativo
export function EntradaNum({ valor, aoMudar, className, placeholder, ...p }: { valor: number; aoMudar: (n: number) => void; className?: string; placeholder?: string } & Omit<InputHTMLAttributes<HTMLInputElement>, "value" | "onChange">) {
  const texto = (n: number) => (n ? String(Math.round(n * 10000) / 10000).replace(".", ",") : "");
  const [txt, setTxt] = useState(texto(valor));
  const ultimo = useRef(valor);
  useEffect(() => {
    if (valor !== ultimo.current) {
      ultimo.current = valor;
      setTxt(texto(valor));
    }
  }, [valor]);
  return (
    <input
      {...p}
      inputMode="decimal"
      placeholder={placeholder ?? "0"}
      value={txt}
      onChange={(ev) => {
        const limpo = ev.target.value.replace(/[^\d.,]/g, "");
        setTxt(limpo);
        const n = Math.max(0, num(limpo));
        ultimo.current = n;
        aoMudar(n);
      }}
      className={cn(estilo, "h-10", className)}
    />
  );
}
export function Marcador({ rotulo, marcado, aoMudar }: { rotulo: string; marcado: boolean; aoMudar: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm">
      <input type="checkbox" checked={marcado} onChange={(ev) => aoMudar(ev.target.checked)} className="size-4 accent-[var(--primary)]" />
      {rotulo}
    </label>
  );
}

/* ---------- Janela (modal) ---------- */
export function Modal({ aberto, aoFechar, titulo, descricao, children, aoSalvar, rotuloSalvar = "Salvar", largo, rodape }: { aberto: boolean; aoFechar: () => void; titulo: string; descricao?: string; children: ReactNode; aoSalvar?: () => Promise<unknown> | void; rotuloSalvar?: string; largo?: boolean; rodape?: ReactNode }) {
  const [ocupado, setOcupado] = useState(false);
  return (
    <Dialog open={aberto} onOpenChange={(v) => !v && aoFechar()}>
      <DialogContent className={cn("max-h-[92vh] overflow-y-auto rounded-3xl", largo ? "sm:max-w-3xl" : "sm:max-w-xl")}>
        <DialogHeader>
          <DialogTitle>{titulo}</DialogTitle>
          <DialogDescription className={descricao ? "" : "sr-only"}>{descricao ?? titulo}</DialogDescription>
        </DialogHeader>
        <form
          noValidate
          onSubmit={async (ev) => {
            ev.preventDefault();
            if (!aoSalvar || ocupado) return;
            setOcupado(true);
            try {
              await aoSalvar();
            } finally {
              setOcupado(false);
            }
          }}
          className="space-y-4"
        >
          {children}
          <div className="flex flex-wrap justify-end gap-2 pt-2">
            {rodape}
            <Button type="button" variant="outline" onClick={aoFechar}>
              {aoSalvar ? "Cancelar" : "Fechar"}
            </Button>
            {aoSalvar && (
              <Button type="submit" disabled={ocupado}>
                {ocupado ? "Salvando..." : rotuloSalvar}
              </Button>
            )}
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

/* ---------- Confirmação antes de excluir ---------- */
interface Pergunta {
  titulo: string;
  texto?: string;
  acao?: string;
}
const CtxConfirmar = createContext<(p: Pergunta) => Promise<boolean>>(async () => false);
export function ProvedorConfirmar({ children }: { children: ReactNode }) {
  const [pergunta, setPergunta] = useState<Pergunta | null>(null);
  const resolver = useRef<(v: boolean) => void>(() => {});
  const confirmar = useCallback(
    (p: Pergunta) =>
      new Promise<boolean>((ok) => {
        resolver.current = ok;
        setPergunta(p);
      }),
    [],
  );
  const responder = (v: boolean) => {
    resolver.current(v);
    setPergunta(null);
  };
  return (
    <CtxConfirmar.Provider value={confirmar}>
      {children}
      <AlertDialog open={!!pergunta} onOpenChange={(v) => !v && responder(false)}>
        <AlertDialogContent className="rounded-3xl">
          <AlertDialogHeader>
            <AlertDialogTitle>{pergunta?.titulo}</AlertDialogTitle>
            <AlertDialogDescription>{pergunta?.texto ?? "Essa ação não pode ser desfeita."}</AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel onClick={() => responder(false)}>Cancelar</AlertDialogCancel>
            <AlertDialogAction className="bg-destructive text-destructive-foreground hover:bg-destructive/90" onClick={() => responder(true)}>
              {pergunta?.acao ?? "Excluir"}
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </CtxConfirmar.Provider>
  );
}
export const useConfirmar = () => useContext(CtxConfirmar);

/* ---------- Listas ---------- */
export function Busca({ valor, aoMudar, rotulo = "Buscar" }: { valor: string; aoMudar: (v: string) => void; rotulo?: string }) {
  return (
    <div className="relative min-w-0 flex-1 sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <Entrada type="search" aria-label={rotulo} placeholder={rotulo + "..."} value={valor} onChange={(ev) => aoMudar(ev.target.value)} className="pl-9" />
    </div>
  );
}
export function Filtro({ rotulo, valor, aoMudar, opcoes }: { rotulo: string; valor: string; aoMudar: (v: string) => void; opcoes: { valor: string; nome: string }[] }) {
  return (
    <Selecao aria-label={rotulo} value={valor} onChange={(ev) => aoMudar(ev.target.value)} className="w-auto max-w-[11rem]">
      {opcoes.map((o) => (
        <option key={o.valor} value={o.valor}>
          {o.nome}
        </option>
      ))}
    </Selecao>
  );
}
export function Barra({ children }: { children: ReactNode }) {
  return <div className="mb-4 flex flex-wrap items-center gap-2 print:hidden">{children}</div>;
}
export function Vazio({ icone: Icone, titulo, texto, acao }: { icone: LucideIcon; titulo: string; texto?: string; acao?: ReactNode }) {
  return (
    <div className="flex flex-col items-center gap-2 px-4 py-10 text-center">
      <span className="flex size-12 items-center justify-center rounded-2xl bg-accent text-accent-foreground">
        <Icone className="size-6" aria-hidden />
      </span>
      <p className="font-medium">{titulo}</p>
      {texto && <p className="max-w-sm text-sm text-muted-foreground">{texto}</p>}
      {acao && <div className="mt-2">{acao}</div>}
    </div>
  );
}
export function Tabela({ children }: { children: ReactNode }) {
  return (
    <div className="-mx-2 overflow-x-auto">
      <table className="tabela">{children}</table>
    </div>
  );
}
export function Acoes({ nome, aoEditar, aoExcluir, children }: { nome: string; aoEditar?: () => void; aoExcluir?: () => void; children?: ReactNode }) {
  return (
    <div className="flex items-center justify-end gap-1 print:hidden">
      {children}
      {aoEditar && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Editar ${nome}`} title="Editar" onClick={aoEditar}>
          <Pencil />
        </Button>
      )}
      {aoExcluir && (
        <Button type="button" variant="ghost" size="icon" aria-label={`Excluir ${nome}`} title="Excluir" className="text-destructive hover:text-destructive" onClick={aoExcluir}>
          <Trash2 />
        </Button>
      )}
    </div>
  );
}

const TONS = {
  neutro: "bg-secondary text-secondary-foreground",
  teal: "bg-accent text-accent-foreground",
  bordo: "bg-bordo/12 text-bordo",
  ok: "bg-sucesso/15 text-sucesso",
  caramelo: "bg-caramelo/25 text-foreground",
} as const;
export type Tom = keyof typeof TONS;
export function Chip({ tom = "neutro", children }: { tom?: Tom; children: ReactNode }) {
  return <span className={cn("inline-flex items-center whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium", TONS[tom])}>{children}</span>;
}
export function Abas<T extends string>({ abas, atual, aoMudar, rotulo }: { abas: { chave: T; nome: string }[]; atual: T; aoMudar: (c: T) => void; rotulo: string }) {
  return (
    <div role="tablist" aria-label={rotulo} className="glass mb-4 inline-flex max-w-full gap-1 overflow-x-auto rounded-2xl p-1 print:hidden">
      {abas.map((a) => (
        <button
          key={a.chave}
          role="tab"
          type="button"
          aria-selected={a.chave === atual}
          onClick={() => aoMudar(a.chave)}
          className={cn("cursor-pointer whitespace-nowrap rounded-xl px-3.5 py-1.5 text-sm transition", a.chave === atual ? "bg-card font-medium shadow-sm" : "text-muted-foreground hover:text-foreground")}
        >
          {a.nome}
        </button>
      ))}
    </div>
  );
}
export function Progresso({ valor, rotulo }: { valor: number; rotulo: string }) {
  const v = Math.min(100, Math.max(0, Number.isFinite(valor) ? valor : 0));
  return (
    <div role="progressbar" aria-label={rotulo} aria-valuenow={Math.round(v)} aria-valuemin={0} aria-valuemax={100} className="h-2 w-full overflow-hidden rounded-full bg-secondary">
      <div className="h-full rounded-full bg-teal transition-all" style={{ width: `${v}%` }} />
    </div>
  );
}

/* ---------- Indicadores e gráficos (SVG) ---------- */
export function MiniBarras({ valores, cor = "var(--teal)" }: { valores: number[]; cor?: string }) {
  const max = Math.max(1, ...valores);
  return (
    <svg viewBox={`0 0 ${valores.length * 8} 28`} className="h-7 w-12 shrink-0" aria-hidden>
      {valores.map((v, i) => {
        const h = Math.max(3, (v / max) * 28);
        return <rect key={i} x={i * 8 + 1} y={28 - h} width={5} height={h} rx={2.5} fill={i % 2 ? "var(--caramelo)" : cor} />;
      })}
    </svg>
  );
}
export function Indicador({ icone: Icone, valor, legenda, serie, extra, tom = "neutro" }: { icone: LucideIcon; valor: string; legenda: string; serie?: number[] | undefined; extra?: ReactNode; tom?: "neutro" | "bordo" }) {
  return (
    <div className="glass flex min-w-0 flex-col gap-3 rounded-3xl p-4">
      <span className={cn("flex size-9 items-center justify-center rounded-xl", tom === "bordo" ? "bg-bordo/12 text-bordo" : "bg-accent text-accent-foreground")}>
        <Icone className="size-5" aria-hidden />
      </span>
      <div className="flex items-end justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-xl font-semibold tabular-nums">{valor}</p>
          <p className="truncate text-xs text-muted-foreground">{legenda}</p>
        </div>
        {serie && <MiniBarras valores={serie} />}
      </div>
      {extra}
    </div>
  );
}
// Barras verticais agrupadas (ex.: faturamento x despesas por mês)
export function GraficoBarras({ grupos, series, formato }: { grupos: { rotulo: string; valores: number[] }[]; series: { nome: string; cor: string }[]; formato: (n: number) => string }) {
  const max = Math.max(1, ...grupos.flatMap((g) => g.valores));
  const larguraGrupo = 100 / Math.max(1, grupos.length);
  return (
    <figure>
      <div className="flex h-44 items-end gap-1" role="img" aria-label={series.map((s) => s.nome).join(" e ") + " por período"}>
        {grupos.map((g) => (
          <div key={g.rotulo} className="flex h-full min-w-0 flex-col justify-end" style={{ width: `${larguraGrupo}%` }}>
            <div className="flex h-full items-end justify-center gap-1">
              {g.valores.map((v, i) => (
                <div key={i} title={`${series[i]?.nome ?? ""}: ${formato(v)}`} className="w-full max-w-4 rounded-full transition-all" style={{ height: `${Math.max(2, (v / max) * 100)}%`, background: series[i]?.cor ?? "var(--teal)" }} />
              ))}
            </div>
            <p className="mt-1 truncate text-center text-[11px] text-muted-foreground">{g.rotulo}</p>
          </div>
        ))}
      </div>
      <figcaption className="mt-3 flex flex-wrap gap-3 text-xs text-muted-foreground">
        {series.map((s) => (
          <span key={s.nome} className="inline-flex items-center gap-1.5">
            <span className="size-2.5 rounded-full" style={{ background: s.cor }} />
            {s.nome}
          </span>
        ))}
      </figcaption>
    </figure>
  );
}
// Barras horizontais (ex.: despesas por categoria)
export function BarrasH({ itens, formato, cor = "var(--teal)", vazio = "Sem dados no período." }: { itens: { rotulo: string; valor: number }[]; formato: (n: number) => string; cor?: string; vazio?: string }) {
  const lista = itens.filter((i) => i.valor !== 0).sort((a, b) => b.valor - a.valor);
  const max = Math.max(1, ...lista.map((i) => Math.abs(i.valor)));
  if (!lista.length) return <p className="py-6 text-center text-sm text-muted-foreground">{vazio}</p>;
  return (
    <ul className="space-y-2.5">
      {lista.map((i) => (
        <li key={i.rotulo}>
          <div className="mb-1 flex justify-between gap-3 text-sm">
            <span className="truncate">{i.rotulo}</span>
            <span className="shrink-0 tabular-nums text-muted-foreground">{formato(i.valor)}</span>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-secondary">
            <div className="h-full rounded-full" style={{ width: `${(Math.abs(i.valor) / max) * 100}%`, background: i.valor < 0 ? "var(--bordo)" : cor }} />
          </div>
        </li>
      ))}
    </ul>
  );
}

// Pequeno estado de formulário: guarda o registro em edição e os erros de validação
export function useEdicao<T>() {
  const [reg, setReg] = useState<T | null>(null);
  const [erros, setErros] = useState<Record<string, string>>({});
  return {
    reg,
    erros,
    abrir: (r: T) => {
      setErros({});
      setReg(r);
    },
    fechar: () => setReg(null),
    mudar: (parte: Partial<T>) => setReg((r) => (r ? { ...r, ...parte } : r)),
    // Devolve true quando não há erros
    validar: (e: Record<string, string | false | undefined>) => {
      const limpos: Record<string, string> = {};
      for (const [k, v] of Object.entries(e)) if (v) limpos[k] = v;
      setErros(limpos);
      return Object.keys(limpos).length === 0;
    },
  };
}
