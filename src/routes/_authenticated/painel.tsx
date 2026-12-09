// Dashboard: resumo da doceria, indicadores, próximas encomendas, tarefas da semana e alertas
import { useMemo } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import {
  AlertTriangle,
  ArrowRight,
  CalendarDays,
  ListChecks,
  Package,
  Plus,
  ShoppingBag,
  Target,
  TrendingUp,
  UserPlus,
  Wallet,
} from "lucide-react";
import {
  Campo,
  Chip,
  Entrada,
  EntradaNum,
  Indicador,
  Modal,
  Painel,
  Progresso,
  Selecao,
  useEdicao,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import {
  alertas,
  contasAPagar,
  estoqueBaixo,
  nomeStatus,
  pedidoAberto,
  resumoMes,
  totaisPedido,
} from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, dataBR, dataExtenso, dataHoraBR, hojeISO, mesDe, numeroPedido, pct, qtd, somarDias, somarMeses } from "@/lib/brown/formato";
import { FORMAS, novo } from "@/lib/brown/padroes";
import type { Cliente, Lancamento, Tarefa } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/painel")({
  head: () => ({ meta: [{ title: "Dashboard | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaPainel,
});

function TelaPainel() {
  const { e, cfg, salvar } = useDados();
  const hoje = hojeISO();
  const mesAtual = mesDe(hoje);
  const daqui7 = somarDias(hoje, 7);

  const edCliente = useEdicao<Cliente>();
  const edTarefa = useEdicao<Tarefa>();
  const edDespesa = useEdicao<Lancamento>();

  const resMes = useMemo(() => resumoMes(e, mesAtual, "doceria"), [e, mesAtual]);
  const serieRec = useMemo(
    () => Array.from({ length: 6 }, (_, i) => resumoMes(e, somarMeses(mesAtual, i - 5), "doceria").receita),
    [e, mesAtual],
  );
  const serieLucro = useMemo(
    () => Array.from({ length: 6 }, (_, i) => Math.max(0, resumoMes(e, somarMeses(mesAtual, i - 5), "doceria").lucro)),
    [e, mesAtual],
  );

  const abertos = useMemo(() => e.pedidos.filter((p) => pedidoAberto(p.status)), [e.pedidos]);
  const baixos = useMemo(() => estoqueBaixo(e), [e]);
  const pagar7 = useMemo(() => contasAPagar(e, hoje, 7), [e, hoje]);
  const totalPagar7 = useMemo(() => pagar7.reduce((s, c) => s + c.valor, 0), [pagar7]);
  const metaMes = useMemo(() => e.metas.find((m) => m.mes === mesAtual), [e.metas, mesAtual]);
  const progMeta = metaMes && metaMes.faturamento > 0 ? (resMes.receita / metaMes.faturamento) * 100 : 0;

  const proximas5 = useMemo(
    () =>
      [...abertos]
        .sort((a, b) => (a.dataEntrega || "9999").localeCompare(b.dataEntrega || "9999"))
        .slice(0, 5),
    [abertos],
  );

  const tarefasSemana = useMemo(
    () =>
      e.tarefas
        .filter((t) => !t.data || (t.data >= hoje && t.data <= daqui7) || (!t.feito && t.data < hoje))
        .sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999")),
    [e.tarefas, hoje, daqui7],
  );

  const listaAlertas = useMemo(() => alertas(e, hoje), [e, hoje]);

  async function salvarClienteRapido() {
    if (!edCliente.reg) return;
    if (!edCliente.validar({ nome: !edCliente.reg.nome.trim() && "Informe o nome do cliente." })) return;
    if (await salvar("clientes", { ...edCliente.reg, nome: edCliente.reg.nome.trim() }, "Cliente cadastrado")) edCliente.fechar();
  }

  async function salvarTarefaRapida() {
    if (!edTarefa.reg) return;
    if (!edTarefa.validar({ titulo: !edTarefa.reg.titulo.trim() && "Informe o título." })) return;
    if (await salvar("tarefas", { ...edTarefa.reg, titulo: edTarefa.reg.titulo.trim() }, "Tarefa adicionada")) edTarefa.fechar();
  }

  async function salvarDespesaRapida() {
    if (!edDespesa.reg) return;
    const ok = edDespesa.validar({
      descricao: !edDespesa.reg.descricao.trim() && "Informe a descrição.",
      valor: edDespesa.reg.valor <= 0 && "Informe o valor.",
    });
    if (!ok) return;
    if (
      await salvar(
        "lancamentos",
        { ...edDespesa.reg, descricao: edDespesa.reg.descricao.trim(), categoria: edDespesa.reg.categoria.trim() || "Outros" },
        "Despesa registrada",
      )
    )
      edDespesa.fechar();
  }

  return (
    <div className="space-y-5">
      {/* Boas-vindas e ações rápidas */}
      <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-5">
        <div>
          <p className="text-xs uppercase tracking-wider text-muted-foreground capitalize">{dataExtenso()}</p>
          <h2 className="mt-0.5 text-xl font-semibold">Olá, {cfg.nome}!</h2>
          <p className="text-sm text-muted-foreground">Aqui está o resumo do seu dia e das próximas entregas.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button asChild size="sm">
            <Link to="/pedidos">
              <ShoppingBag /> Novo pedido
            </Link>
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => edCliente.abrir(novo("clientes"))}>
            <UserPlus /> Novo cliente
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => edTarefa.abrir({ ...novo("tarefas"), data: hoje })}>
            <Plus /> Nova tarefa
          </Button>
          <Button type="button" size="sm" variant="outline" onClick={() => edDespesa.abrir({ ...novo("lancamentos"), tipo: "despesa", data: hoje })}>
            <Wallet /> Nova despesa
          </Button>
        </div>
      </div>

      {/* 6 Cards principais */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-6">
        <Indicador icone={TrendingUp} valor={brl(resMes.receita)} legenda="Faturamento do mês" serie={serieRec} />
        <Indicador
          icone={Wallet}
          valor={brl(resMes.lucro)}
          legenda="Lucro estimado"
          serie={serieLucro}
          tom={resMes.lucro < 0 ? "bordo" : "neutro"}
        />
        <Indicador icone={ShoppingBag} valor={String(abertos.length)} legenda="Pedidos em aberto" />
        <Indicador icone={Package} valor={String(baixos.length)} legenda="Estoque baixo" tom={baixos.length ? "bordo" : "neutro"} />
        <Indicador
          icone={CalendarDays}
          valor={brl(totalPagar7)}
          legenda={`Contas (7d): ${pagar7.length}`}
          tom={pagar7.length ? "bordo" : "neutro"}
        />
        <Indicador
          icone={Target}
          valor={metaMes ? pct(progMeta) : "—"}
          legenda={metaMes ? `Meta: ${brl(metaMes.faturamento)}` : "Sem meta no mês"}
          extra={metaMes ? <Progresso valor={progMeta} rotulo="Progresso da meta" /> : undefined}
        />
      </div>

      <div className="grid gap-5 lg:grid-cols-3">
        {/* Próximas 5 encomendas */}
        <Painel
          titulo="Próximas encomendas"
          className="lg:col-span-2"
          acao={
            <Link to="/pedidos" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Ver pedidos <ArrowRight className="size-3.5" />
            </Link>
          }
        >
          {proximas5.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma encomenda aberta no momento.</p>
          ) : (
            <ul className="space-y-2.5 text-sm">
              {proximas5.map((p) => {
                const cli = e.clientes.find((c) => c.id === p.clienteId);
                const itensTxt = p.itens
                  .map((it) => {
                    const pr = e.produtos.find((x) => x.id === it.produtoId);
                    return `${qtd(it.qtd)}x ${pr?.nome ?? "Produto"}`;
                  })
                  .join(", ");
                return (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border p-3">
                    <div className="min-w-0">
                      <p className="font-medium">
                        {numeroPedido(p.numero)} • {cli?.nome ?? "Cliente"}
                      </p>
                      <p className="truncate text-xs text-muted-foreground">{itensTxt}</p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-muted-foreground">{p.dataEntrega ? dataHoraBR(p.dataEntrega) : "Sem data"}</span>
                      <Chip tom={p.status === "pronto" ? "ok" : "teal"}>{nomeStatus(p.status)}</Chip>
                    </div>
                  </li>
                );
              })}
            </ul>
          )}
        </Painel>

        {/* Alertas */}
        <Painel titulo="Alertas">
          {listaAlertas.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Tudo em ordem por aqui!</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {listaAlertas.slice(0, 8).map((a, idx) => (
                <li key={idx}>
                  <Link
                    to={a.rota}
                    className="flex items-start gap-2.5 rounded-2xl border p-2.5 transition hover:bg-accent/50"
                  >
                    <AlertTriangle className="mt-0.5 size-4 shrink-0 text-bordo" />
                    <span className="text-xs leading-snug">{a.texto}</span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </Painel>
      </div>

      {/* Tarefas do dia e da semana */}
      <Painel
        titulo="Tarefas de hoje e da semana"
        acao={
          <div className="flex items-center gap-2">
            <Button type="button" size="sm" variant="outline" onClick={() => edTarefa.abrir({ ...novo("tarefas"), data: hoje })}>
              <Plus /> Tarefa
            </Button>
            <Link to="/producao" className="inline-flex items-center gap-1 text-xs font-medium text-primary hover:underline">
              Calendário <ArrowRight className="size-3.5" />
            </Link>
          </div>
        }
      >
        {tarefasSemana.length === 0 ? (
          <div className="flex items-center justify-center gap-2 py-6 text-sm text-muted-foreground">
            <ListChecks className="size-4" /> Nenhuma tarefa agendada para os próximos 7 dias.
          </div>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
            {tarefasSemana.map((t) => (
              <label
                key={t.id}
                className="flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-sm"
              >
                <input
                  type="checkbox"
                  checked={t.feito}
                  onChange={() => void salvar("tarefas", { ...t, feito: !t.feito })}
                  className="mt-0.5 size-4 accent-[var(--primary)]"
                />
                <div className="min-w-0 flex-1">
                  <p className={`font-medium ${t.feito ? "line-through opacity-60" : ""}`}>{t.titulo}</p>
                  <p className="text-xs text-muted-foreground">
                    {t.data === hoje ? "Hoje" : t.data ? dataBR(t.data) : "Sem data"}
                    {t.data && t.data < hoje && !t.feito ? " (atrasada)" : ""}
                  </p>
                </div>
              </label>
            ))}
          </div>
        )}
      </Painel>

      {/* Modais rápidos */}
      <Modal aberto={!!edCliente.reg} aoFechar={edCliente.fechar} titulo="Novo cliente rápido" aoSalvar={salvarClienteRapido}>
        {edCliente.reg && (
          <div className="grid gap-3">
            <Campo rotulo="Nome" erro={edCliente.erros["nome"]}>
              <Entrada value={edCliente.reg.nome} onChange={(ev) => edCliente.mudar({ nome: ev.target.value })} />
            </Campo>
            <Campo rotulo="WhatsApp">
              <Entrada value={edCliente.reg.whatsapp} onChange={(ev) => edCliente.mudar({ whatsapp: ev.target.value })} />
            </Campo>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edTarefa.reg} aoFechar={edTarefa.fechar} titulo="Nova tarefa" aoSalvar={salvarTarefaRapida}>
        {edTarefa.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Título" erro={edTarefa.erros["titulo"]} className="sm:col-span-2">
              <Entrada value={edTarefa.reg.titulo} onChange={(ev) => edTarefa.mudar({ titulo: ev.target.value })} />
            </Campo>
            <Campo rotulo="Data" className="sm:col-span-2">
              <Entrada type="date" value={edTarefa.reg.data} onChange={(ev) => edTarefa.mudar({ data: ev.target.value })} />
            </Campo>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edDespesa.reg} aoFechar={edDespesa.fechar} titulo="Nova despesa rápida" aoSalvar={salvarDespesaRapida}>
        {edDespesa.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Descrição" erro={edDespesa.erros["descricao"]} className="sm:col-span-2">
              <Entrada value={edDespesa.reg.descricao} onChange={(ev) => edDespesa.mudar({ descricao: ev.target.value })} />
            </Campo>
            <Campo rotulo="Valor" erro={edDespesa.erros["valor"]}>
              <EntradaNum valor={edDespesa.reg.valor} aoMudar={(n) => edDespesa.mudar({ valor: n })} />
            </Campo>
            <Campo rotulo="Forma">
              <Selecao value={edDespesa.reg.forma} onChange={(ev) => edDespesa.mudar({ forma: ev.target.value })}>
                {FORMAS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Selecao>
            </Campo>
          </div>
        )}
      </Modal>
    </div>
  );
}
