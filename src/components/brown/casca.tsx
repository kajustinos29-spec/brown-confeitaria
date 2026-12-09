// Estrutura das telas: menu lateral de ícones, topo com título, busca e marca
import { useMemo, useState, type ReactNode } from "react";
import { Link, useLocation, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import {
  BarChart3,
  BookOpen,
  CakeSlice,
  CalendarClock,
  LayoutDashboard,
  LogOut,
  Megaphone,
  Menu,
  Package,
  Search,
  Settings,
  ShoppingBag,
  Users,
  Wallet,
  X,
  type LucideIcon,
} from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { useDados } from "@/lib/brown/dados";
import { contem, numeroPedido } from "@/lib/brown/formato";
import { useTema } from "@/lib/brown/tema";
import { cn } from "@/lib/utils";

type Rota = "/painel" | "/insumos" | "/receitas" | "/produtos" | "/clientes" | "/pedidos" | "/producao" | "/financeiro" | "/marketing" | "/relatorios" | "/configuracoes";
const MENU: { para: Rota; nome: string; sub: string; icone: LucideIcon }[] = [
  { para: "/painel", nome: "Dashboard", sub: "Bem-vinda de volta", icone: LayoutDashboard },
  { para: "/insumos", nome: "Insumos", sub: "Estoque, custos e validades", icone: Package },
  { para: "/receitas", nome: "Receitas", sub: "Fichas técnicas e custos", icone: BookOpen },
  { para: "/produtos", nome: "Produtos", sub: "Preços, margens e fotos", icone: CakeSlice },
  { para: "/clientes", nome: "Clientes", sub: "Cadastro e histórico", icone: Users },
  { para: "/pedidos", nome: "Pedidos", sub: "Encomendas e recibos", icone: ShoppingBag },
  { para: "/producao", nome: "Produção", sub: "Plano, cronograma e tarefas", icone: CalendarClock },
  { para: "/financeiro", nome: "Financeiro", sub: "Receitas, despesas e metas", icone: Wallet },
  { para: "/marketing", nome: "Marketing", sub: "Conteúdo, campanhas e cardápio", icone: Megaphone },
  { para: "/relatorios", nome: "Relatórios", sub: "Vendas, lucro e custos", icone: BarChart3 },
  { para: "/configuracoes", nome: "Configurações", sub: "Doceria, tema e backup", icone: Settings },
];

function BuscaGeral() {
  const { e } = useDados();
  const [q, setQ] = useState("");
  const resultados = useMemo(() => {
    if (q.trim().length < 2) return [];
    const r: { para: Rota; texto: string; tipo: string }[] = [];
    for (const c of e.clientes) if (contem(c.nome, q)) r.push({ para: "/clientes", texto: c.nome, tipo: "Cliente" });
    for (const p of e.produtos) if (contem(p.nome, q)) r.push({ para: "/produtos", texto: p.nome, tipo: "Produto" });
    for (const p of e.receitas) if (contem(p.nome, q)) r.push({ para: "/receitas", texto: p.nome, tipo: "Receita" });
    for (const p of e.insumos) if (contem(p.nome, q)) r.push({ para: "/insumos", texto: p.nome, tipo: "Insumo" });
    for (const p of e.pedidos) {
      const cli = e.clientes.find((c) => c.id === p.clienteId)?.nome ?? "";
      if (contem(numeroPedido(p.numero) + " " + cli, q)) r.push({ para: "/pedidos", texto: `${numeroPedido(p.numero)} ${cli}`, tipo: "Pedido" });
    }
    return r.slice(0, 8);
  }, [q, e]);
  return (
    <div className="relative hidden min-w-0 flex-1 sm:block sm:max-w-xs">
      <Search className="pointer-events-none absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden />
      <input
        type="search"
        aria-label="Busca geral"
        placeholder="Buscar em tudo..."
        value={q}
        onChange={(ev) => setQ(ev.target.value)}
        className="glass h-11 w-full rounded-2xl pl-10 pr-3 text-sm outline-hidden focus:ring-2 focus:ring-ring"
      />
      {q.trim().length >= 2 && (
        <div className="absolute inset-x-0 top-12 z-30 rounded-2xl border bg-popover p-1 shadow-lg">
          {resultados.length === 0 && <p className="px-3 py-2 text-sm text-muted-foreground">Nada encontrado.</p>}
          {resultados.map((r, i) => (
            <Link key={i} to={r.para} onClick={() => setQ("")} className="flex items-center justify-between gap-3 rounded-xl px-3 py-2 text-sm hover:bg-accent">
              <span className="truncate">{r.texto}</span>
              <span className="shrink-0 text-xs text-muted-foreground">{r.tipo}</span>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

export function Casca({ children }: { children: ReactNode }) {
  const { cfg, email } = useDados();
  useTema(cfg.tema);
  const local = useLocation();
  const navegar = useNavigate();
  const fila = useQueryClient();
  const [aberto, setAberto] = useState(false);
  const atual = MENU.find((m) => local.pathname.startsWith(m.para)) ?? MENU[0];

  async function sair() {
    await fila.cancelQueries();
    fila.clear();
    await supabase.auth.signOut();
    void navegar({ to: "/auth", replace: true });
  }

  return (
    <div className="min-h-screen">
      {/* Menu lateral: só ícones no computador (abre com os nomes ao passar o mouse); gaveta no celular */}
      {aberto && <button type="button" aria-label="Fechar menu" className="fixed inset-0 z-40 bg-foreground/30 md:hidden" onClick={() => setAberto(false)} />}
      <aside
        className={cn(
          "group/menu glass fixed inset-y-3 left-3 z-50 flex w-60 flex-col overflow-hidden rounded-3xl py-3 transition-all duration-200 print:hidden md:w-[4.25rem] md:translate-x-0 md:hover:w-60 md:focus-within:w-60",
          aberto ? "translate-x-0" : "-translate-x-[110%]",
        )}
      >
        <div className="mb-2 flex h-11 items-center gap-3 px-3.5">
          <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-2xl bg-primary text-base font-semibold text-primary-foreground">
            {cfg.logo ? <img src={cfg.logo} alt="" className="size-full object-cover" /> : cfg.nome.slice(0, 1).toUpperCase()}
          </span>
          <span className="truncate font-semibold">{cfg.nome}</span>
          <button type="button" aria-label="Fechar menu" className="ml-auto p-1 md:hidden" onClick={() => setAberto(false)}>
            <X className="size-5" />
          </button>
        </div>
        <nav aria-label="Menu principal" className="flex-1 space-y-0.5 overflow-y-auto overflow-x-hidden px-2.5">
          {MENU.map((m) => {
            const ativo = m.para === atual?.para;
            return (
              <Link
                key={m.para}
                to={m.para}
                onClick={() => setAberto(false)}
                aria-current={ativo ? "page" : undefined}
                title={m.nome}
                className={cn("flex h-11 items-center gap-3 rounded-2xl px-3 text-sm transition-colors", ativo ? "bg-primary text-primary-foreground" : "text-muted-foreground hover:bg-accent hover:text-accent-foreground")}
              >
                <m.icone className="size-5 shrink-0" aria-hidden />
                <span className="truncate">{m.nome}</span>
              </Link>
            );
          })}
        </nav>
        <div className="px-2.5 pt-2">
          <button type="button" onClick={() => void sair()} title="Sair" className="flex h-11 w-full cursor-pointer items-center gap-3 rounded-2xl px-3 text-sm text-muted-foreground hover:bg-accent hover:text-accent-foreground">
            <LogOut className="size-5 shrink-0" aria-hidden />
            <span className="truncate">Sair</span>
          </button>
        </div>
      </aside>

      <div className="px-3 pb-10 pt-3 md:pl-[5.75rem] md:pr-6 print:p-0">
        <header className="mb-5 grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-3 print:hidden sm:flex">
          <button type="button" aria-label="Abrir menu" className="glass flex size-11 items-center justify-center rounded-2xl md:hidden" onClick={() => setAberto(true)}>
            <Menu className="size-5" />
          </button>
          <div className="min-w-0 sm:flex-1">
            <h1 className="truncate text-2xl font-semibold tracking-tight">{atual?.nome}</h1>
            <p className="truncate text-sm text-muted-foreground">{atual?.sub}</p>
          </div>
          <BuscaGeral />
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-full bg-accent text-sm font-semibold text-accent-foreground">
              {cfg.logo ? <img src={cfg.logo} alt="" className="size-full object-cover" /> : cfg.nome.slice(0, 1).toUpperCase()}
            </span>
            <div className="hidden min-w-0 lg:block">
              <p className="truncate text-sm font-medium">{cfg.nome}</p>
              <p className="truncate text-xs text-muted-foreground">{email}</p>
            </div>
          </div>
        </header>
        <main>{children}</main>
      </div>
    </div>
  );
}
