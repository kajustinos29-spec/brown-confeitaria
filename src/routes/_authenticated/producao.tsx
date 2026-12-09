// Módulo de Produção: demanda de pedidos, lista de compras, cronograma reverso, calendário de tarefas e projetos
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CalendarClock, CheckCircle2, ChevronLeft, ChevronRight, Copy, FolderKanban, ListChecks, Plus, ShoppingCart } from "lucide-react";
import { toast } from "sonner";
import {
  Abas,
  Acoes,
  AreaTexto,
  Campo,
  Chip,
  Entrada,
  Indicador,
  Marcador,
  Modal,
  Painel,
  Progresso,
  Selecao,
  Vazio,
  useConfirmar,
  useEdicao,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { copiar } from "@/lib/brown/arquivos";
import { opsProduzirPedido } from "@/lib/brown/automacoes";
import { listaDeCompras, pedidosAProduzir, reservas } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { contem, dataBR, dataHoraBR, hojeISO, isoDe, nomeMes, numeroPedido, paraData, qtd, somarDias, somarMeses } from "@/lib/brown/formato";
import { novo } from "@/lib/brown/padroes";
import type { Producao, Projeto, Tarefa } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/producao")({
  head: () => ({ meta: [{ title: "Produção | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaProducao,
});

const STATUS_PROJETO: { chave: Projeto["status"]; nome: string }[] = [
  { chave: "a_fazer", nome: "A fazer" },
  { chave: "andamento", nome: "Em andamento" },
  { chave: "concluido", nome: "Concluído" },
];

const DIAS_SEMANA = ["Dom", "Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];

function TelaProducao() {
  const { e, gravar, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const hoje = hojeISO();

  const [aba, setAba] = useState<"plano" | "calendario" | "projetos">("plano");
  const [visaoCal, setVisaoCal] = useState<"semana" | "mes">("semana");
  const [refData, setRefData] = useState(hoje);
  const [arrastandoId, setArrastandoId] = useState<string | null>(null);
  const [buscaPlano, setBuscaPlano] = useState("");

  const edTarefa = useEdicao<{ reg: Tarefa; novo: boolean }>();
  const edProjeto = useEdicao<{ reg: Projeto; novo: boolean }>();

  const aProduzir = useMemo(() => {
    return pedidosAProduzir(e)
      .filter((p) => {
        if (!buscaPlano.trim()) return true;
        const cli = e.clientes.find((c) => c.id === p.clienteId)?.nome ?? "";
        return contem(`${numeroPedido(p.numero)} ${cli}`, buscaPlano);
      })
      .sort((a, b) => (a.dataEntrega || "9999").localeCompare(b.dataEntrega || "9999"));
  }, [e, buscaPlano]);

  const res = useMemo(() => reservas(e), [e]);
  const compras = useMemo(() => listaDeCompras(e), [e]);
  const tarefasPendentes = useMemo(() => e.tarefas.filter((t) => !t.feito), [e.tarefas]);
  const projetosAbertos = useMemo(() => e.projetos.filter((p) => p.status !== "concluido"), [e.projetos]);

  // Dias da semana ou mês para o calendário
  const diasCalendario = useMemo(() => {
    const base = paraData(refData);
    if (visaoCal === "semana") {
      const inicio = new Date(base);
      inicio.setDate(base.getDate() - base.getDay());
      return Array.from({ length: 7 }, (_, i) => {
        const d = new Date(inicio);
        d.setDate(inicio.getDate() + i);
        return { iso: isoDe(d), fora: false };
      });
    }
    const primeiro = new Date(base.getFullYear(), base.getMonth(), 1);
    const ultimo = new Date(base.getFullYear(), base.getMonth() + 1, 0);
    const inicioGrid = new Date(primeiro);
    inicioGrid.setDate(primeiro.getDate() - primeiro.getDay());
    const totalCelulas = Math.ceil((primeiro.getDay() + ultimo.getDate()) / 7) * 7;
    return Array.from({ length: totalCelulas }, (_, i) => {
      const d = new Date(inicioGrid);
      d.setDate(inicioGrid.getDate() + i);
      return { iso: isoDe(d), fora: d.getMonth() !== base.getMonth() };
    });
  }, [refData, visaoCal]);

  async function alternarEtapa(prod: Producao, chave: string) {
    const etapas = prod.etapas.map((et) => (et.chave === chave ? { ...et, feito: !et.feito } : et));
    await salvar("producao", { ...prod, etapas }, "Etapa atualizada");
  }

  async function marcarProduzido(pedidoId: string) {
    await gravar(opsProduzirPedido(e, pedidoId, hoje), "Pedido marcado como produzido e estoque atualizado");
  }

  async function moverTarefa(tarefaId: string, novaData: string) {
    const t = e.tarefas.find((x) => x.id === tarefaId);
    if (!t || t.data === novaData) return;
    await salvar("tarefas", { ...t, data: novaData }, `Tarefa movida para ${dataBR(novaData)}`);
  }

  async function salvarTarefa() {
    const f = edTarefa.reg;
    if (!f) return;
    const ok = edTarefa.validar({
      titulo: !f.reg.titulo.trim() && "Informe o título da tarefa.",
      data: !f.reg.data && "Informe a data.",
    });
    if (!ok) return;
    const limpa: Tarefa = { ...f.reg, titulo: f.reg.titulo.trim(), obs: f.reg.obs.trim() };
    if (await salvar("tarefas", limpa, f.novo ? "Tarefa criada" : "Tarefa atualizada")) edTarefa.fechar();
  }

  async function excluirTarefa(t: Tarefa) {
    const ok = await confirmar({ titulo: `Excluir tarefa "${t.titulo}"?` });
    if (ok) await excluir("tarefas", t.id);
  }

  async function salvarProjeto() {
    const f = edProjeto.reg;
    if (!f) return;
    const ok = edProjeto.validar({ nome: !f.reg.nome.trim() && "Informe o nome do projeto." });
    if (!ok) return;
    const limpo: Projeto = { ...f.reg, nome: f.reg.nome.trim(), categoria: f.reg.categoria.trim() || "Geral" };
    if (await salvar("projetos", limpo, f.novo ? "Projeto criado" : "Projeto atualizado")) edProjeto.fechar();
  }

  async function excluirProjeto(p: Projeto) {
    const ok = await confirmar({
      titulo: `Excluir projeto "${p.nome}"?`,
      texto: "As tarefas vinculadas permanecerão salvas sem projeto.",
    });
    if (ok) await excluir("projetos", p.id);
  }

  function textoListaCompras() {
    return [
      "Lista de compras para produção:",
      ...compras.map((c) => `- ${c.insumo.nome}: comprar ${qtd(c.falta)} ${c.insumo.unidade} (necessário ${qtd(c.necessario)} ${c.insumo.unidade})`),
    ].join("\n");
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={CalendarClock} valor={String(aProduzir.length)} legenda="Pedidos a produzir" />
        <Indicador icone={ShoppingCart} valor={String(compras.length)} legenda="Insumos em falta" tom={compras.length ? "bordo" : "neutro"} />
        <Indicador icone={ListChecks} valor={String(tarefasPendentes.length)} legenda="Tarefas pendentes" />
        <Indicador icone={FolderKanban} valor={String(projetosAbertos.length)} legenda="Projetos ativos" />
      </div>

      <Abas
        rotulo="Abas de produção"
        atual={aba}
        aoMudar={setAba}
        abas={[
          { chave: "plano", nome: "Plano e cronograma" },
          { chave: "calendario", nome: "Calendário e tarefas" },
          { chave: "projetos", nome: "Projetos" },
        ]}
      />

      {aba === "plano" && (
        <div className="grid gap-5 lg:grid-cols-[1.6fr_1fr]">
          <Painel
            titulo="Pedidos confirmados para produção"
            acao={
              <Entrada
                type="search"
                aria-label="Filtrar pedidos"
                placeholder="Filtrar pedido ou cliente..."
                value={buscaPlano}
                onChange={(ev) => setBuscaPlano(ev.target.value)}
                className="h-9 w-48"
              />
            }
          >
            {aProduzir.length === 0 ? (
              <Vazio
                icone={CalendarClock}
                titulo="Nenhum pedido pendente de produção"
                texto="Quando você confirmar um pedido na tela de Pedidos, o plano e o cronograma reverso aparecem aqui."
              />
            ) : (
              <div className="space-y-4">
                {aProduzir.map((p) => {
                  const cli = e.clientes.find((c) => c.id === p.clienteId);
                  const prod = e.producao.find((x) => x.pedidoId === p.id);
                  return (
                    <div key={p.id} className="rounded-2xl border p-4">
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold">{numeroPedido(p.numero)}</span>
                            <span className="text-sm text-muted-foreground">{cli?.nome ?? "Cliente"}</span>
                            <Chip tom={p.dataEntrega && p.dataEntrega.slice(0, 10) < hoje ? "bordo" : "teal"}>
                              Entrega: {p.dataEntrega ? dataHoraBR(p.dataEntrega) : "Sem data"}
                            </Chip>
                          </div>
                          <p className="mt-1 text-xs text-muted-foreground">
                            {p.itens
                              .map((it) => {
                                const pr = e.produtos.find((x) => x.id === it.produtoId);
                                return `${qtd(it.qtd)}x ${pr?.nome ?? "Produto"}${it.variacao ? ` (${it.variacao})` : ""}`;
                              })
                              .join(" • ")}
                          </p>
                        </div>
                        <Button type="button" size="sm" onClick={() => void marcarProduzido(p.id)}>
                          <CheckCircle2 /> Marcar produzido
                        </Button>
                      </div>

                      {prod && prod.etapas.length > 0 && (
                        <div className="mt-3 grid gap-2 sm:grid-cols-2 md:grid-cols-3">
                          {prod.etapas.map((et) => (
                            <label
                              key={et.chave}
                              className="flex cursor-pointer items-start gap-2 rounded-xl bg-secondary/50 px-3 py-2 text-xs"
                            >
                              <input
                                type="checkbox"
                                checked={et.feito}
                                onChange={() => void alternarEtapa(prod, et.chave)}
                                className="mt-0.5 size-4 accent-[var(--primary)]"
                              />
                              <span className={et.feito ? "line-through opacity-60" : ""}>
                                <strong className="block">{et.nome}</strong>
                                <span className="text-muted-foreground">{dataHoraBR(et.data)}</span>
                              </span>
                            </label>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </Painel>

          <div className="space-y-5">
            <Painel
              titulo="Lista de compras sugerida"
              acao={
                compras.length > 0 && (
                  <Button
                    type="button"
                    size="sm"
                    variant="outline"
                    onClick={() => void copiar(textoListaCompras()).then((ok) => ok && toast.success("Lista copiada"))}
                  >
                    <Copy /> Copiar
                  </Button>
                )
              }
            >
              {compras.length === 0 ? (
                <p className="text-sm text-muted-foreground">Estoque suficiente para os pedidos confirmados.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {compras.map((c) => (
                    <li key={c.insumo.id} className="flex items-center justify-between gap-2 border-t pt-2">
                      <div>
                        <p className="font-medium">{c.insumo.nome}</p>
                        <p className="text-xs text-muted-foreground">
                          Necessário: {qtd(c.necessario)} {c.insumo.unidade} • Em estoque: {qtd(c.insumo.estoque)} {c.insumo.unidade}
                        </p>
                      </div>
                      <Chip tom="bordo">
                        Falta {qtd(c.falta)} {c.insumo.unidade}
                      </Chip>
                    </li>
                  ))}
                </ul>
              )}
            </Painel>

            <Painel titulo="Insumos reservados">
              {Object.keys(res).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum insumo reservado no momento.</p>
              ) : (
                <ul className="space-y-1.5 text-sm">
                  {Object.entries(res).map(([id, q]) => {
                    const ins = e.insumos.find((i) => i.id === id);
                    if (!ins) return null;
                    return (
                      <li key={id} className="flex justify-between border-t pt-1.5">
                        <span>{ins.nome}</span>
                        <span className="tabular-nums font-medium">
                          {qtd(q)} {ins.unidade}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Painel>
          </div>
        </div>
      )}

      {aba === "calendario" && (
        <Painel
          titulo={visaoCal === "semana" ? "Semana de produção" : nomeMes(refData.slice(0, 7))}
          acao={
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex rounded-xl border p-0.5 text-xs">
                <button
                  type="button"
                  onClick={() => setVisaoCal("semana")}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 ${visaoCal === "semana" ? "bg-primary text-primary-foreground" : ""}`}
                >
                  Semana
                </button>
                <button
                  type="button"
                  onClick={() => setVisaoCal("mes")}
                  className={`cursor-pointer rounded-lg px-2.5 py-1 ${visaoCal === "mes" ? "bg-primary text-primary-foreground" : ""}`}
                >
                  Mês
                </button>
              </div>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Período anterior"
                onClick={() => setRefData((d) => (visaoCal === "semana" ? somarDias(d, -7) : `${somarMeses(d.slice(0, 7), -1)}-01`))}
              >
                <ChevronLeft />
              </Button>
              <Button type="button" variant="outline" size="sm" onClick={() => setRefData(hoje)}>
                Hoje
              </Button>
              <Button
                type="button"
                variant="outline"
                size="icon"
                aria-label="Próximo período"
                onClick={() => setRefData((d) => (visaoCal === "semana" ? somarDias(d, 7) : `${somarMeses(d.slice(0, 7), 1)}-01`))}
              >
                <ChevronRight />
              </Button>
              <Button type="button" onClick={() => edTarefa.abrir({ reg: { ...novo("tarefas"), data: hoje }, novo: true })}>
                <Plus /> Nova tarefa
              </Button>
            </div>
          }
        >
          <p className="mb-3 text-xs text-muted-foreground">Arraste uma tarefa para outro dia para reagendar rapidamente.</p>
          <div className="grid grid-cols-1 gap-2 sm:grid-cols-7">
            {diasCalendario.map((cel) => {
              const tarefasDia = e.tarefas.filter((t) => t.data === cel.iso);
              const dObj = paraData(cel.iso);
              const ehHoje = cel.iso === hoje;
              return (
                <div
                  key={cel.iso}
                  onDragOver={(ev) => ev.preventDefault()}
                  onDrop={() => {
                    if (arrastandoId) void moverTarefa(arrastandoId, cel.iso);
                    setArrastandoId(null);
                  }}
                  className={`min-h-28 rounded-2xl border p-2.5 transition ${cel.fora ? "opacity-45" : ""} ${ehHoje ? "border-primary bg-accent/30" : "bg-background/40"}`}
                >
                  <div className="mb-2 flex items-center justify-between text-xs">
                    <span className="font-semibold">
                      {DIAS_SEMANA[dObj.getDay()]} {dObj.getDate()}
                    </span>
                    <button
                      type="button"
                      title="Adicionar tarefa neste dia"
                      onClick={() => edTarefa.abrir({ reg: { ...novo("tarefas"), data: cel.iso }, novo: true })}
                      className="cursor-pointer rounded-md p-0.5 text-muted-foreground hover:bg-accent hover:text-foreground"
                    >
                      <Plus className="size-3.5" />
                    </button>
                  </div>
                  <div className="space-y-1.5">
                    {tarefasDia.map((t) => (
                      <div
                        key={t.id}
                        draggable
                        onDragStart={() => setArrastandoId(t.id)}
                        onDragEnd={() => setArrastandoId(null)}
                        className="group cursor-grab rounded-xl border bg-card/85 p-2 text-xs shadow-2xs"
                      >
                        <div className="flex items-start gap-1.5">
                          <input
                            type="checkbox"
                            checked={t.feito}
                            aria-label={`Concluir ${t.titulo}`}
                            onChange={() => void salvar("tarefas", { ...t, feito: !t.feito }, t.feito ? "Tarefa reaberta" : "Tarefa concluída")}
                            className="mt-0.5 size-3.5 accent-[var(--primary)]"
                          />
                          <button
                            type="button"
                            onClick={() => edTarefa.abrir({ reg: { ...t }, novo: false })}
                            className={`flex-1 cursor-pointer text-left font-medium ${t.feito ? "line-through opacity-60" : ""}`}
                          >
                            {t.titulo}
                          </button>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              );
            })}
          </div>
        </Painel>
      )}

      {aba === "projetos" && (
        <Painel
          titulo="Projetos da doceria"
          acao={
            <Button type="button" onClick={() => edProjeto.abrir({ reg: { ...novo("projetos"), data: hoje }, novo: true })}>
              <Plus /> Novo projeto
            </Button>
          }
        >
          {e.projetos.length === 0 ? (
            <Vazio
              icone={FolderKanban}
              titulo="Nenhum projeto cadastrado"
              texto="Organize lançamentos, novas embalagens ou melhorias da marca e acompanhe o progresso pelas tarefas."
              acao={
                <Button type="button" onClick={() => edProjeto.abrir({ reg: { ...novo("projetos"), data: hoje }, novo: true })}>
                  <Plus /> Criar primeiro projeto
                </Button>
              }
            />
          ) : (
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {e.projetos.map((proj) => {
                const tarefasProj = e.tarefas.filter((t) => t.projetoId === proj.id);
                const feitas = tarefasProj.filter((t) => t.feito).length;
                const pctProj = tarefasProj.length ? (feitas / tarefasProj.length) * 100 : proj.status === "concluido" ? 100 : 0;
                return (
                  <div key={proj.id} className="flex flex-col justify-between rounded-2xl border p-4">
                    <div className="space-y-3">
                      <div className="flex items-start justify-between gap-2">
                        <div>
                          <div className="flex flex-wrap gap-1.5">
                            <Chip>{proj.categoria}</Chip>
                            <Chip tom={proj.status === "concluido" ? "ok" : proj.status === "andamento" ? "teal" : "neutro"}>
                              {STATUS_PROJETO.find((s) => s.chave === proj.status)?.nome}
                            </Chip>
                          </div>
                          <h3 className="mt-2 font-semibold">{proj.nome}</h3>
                          {proj.data && <p className="text-xs text-muted-foreground">Prazo: {dataBR(proj.data)}</p>}
                        </div>
                        <Acoes
                          nome={proj.nome}
                          aoEditar={() => edProjeto.abrir({ reg: { ...proj }, novo: false })}
                          aoExcluir={() => void excluirProjeto(proj)}
                        />
                      </div>

                      <div>
                        <div className="mb-1 flex justify-between text-xs text-muted-foreground">
                          <span>
                            {feitas}/{tarefasProj.length} tarefa(s)
                          </span>
                          <span>{Math.round(pctProj)}%</span>
                        </div>
                        <Progresso valor={pctProj} rotulo={`Progresso de ${proj.nome}`} />
                      </div>

                      {tarefasProj.length > 0 && (
                        <ul className="space-y-1.5 text-xs">
                          {tarefasProj.map((t) => (
                            <li key={t.id} className="flex items-center justify-between gap-2 border-t pt-1.5">
                              <label className="flex flex-1 cursor-pointer items-center gap-2">
                                <input
                                  type="checkbox"
                                  checked={t.feito}
                                  onChange={() => void salvar("tarefas", { ...t, feito: !t.feito })}
                                  className="size-3.5 accent-[var(--primary)]"
                                />
                                <span className={t.feito ? "line-through opacity-60" : ""}>{t.titulo}</span>
                              </label>
                              <button
                                type="button"
                                className="cursor-pointer text-muted-foreground hover:text-destructive"
                                onClick={() => void excluirTarefa(t)}
                              >
                                Excluir
                              </button>
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      className="mt-4 w-full"
                      onClick={() => edTarefa.abrir({ reg: { ...novo("tarefas"), data: hoje, projetoId: proj.id }, novo: true })}
                    >
                      <Plus /> Adicionar tarefa ao projeto
                    </Button>
                  </div>
                );
              })}
            </div>
          )}
        </Painel>
      )}

      {/* Modal Tarefa */}
      <Modal
        aberto={!!edTarefa.reg}
        aoFechar={edTarefa.fechar}
        titulo={edTarefa.reg?.novo ? "Nova tarefa" : "Editar tarefa"}
        aoSalvar={salvarTarefa}
        rodape={
          edTarefa.reg && !edTarefa.reg.novo ? (
            <Button
              type="button"
              variant="destructive"
              onClick={async () => {
                const t = edTarefa.reg!.reg;
                edTarefa.fechar();
                await excluirTarefa(t);
              }}
            >
              Excluir
            </Button>
          ) : undefined
        }
      >
        {edTarefa.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Título" erro={edTarefa.erros["titulo"]} className="sm:col-span-2">
              <Entrada value={edTarefa.reg.reg.titulo} onChange={(ev) => edTarefa.mudar({ reg: { ...edTarefa.reg!.reg, titulo: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Data" erro={edTarefa.erros["data"]}>
              <Entrada type="date" value={edTarefa.reg.reg.data} onChange={(ev) => edTarefa.mudar({ reg: { ...edTarefa.reg!.reg, data: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Projeto">
              <Selecao value={edTarefa.reg.reg.projetoId} onChange={(ev) => edTarefa.mudar({ reg: { ...edTarefa.reg!.reg, projetoId: ev.target.value } })}>
                <option value="">Sem projeto</option>
                {e.projetos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <div className="sm:col-span-2">
              <Marcador rotulo="Tarefa concluída" marcado={edTarefa.reg.reg.feito} aoMudar={(v) => edTarefa.mudar({ reg: { ...edTarefa.reg!.reg, feito: v } })} />
            </div>
            <Campo rotulo="Observações" className="sm:col-span-2">
              <AreaTexto rows={2} value={edTarefa.reg.reg.obs} onChange={(ev) => edTarefa.mudar({ reg: { ...edTarefa.reg!.reg, obs: ev.target.value } })} />
            </Campo>
          </div>
        )}
      </Modal>

      {/* Modal Projeto */}
      <Modal
        aberto={!!edProjeto.reg}
        aoFechar={edProjeto.fechar}
        titulo={edProjeto.reg?.novo ? "Novo projeto" : "Editar projeto"}
        aoSalvar={salvarProjeto}
      >
        {edProjeto.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome do projeto" erro={edProjeto.erros["nome"]} className="sm:col-span-2">
              <Entrada value={edProjeto.reg.reg.nome} onChange={(ev) => edProjeto.mudar({ reg: { ...edProjeto.reg!.reg, nome: ev.target.value } })} placeholder="Ex.: Lançamento de janeiro" />
            </Campo>
            <Campo rotulo="Categoria">
              <Entrada value={edProjeto.reg.reg.categoria} onChange={(ev) => edProjeto.mudar({ reg: { ...edProjeto.reg!.reg, categoria: ev.target.value } })} placeholder="Lançamento, Embalagem, Marca..." />
            </Campo>
            <Campo rotulo="Prazo">
              <Entrada type="date" value={edProjeto.reg.reg.data} onChange={(ev) => edProjeto.mudar({ reg: { ...edProjeto.reg!.reg, data: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Status" className="sm:col-span-2">
              <Selecao value={edProjeto.reg.reg.status} onChange={(ev) => edProjeto.mudar({ reg: { ...edProjeto.reg!.reg, status: ev.target.value as Projeto["status"] } })}>
                {STATUS_PROJETO.map((s) => (
                  <option key={s.chave} value={s.chave}>
                    {s.nome}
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
