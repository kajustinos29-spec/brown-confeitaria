// Módulo de Clientes: cadastro, etiquetas, histórico de pedidos, frequência e lembrete de aniversário
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Cake, History, Plus, ShoppingBag, Users } from "lucide-react";
import {
  Acoes,
  AreaTexto,
  Barra,
  Busca,
  Campo,
  Chip,
  Entrada,
  Filtro,
  Indicador,
  Modal,
  Painel,
  Tabela,
  Vazio,
  useConfirmar,
  useEdicao,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { diasAteAniversario, estatisticasCliente, nomeStatus, totaisPedido } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, contem, dataBR, hojeISO, numeroPedido } from "@/lib/brown/formato";
import { novo } from "@/lib/brown/padroes";
import type { Cliente } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/clientes")({
  head: () => ({ meta: [{ title: "Clientes | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaClientes,
});

const ETIQUETAS_SUGESTAO = ["Recorrente", "Indicação", "Corporativo", "VIP"];

function TelaClientes() {
  const { e, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const hoje = hojeISO();

  const [busca, setBusca] = useState("");
  const [etiqueta, setEtiqueta] = useState("todas");
  const [hist, setHist] = useState<Cliente | null>(null);
  const ed = useEdicao<{ reg: Cliente; novo: boolean; textoEtiquetas: string }>();

  const todasEtiquetas = useMemo(() => {
    const s = new Set<string>();
    for (const c of e.clientes) for (const et of c.etiquetas) if (et.trim()) s.add(et.trim());
    return [...s].sort((a, b) => a.localeCompare(b, "pt-BR"));
  }, [e.clientes]);

  const aniversariantes = useMemo(
    () =>
      e.clientes.filter((c) => {
        const d = diasAteAniversario(c.aniversario, hoje);
        return d !== null && d <= 7;
      }),
    [e.clientes, hoje],
  );

  const statsPorCliente = useMemo(() => {
    const mapa = new Map<string, ReturnType<typeof estatisticasCliente>>();
    for (const c of e.clientes) mapa.set(c.id, estatisticasCliente(e, c.id));
    return mapa;
  }, [e]);

  const ticketGeral = useMemo(() => {
    const comPedido = [...statsPorCliente.values()].filter((s) => s.pedidos.length > 0);
    if (!comPedido.length) return 0;
    const total = comPedido.reduce((s, x) => s + x.total, 0);
    const qtd = comPedido.reduce((s, x) => s + x.pedidos.length, 0);
    return qtd > 0 ? total / qtd : 0;
  }, [statsPorCliente]);

  const lista = useMemo(
    () =>
      e.clientes
        .filter((c) => {
          if (etiqueta === "aniversario") {
            const d = diasAteAniversario(c.aniversario, hoje);
            return d !== null && d <= 30;
          }
          if (etiqueta !== "todas") return c.etiquetas.includes(etiqueta);
          return true;
        })
        .filter((c) => !busca.trim() || contem(`${c.nome} ${c.whatsapp} ${c.endereco} ${c.etiquetas.join(" ")}`, busca))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [e.clientes, etiqueta, busca, hoje],
  );

  function abrirNovo() {
    ed.abrir({ reg: novo("clientes"), novo: true, textoEtiquetas: "" });
  }

  function abrirEditar(c: Cliente) {
    ed.abrir({ reg: { ...c, etiquetas: [...c.etiquetas] }, novo: false, textoEtiquetas: c.etiquetas.join(", ") });
  }

  async function salvarCliente() {
    const f = ed.reg;
    if (!f) return;
    const c = f.reg;
    const ok = ed.validar({ nome: !c.nome.trim() && "Informe o nome do cliente." });
    if (!ok) return;
    const etiquetas = [...new Set(f.textoEtiquetas.split(",").map((x) => x.trim()).filter(Boolean))];
    const pronto: Cliente = {
      ...c,
      nome: c.nome.trim(),
      whatsapp: c.whatsapp.trim(),
      endereco: c.endereco.trim(),
      obs: c.obs.trim(),
      etiquetas,
    };
    if (await salvar("clientes", pronto, f.novo ? "Cliente cadastrado" : "Cliente atualizado")) ed.fechar();
  }

  async function remover(c: Cliente) {
    const ok = await confirmar({
      titulo: `Excluir "${c.nome}"?`,
      texto: "Os pedidos já registrados continuarão salvos, mas sem o vínculo com este cliente.",
    });
    if (ok) await excluir("clientes", c.id);
  }

  const statHist = hist ? statsPorCliente.get(hist.id) ?? estatisticasCliente(e, hist.id) : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={Users} valor={String(e.clientes.length)} legenda="Clientes cadastrados" />
        <Indicador icone={Cake} valor={String(aniversariantes.length)} legenda="Aniversários em 7 dias" tom={aniversariantes.length ? "bordo" : "neutro"} />
        <Indicador icone={ShoppingBag} valor={String([...statsPorCliente.values()].filter((s) => s.pedidos.length > 0).length)} legenda="Clientes com pedidos" />
        <Indicador icone={ShoppingBag} valor={brl(ticketGeral)} legenda="Ticket médio geral" />
      </div>

      <Painel
        titulo="Carteira de clientes"
        acao={
          <Button type="button" onClick={abrirNovo}>
            <Plus /> Novo cliente
          </Button>
        }
      >
        <Barra>
          <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar cliente, WhatsApp ou etiqueta" />
          <Filtro
            rotulo="Filtro"
            valor={etiqueta}
            aoMudar={setEtiqueta}
            opcoes={[
              { valor: "todas", nome: "Todos" },
              { valor: "aniversario", nome: "Aniversário ≤ 30d" },
              ...todasEtiquetas.map((et) => ({ valor: et, nome: et })),
            ]}
          />
        </Barra>

        {e.clientes.length === 0 ? (
          <Vazio
            icone={Users}
            titulo="Nenhum cliente cadastrado ainda"
            texto="Cadastre seus clientes para acompanhar pedidos, preferências e aniversários."
            acao={
              <Button type="button" onClick={abrirNovo}>
                <Plus /> Cadastrar primeiro cliente
              </Button>
            }
          />
        ) : lista.length === 0 ? (
          <Vazio icone={Users} titulo="Nenhum cliente encontrado" texto="Tente outro termo ou filtro." />
        ) : (
          <Tabela>
            <thead>
              <tr>
                <th>Cliente</th>
                <th>Contato</th>
                <th>Pedidos / Total</th>
                <th>Ticket / Frequência</th>
                <th>Aniversário</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((c) => {
                const st = statsPorCliente.get(c.id)!;
                const dAniv = diasAteAniversario(c.aniversario, hoje);
                const foneLimpo = c.whatsapp.replace(/\D/g, "");
                return (
                  <tr key={c.id}>
                    <td>
                      <p className="font-medium">{c.nome}</p>
                      <div className="mt-1 flex flex-wrap gap-1">
                        {c.etiquetas.map((et) => (
                          <Chip key={et}>{et}</Chip>
                        ))}
                      </div>
                    </td>
                    <td>
                      {foneLimpo ? (
                        <a
                          href={`https://wa.me/${foneLimpo.startsWith("55") ? foneLimpo : `55${foneLimpo}`}`}
                          target="_blank"
                          rel="noreferrer"
                          className="text-sm font-medium text-primary underline-offset-2 hover:underline"
                        >
                          {c.whatsapp}
                        </a>
                      ) : (
                        <span className="text-xs text-muted-foreground">Sem WhatsApp</span>
                      )}
                      {c.endereco && <p className="max-w-xs truncate text-xs text-muted-foreground">{c.endereco}</p>}
                    </td>
                    <td className="tabular-nums">
                      <p className="font-medium">{brl(st.total)}</p>
                      <p className="text-xs text-muted-foreground">
                        {st.pedidos.length} pedido(s) {st.ultimo ? `• Último ${dataBR(st.ultimo)}` : ""}
                      </p>
                    </td>
                    <td className="tabular-nums">
                      <p>{brl(st.ticket)}</p>
                      <p className="text-xs text-muted-foreground">
                        {st.frequencia > 0 ? `A cada ${st.frequencia} dia(s)` : "—"}
                      </p>
                    </td>
                    <td>
                      {c.aniversario ? (
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span>{dataBR(c.aniversario)}</span>
                          {dAniv !== null && dAniv <= 7 && (
                            <Chip tom={dAniv === 0 ? "bordo" : "caramelo"}>
                              {dAniv === 0 ? "Hoje!" : `em ${dAniv}d`}
                            </Chip>
                          )}
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">—</span>
                      )}
                    </td>
                    <td>
                      <Acoes nome={c.nome} aoEditar={() => abrirEditar(c)} aoExcluir={() => void remover(c)}>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Histórico de ${c.nome}`} title="Histórico de pedidos" onClick={() => setHist(c)}>
                          <History />
                        </Button>
                      </Acoes>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </Tabela>
        )}
      </Painel>

      {/* Modal Criar/Editar Cliente */}
      <Modal
        aberto={!!ed.reg}
        aoFechar={ed.fechar}
        titulo={ed.reg?.novo ? "Novo cliente" : `Editar ${ed.reg?.reg.nome ?? "cliente"}`}
        aoSalvar={salvarCliente}
      >
        {ed.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome completo" erro={ed.erros["nome"]} className="sm:col-span-2">
              <Entrada value={ed.reg.reg.nome} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, nome: ev.target.value } })} />
            </Campo>
            <Campo rotulo="WhatsApp">
              <Entrada value={ed.reg.reg.whatsapp} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, whatsapp: ev.target.value } })} placeholder="(11) 99999-9999" />
            </Campo>
            <Campo rotulo="Aniversário">
              <Entrada type="date" value={ed.reg.reg.aniversario} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, aniversario: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Endereço" className="sm:col-span-2">
              <Entrada value={ed.reg.reg.endereco} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, endereco: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Etiquetas (separadas por vírgula)" className="sm:col-span-2">
              <Entrada
                value={ed.reg.textoEtiquetas}
                onChange={(ev) => ed.mudar({ textoEtiquetas: ev.target.value })}
                placeholder="Ex.: Recorrente, Indicação"
              />
              <div className="mt-1.5 flex flex-wrap gap-1">
                {ETIQUETAS_SUGESTAO.map((sug) => (
                  <button
                    key={sug}
                    type="button"
                    className="cursor-pointer rounded-full border px-2 py-0.5 text-xs text-muted-foreground hover:bg-accent hover:text-accent-foreground"
                    onClick={() => {
                      const atuais = ed.reg!.textoEtiquetas.split(",").map((x) => x.trim()).filter(Boolean);
                      if (!atuais.includes(sug)) ed.mudar({ textoEtiquetas: [...atuais, sug].join(", ") });
                    }}
                  >
                    + {sug}
                  </button>
                ))}
              </div>
            </Campo>
            <Campo rotulo="Observações e preferências" className="sm:col-span-2">
              <AreaTexto rows={3} value={ed.reg.reg.obs} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, obs: ev.target.value } })} placeholder="Alergias, sabores favoritos, horário preferido..." />
            </Campo>
          </div>
        )}
      </Modal>

      {/* Modal Histórico do Cliente */}
      <Modal aberto={!!hist} aoFechar={() => setHist(null)} titulo={`Histórico: ${hist?.nome ?? ""}`} largo>
        {hist && statHist && (
          <div className="space-y-4">
            <div className="grid grid-cols-2 gap-3 rounded-2xl bg-secondary/60 p-3.5 text-sm sm:grid-cols-4">
              <div>
                <span className="text-xs text-muted-foreground">Total gasto</span>
                <p className="font-semibold tabular-nums">{brl(statHist.total)}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Ticket médio</span>
                <p className="font-semibold tabular-nums">{brl(statHist.ticket)}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Primeiro pedido</span>
                <p className="font-semibold">{statHist.primeiro ? dataBR(statHist.primeiro) : "—"}</p>
              </div>
              <div>
                <span className="text-xs text-muted-foreground">Frequência</span>
                <p className="font-semibold">{statHist.frequencia ? `${statHist.frequencia} dias` : "—"}</p>
              </div>
            </div>
            {hist.obs && (
              <p className="rounded-2xl border p-3 text-sm">
                <strong>Preferências:</strong> {hist.obs}
              </p>
            )}
            <div>
              <h3 className="mb-2 text-sm font-semibold">Pedidos</h3>
              {e.pedidos.filter((p) => p.clienteId === hist.id).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum pedido para este cliente ainda.</p>
              ) : (
                <Tabela>
                  <thead>
                    <tr>
                      <th>Pedido</th>
                      <th>Data</th>
                      <th>Canal</th>
                      <th>Total</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {e.pedidos
                      .filter((p) => p.clienteId === hist.id)
                      .sort((a, b) => b.numero - a.numero)
                      .map((p) => (
                        <tr key={p.id}>
                          <td className="font-medium">{numeroPedido(p.numero)}</td>
                          <td>{dataBR(p.criadoEm)}</td>
                          <td>{p.canal}</td>
                          <td className="tabular-nums">{brl(totaisPedido(p).total)}</td>
                          <td>
                            <Chip>{nomeStatus(p.status)}</Chip>
                          </td>
                        </tr>
                      ))}
                  </tbody>
                </Tabela>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
