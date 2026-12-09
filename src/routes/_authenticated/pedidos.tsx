// Módulo de Pedidos: encomendas numeradas, cliente rápido, automações, iFood por dia e recibo
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Copy, Plus, Printer, Receipt, ShoppingBag, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import {
  Abas,
  Acoes,
  AreaTexto,
  Barra,
  Busca,
  Campo,
  Chip,
  Entrada,
  EntradaNum,
  Filtro,
  Indicador,
  Marcador,
  Modal,
  Painel,
  Selecao,
  Tabela,
  Vazio,
  useConfirmar,
  useEdicao,
  type Tom,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { copiar } from "@/lib/brown/arquivos";
import { opsExcluirIfood, opsExcluirPedido, opsSalvarIfood, opsSalvarPedido } from "@/lib/brown/automacoes";
import { STATUS, nomeStatus, pedidoAberto, pedidoAtivo, totaisPedido } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, contem, dataBR, dataHoraBR, hojeISO, mesDe, numeroPedido, qtd } from "@/lib/brown/formato";
import { CANAIS, FORMAS, novo } from "@/lib/brown/padroes";
import type { Cliente, Pedido, StatusPedido, VendaIfood } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/pedidos")({
  head: () => ({ meta: [{ title: "Pedidos | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaPedidos,
});

const TOM_STATUS: Record<StatusPedido, Tom> = {
  orcamento: "neutro",
  confirmado: "teal",
  em_producao: "caramelo",
  pronto: "ok",
  entregue: "ok",
  cancelado: "bordo",
};

interface FormPedido {
  reg: Pedido;
  novo: boolean;
  clienteRapido: boolean;
  novoClienteNome: string;
  novoClienteWhats: string;
}

function TelaPedidos() {
  const { e, cfg, gravar } = useDados();
  const confirmar = useConfirmar();
  const hoje = hojeISO();
  const mesAtual = mesDe(hoje);

  const [aba, setAba] = useState<"pedidos" | "ifood">("pedidos");
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [filtroCanal, setFiltroCanal] = useState("todos");
  const [recibo, setRecibo] = useState<Pedido | null>(null);

  const ed = useEdicao<FormPedido>();
  const edIfood = useEdicao<{ reg: VendaIfood; novo: boolean }>();

  const abertos = useMemo(() => e.pedidos.filter((p) => pedidoAberto(p.status)), [e.pedidos]);
  const faturamentoMes = useMemo(
    () =>
      e.pedidos
        .filter((p) => pedidoAtivo(p.status) && mesDe(p.criadoEm) === mesAtual)
        .reduce((s, p) => s + totaisPedido(p).total, 0),
    [e.pedidos, mesAtual],
  );
  const saldoReceber = useMemo(
    () =>
      e.pedidos
        .filter((p) => pedidoAtivo(p.status) && !p.saldoPago)
        .reduce((s, p) => s + totaisPedido(p).saldo, 0),
    [e.pedidos],
  );
  const ifoodMes = useMemo(
    () => e.vendas_ifood.filter((v) => mesDe(v.data) === mesAtual).reduce((s, v) => s + v.total, 0),
    [e.vendas_ifood, mesAtual],
  );

  const listaPedidos = useMemo(() => {
    return e.pedidos
      .filter((p) => (filtroStatus === "todos" ? true : p.status === filtroStatus))
      .filter((p) => (filtroCanal === "todos" ? true : p.canal === filtroCanal))
      .filter((p) => {
        if (!busca.trim()) return true;
        const cli = e.clientes.find((c) => c.id === p.clienteId)?.nome ?? "";
        return contem(`${numeroPedido(p.numero)} ${cli} ${p.cupom} ${p.obs}`, busca);
      })
      .sort((a, b) => b.numero - a.numero);
  }, [e.pedidos, e.clientes, filtroStatus, filtroCanal, busca]);

  const listaIfood = useMemo(
    () => [...e.vendas_ifood].sort((a, b) => b.data.localeCompare(a.data)),
    [e.vendas_ifood],
  );

  function abrirNovoPedido() {
    const reg = novo("pedidos");
    reg.criadoEm = hoje;
    reg.dataEntrega = `${hoje}T14:00`;
    if (e.produtos[0]) {
      reg.itens = [{ produtoId: e.produtos[0].id, variacao: "", qtd: 1, preco: e.produtos[0].preco, obs: "" }];
    }
    ed.abrir({
      reg,
      novo: true,
      clienteRapido: e.clientes.length === 0,
      novoClienteNome: "",
      novoClienteWhats: "",
    });
  }

  function abrirEditarPedido(p: Pedido) {
    ed.abrir({
      reg: { ...p, itens: p.itens.map((it) => ({ ...it })) },
      novo: false,
      clienteRapido: false,
      novoClienteNome: "",
      novoClienteWhats: "",
    });
  }

  async function salvarPedido() {
    const f = ed.reg;
    if (!f) return;
    const itensValidos = f.reg.itens.filter((it) => it.produtoId && it.qtd > 0);
    const ok = ed.validar({
      cliente: f.clienteRapido && !f.novoClienteNome.trim() ? "Informe o nome do novo cliente." : false,
      itens: itensValidos.length === 0 && "Adicione pelo menos um produto com quantidade maior que zero.",
    });
    if (!ok) return;

    let clienteOp: { t: "clientes"; op: "upsert"; id: string; dados: Record<string, unknown> } | null = null;
    let clienteId = f.reg.clienteId;
    if (f.clienteRapido) {
      const cli: Cliente = {
        ...novo("clientes"),
        nome: f.novoClienteNome.trim(),
        whatsapp: f.novoClienteWhats.trim(),
        endereco: f.reg.endereco.trim(),
      };
      const { id, ...dados } = cli;
      clienteId = id;
      clienteOp = { t: "clientes", op: "upsert", id, dados };
    }

    const pedidoPronto: Pedido = {
      ...f.reg,
      clienteId,
      itens: itensValidos,
      cupom: f.reg.cupom.trim(),
      endereco: f.reg.endereco.trim(),
      obs: f.reg.obs.trim(),
    };
    const ops = opsSalvarPedido(e, pedidoPronto, hoje);
    const todas = clienteOp ? [clienteOp, ...ops] : ops;
    if (await gravar(todas, f.novo ? "Pedido salvo" : "Pedido atualizado")) ed.fechar();
  }

  async function mudarStatus(p: Pedido, status: StatusPedido) {
    await gravar(opsSalvarPedido(e, { ...p, status }, hoje), `Status alterado para ${nomeStatus(status)}`);
  }

  async function excluirPedido(p: Pedido) {
    const ok = await confirmar({
      titulo: `Excluir pedido ${numeroPedido(p.numero)}?`,
      texto: "Os lançamentos financeiros e a programação de produção deste pedido também serão removidos.",
    });
    if (ok) await gravar(opsExcluirPedido(e, p.id), "Pedido excluído");
  }

  async function salvarIfood() {
    const f = edIfood.reg;
    if (!f) return;
    const ok = edIfood.validar({
      data: !f.reg.data && "Informe a data.",
      total: f.reg.total <= 0 && "Informe o total vendido.",
    });
    if (!ok) return;
    if (await gravar(opsSalvarIfood(e, f.reg), "Venda iFood salva")) edIfood.fechar();
  }

  async function removerIfood(v: VendaIfood) {
    const ok = await confirmar({
      titulo: `Excluir registro iFood de ${dataBR(v.data)}?`,
      texto: "A receita e a taxa lançadas no Financeiro também serão removidas.",
    });
    if (ok) await gravar(opsExcluirIfood(e, v.id), "Registro removido");
  }

  function textoRecibo(p: Pedido): string {
    const cli = e.clientes.find((c) => c.id === p.clienteId)?.nome ?? "Cliente";
    const tot = totaisPedido(p);
    const linhas = [
      `${cfg.nome} — Pedido ${numeroPedido(p.numero)}`,
      `Cliente: ${cli}`,
      `Status: ${nomeStatus(p.status)}`,
      p.dataEntrega ? `${p.tipoEntrega === "entrega" ? "Entrega" : "Retirada"}: ${dataHoraBR(p.dataEntrega)}` : "",
      p.tipoEntrega === "entrega" && p.endereco ? `Endereço: ${p.endereco}` : "",
      "",
      "Itens:",
      ...p.itens.map((it) => {
        const pr = e.produtos.find((x) => x.id === it.produtoId);
        const varTxt = it.variacao ? ` (${it.variacao})` : "";
        return `- ${qtd(it.qtd)}x ${pr?.nome ?? "Produto"}${varTxt}: ${brl(it.qtd * it.preco)}`;
      }),
      "",
      `Subtotal: ${brl(tot.itens)}`,
      p.desconto > 0 ? `Desconto: -${brl(p.desconto)}` : "",
      p.frete > 0 ? `Frete: ${brl(p.frete)}` : "",
      `Total: ${brl(tot.total)}`,
      `Pagamento: ${p.forma}`,
      p.sinal > 0 ? `Sinal pago: ${brl(p.sinal)}` : "",
      `Saldo restante: ${p.saldoPago ? "Pago" : brl(tot.saldo)}`,
      p.obs ? `Obs.: ${p.obs}` : "",
    ];
    return linhas.filter((l, idx) => l !== "" || (idx > 0 && linhas[idx - 1] !== "")).join("\n");
  }

  const totEd = ed.reg ? totaisPedido(ed.reg.reg) : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={ShoppingBag} valor={String(abertos.length)} legenda="Pedidos em aberto" />
        <Indicador icone={ShoppingBag} valor={brl(faturamentoMes)} legenda="Pedidos ativos no mês" />
        <Indicador icone={Receipt} valor={brl(saldoReceber)} legenda="Saldo a receber" tom={saldoReceber > 0 ? "bordo" : "neutro"} />
        <Indicador icone={ShoppingBag} valor={brl(ifoodMes)} legenda="iFood no mês" />
      </div>

      <Abas
        rotulo="Visões de pedidos"
        atual={aba}
        aoMudar={setAba}
        abas={[
          { chave: "pedidos", nome: "Pedidos e encomendas" },
          { chave: "ifood", nome: "iFood (total do dia)" },
        ]}
      />

      {aba === "pedidos" ? (
        <Painel
          titulo="Pedidos"
          acao={
            <Button type="button" onClick={abrirNovoPedido}>
              <Plus /> Novo pedido
            </Button>
          }
        >
          <Barra>
            <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar por número, cliente ou cupom" />
            <Filtro
              rotulo="Status"
              valor={filtroStatus}
              aoMudar={setFiltroStatus}
              opcoes={[{ valor: "todos", nome: "Todos status" }, ...STATUS.map((s) => ({ valor: s.chave, nome: s.nome }))]}
            />
            <Filtro
              rotulo="Canal"
              valor={filtroCanal}
              aoMudar={setFiltroCanal}
              opcoes={[{ valor: "todos", nome: "Todos canais" }, ...CANAIS.map((c) => ({ valor: c, nome: c }))]}
            />
          </Barra>

          {e.pedidos.length === 0 ? (
            <Vazio
              icone={ShoppingBag}
              titulo="Nenhum pedido ainda. Crie o primeiro!"
              texto="Ao confirmar um pedido, Produção, Estoque e Financeiro se atualizam automaticamente."
              acao={
                <Button type="button" onClick={abrirNovoPedido}>
                  <Plus /> Criar primeiro pedido
                </Button>
              }
            />
          ) : listaPedidos.length === 0 ? (
            <Vazio icone={ShoppingBag} titulo="Nenhum pedido encontrado" texto="Tente outro filtro ou termo de busca." />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Pedido</th>
                  <th>Cliente / Canal</th>
                  <th>Itens</th>
                  <th>Total / Saldo</th>
                  <th>Entrega</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {listaPedidos.map((p) => {
                  const cli = e.clientes.find((c) => c.id === p.clienteId);
                  const tot = totaisPedido(p);
                  return (
                    <tr key={p.id}>
                      <td className="font-semibold tabular-nums">
                        {numeroPedido(p.numero)}
                        <p className="text-xs font-normal text-muted-foreground">{dataBR(p.criadoEm)}</p>
                      </td>
                      <td>
                        <p className="font-medium">{cli?.nome ?? "Sem cliente"}</p>
                        <div className="mt-0.5 flex flex-wrap gap-1">
                          <Chip>{p.canal}</Chip>
                          {p.cupom && <Chip tom="teal">{p.cupom}</Chip>}
                        </div>
                      </td>
                      <td className="max-w-xs text-xs text-muted-foreground">
                        {p.itens
                          .map((it) => {
                            const pr = e.produtos.find((x) => x.id === it.produtoId);
                            return `${qtd(it.qtd)}x ${pr?.nome ?? "Produto"}`;
                          })
                          .join(", ")}
                      </td>
                      <td className="tabular-nums">
                        <p className="font-semibold">{brl(tot.total)}</p>
                        <p className="text-xs text-muted-foreground">
                          {p.saldoPago || tot.saldo === 0 ? "Quitado" : `Saldo: ${brl(tot.saldo)}`}
                        </p>
                      </td>
                      <td className="text-xs">
                        <p>{p.dataEntrega ? dataHoraBR(p.dataEntrega) : "—"}</p>
                        <p className="text-muted-foreground">{p.tipoEntrega === "entrega" ? "Entrega" : "Retirada"}</p>
                      </td>
                      <td>
                        <Selecao
                          aria-label={`Status do pedido ${numeroPedido(p.numero)}`}
                          value={p.status}
                          onChange={(ev) => void mudarStatus(p, ev.target.value as StatusPedido)}
                          className="h-8 w-auto text-xs"
                        >
                          {STATUS.map((s) => (
                            <option key={s.chave} value={s.chave}>
                              {s.nome}
                            </option>
                          ))}
                        </Selecao>
                        <div className="mt-1">
                          <Chip tom={TOM_STATUS[p.status]}>{nomeStatus(p.status)}</Chip>
                        </div>
                      </td>
                      <td>
                        <Acoes nome={numeroPedido(p.numero)} aoEditar={() => abrirEditarPedido(p)} aoExcluir={() => void excluirPedido(p)}>
                          <Button type="button" variant="ghost" size="icon" aria-label={`Recibo de ${numeroPedido(p.numero)}`} title="Recibo" onClick={() => setRecibo(p)}>
                            <Receipt />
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
      ) : (
        <Painel
          titulo="Vendas iFood (total por dia)"
          acao={
            <Button
              type="button"
              onClick={() => edIfood.abrir({ reg: { ...novo("vendas_ifood"), data: hoje }, novo: true })}
            >
              <Plus /> Registrar dia iFood
            </Button>
          }
        >
          {listaIfood.length === 0 ? (
            <Vazio
              icone={ShoppingBag}
              titulo="Nenhum dia de iFood registrado"
              texto="Lance o total vendido no iFood por dia para gerar automaticamente a receita e a taxa no Financeiro."
            />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Total vendido</th>
                  <th>Taxas</th>
                  <th>Líquido</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {listaIfood.map((v) => (
                  <tr key={v.id}>
                    <td>{dataBR(v.data)}</td>
                    <td className="tabular-nums font-medium">{brl(v.total)}</td>
                    <td className="tabular-nums text-destructive">{brl(v.taxa)}</td>
                    <td className="tabular-nums font-semibold">{brl(v.total - v.taxa)}</td>
                    <td>
                      <Acoes
                        nome={dataBR(v.data)}
                        aoEditar={() => edIfood.abrir({ reg: { ...v }, novo: false })}
                        aoExcluir={() => void removerIfood(v)}
                      />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Painel>
      )}

      {/* Modal Criar/Editar Pedido */}
      <Modal
        aberto={!!ed.reg}
        aoFechar={ed.fechar}
        titulo={ed.reg?.novo ? "Novo pedido" : `Editar pedido ${numeroPedido(ed.reg?.reg.numero ?? 0)}`}
        aoSalvar={salvarPedido}
        largo
      >
        {ed.reg && (
          <div className="space-y-4">
            <div className="space-y-2 rounded-2xl border p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-sm font-semibold">Cliente</span>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  onClick={() => ed.mudar({ clienteRapido: !ed.reg!.clienteRapido })}
                >
                  <UserPlus /> {ed.reg.clienteRapido ? "Escolher cliente existente" : "Novo cliente rápido"}
                </Button>
              </div>
              {ed.reg.clienteRapido ? (
                <div className="grid gap-3 sm:grid-cols-2">
                  <Campo rotulo="Nome do novo cliente" erro={ed.erros["cliente"]}>
                    <Entrada value={ed.reg.novoClienteNome} onChange={(ev) => ed.mudar({ novoClienteNome: ev.target.value })} />
                  </Campo>
                  <Campo rotulo="WhatsApp">
                    <Entrada value={ed.reg.novoClienteWhats} onChange={(ev) => ed.mudar({ novoClienteWhats: ev.target.value })} />
                  </Campo>
                </div>
              ) : (
                <Campo rotulo="Selecionar cliente">
                  <Selecao
                    value={ed.reg.reg.clienteId}
                    onChange={(ev) => {
                      const cli = e.clientes.find((c) => c.id === ev.target.value);
                      ed.mudar({
                        reg: {
                          ...ed.reg!.reg,
                          clienteId: ev.target.value,
                          endereco: ed.reg!.reg.endereco || cli?.endereco || "",
                        },
                      });
                    }}
                  >
                    <option value="">Sem cliente vinculado</option>
                    {e.clientes.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.nome}
                      </option>
                    ))}
                  </Selecao>
                </Campo>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-3">
              <Campo rotulo="Status">
                <Selecao
                  value={ed.reg.reg.status}
                  onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, status: ev.target.value as StatusPedido } })}
                >
                  {STATUS.map((s) => (
                    <option key={s.chave} value={s.chave}>
                      {s.nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Canal de venda">
                <Selecao value={ed.reg.reg.canal} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, canal: ev.target.value } })}>
                  {CANAIS.map((c) => (
                    <option key={c} value={c}>
                      {c}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Cupom">
                <Entrada value={ed.reg.reg.cupom} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, cupom: ev.target.value } })} placeholder="Opcional" />
              </Campo>
              <Campo rotulo="Tipo">
                <Selecao
                  value={ed.reg.reg.tipoEntrega}
                  onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, tipoEntrega: ev.target.value as "entrega" | "retirada" } })}
                >
                  <option value="retirada">Retirada</option>
                  <option value="entrega">Entrega</option>
                </Selecao>
              </Campo>
              <Campo rotulo="Data e hora">
                <Entrada
                  type="datetime-local"
                  value={ed.reg.reg.dataEntrega}
                  onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, dataEntrega: ev.target.value } })}
                />
              </Campo>
              <Campo rotulo="Data do pedido">
                <Entrada
                  type="date"
                  value={ed.reg.reg.criadoEm}
                  onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, criadoEm: ev.target.value } })}
                />
              </Campo>
              {ed.reg.reg.tipoEntrega === "entrega" && (
                <Campo rotulo="Endereço de entrega" className="sm:col-span-3">
                  <Entrada value={ed.reg.reg.endereco} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, endereco: ev.target.value } })} />
                </Campo>
              )}
            </div>

            {/* Itens do pedido */}
            <div className="space-y-2 rounded-2xl border p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Itens do pedido</h3>
                <Button
                  type="button"
                  size="sm"
                  variant="outline"
                  disabled={e.produtos.length === 0}
                  onClick={() => {
                    const pr = e.produtos[0];
                    ed.mudar({
                      reg: {
                        ...ed.reg!.reg,
                        itens: [
                          ...ed.reg!.reg.itens,
                          { produtoId: pr?.id ?? "", variacao: "", qtd: 1, preco: pr?.preco ?? 0, obs: "" },
                        ],
                      },
                    });
                  }}
                >
                  <Plus /> Adicionar item
                </Button>
              </div>
              {ed.erros["itens"] && (
                <p role="alert" className="text-xs font-medium text-destructive">
                  {ed.erros["itens"]}
                </p>
              )}
              {e.produtos.length === 0 ? (
                <p className="text-xs text-muted-foreground">Cadastre produtos antes para adicionar itens ao pedido.</p>
              ) : (
                <div className="space-y-2.5">
                  {ed.reg.reg.itens.map((it, idx) => {
                    const pr = e.produtos.find((x) => x.id === it.produtoId);
                    return (
                      <div key={idx} className="grid gap-2 rounded-xl bg-secondary/40 p-2.5 sm:grid-cols-[1fr_9rem_5rem_6.5rem_auto]">
                        <Selecao
                          value={it.produtoId}
                          onChange={(ev) => {
                            const novoPr = e.produtos.find((x) => x.id === ev.target.value);
                            const itens = ed.reg!.reg.itens.map((x, j) =>
                              j === idx ? { ...x, produtoId: ev.target.value, variacao: "", preco: novoPr?.preco ?? 0 } : x,
                            );
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        >
                          <option value="">Produto...</option>
                          {e.produtos.map((p) => (
                            <option key={p.id} value={p.id}>
                              {p.nome} ({brl(p.preco)})
                            </option>
                          ))}
                        </Selecao>
                        <Selecao
                          value={it.variacao}
                          disabled={!pr || pr.variacoes.length === 0}
                          onChange={(ev) => {
                            const v = pr?.variacoes.find((x) => x.nome === ev.target.value);
                            const itens = ed.reg!.reg.itens.map((x, j) =>
                              j === idx ? { ...x, variacao: ev.target.value, preco: v ? v.preco : pr?.preco ?? x.preco } : x,
                            );
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        >
                          <option value="">Padrão</option>
                          {pr?.variacoes.map((v) => (
                            <option key={v.id} value={v.nome}>
                              {v.nome} ({brl(v.preco)})
                            </option>
                          ))}
                        </Selecao>
                        <EntradaNum
                          valor={it.qtd}
                          placeholder="Qtd"
                          aoMudar={(n) => {
                            const itens = ed.reg!.reg.itens.map((x, j) => (j === idx ? { ...x, qtd: n } : x));
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        />
                        <EntradaNum
                          valor={it.preco}
                          placeholder="Preço"
                          aoMudar={(n) => {
                            const itens = ed.reg!.reg.itens.map((x, j) => (j === idx ? { ...x, preco: n } : x));
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        />
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Remover item"
                          onClick={() =>
                            ed.mudar({ reg: { ...ed.reg!.reg, itens: ed.reg!.reg.itens.filter((_, j) => j !== idx) } })
                          }
                        >
                          <Trash2 />
                        </Button>
                        <Entrada
                          placeholder="Observação do item (ex.: sem nozes)"
                          className="sm:col-span-5"
                          value={it.obs}
                          onChange={(ev) => {
                            const itens = ed.reg!.reg.itens.map((x, j) => (j === idx ? { ...x, obs: ev.target.value } : x));
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        />
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            <div className="grid gap-3 sm:grid-cols-4">
              <Campo rotulo="Desconto (R$)">
                <EntradaNum valor={ed.reg.reg.desconto} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, desconto: n } })} />
              </Campo>
              <Campo rotulo="Frete (R$)">
                <EntradaNum valor={ed.reg.reg.frete} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, frete: n } })} />
              </Campo>
              <Campo rotulo="Sinal / entrada (R$)">
                <EntradaNum valor={ed.reg.reg.sinal} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, sinal: n } })} />
              </Campo>
              <Campo rotulo="Forma de pagamento">
                <Selecao value={ed.reg.reg.forma} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, forma: ev.target.value } })}>
                  {FORMAS.map((f) => (
                    <option key={f} value={f}>
                      {f}
                    </option>
                  ))}
                </Selecao>
              </Campo>
            </div>

            <Marcador
              rotulo="Saldo restante já foi pago"
              marcado={ed.reg.reg.saldoPago}
              aoMudar={(v) => ed.mudar({ reg: { ...ed.reg!.reg, saldoPago: v } })}
            />

            {totEd && (
              <div className="grid grid-cols-3 gap-3 rounded-2xl bg-secondary/60 p-3.5 text-sm">
                <div>
                  <span className="text-xs text-muted-foreground">Subtotal</span>
                  <p className="font-semibold tabular-nums">{brl(totEd.itens)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Total</span>
                  <p className="text-base font-semibold tabular-nums">{brl(totEd.total)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Saldo restante</span>
                  <p className="text-base font-semibold tabular-nums text-primary">{brl(totEd.saldo)}</p>
                </div>
              </div>
            )}

            <Campo rotulo="Observações gerais">
              <AreaTexto rows={2} value={ed.reg.reg.obs} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, obs: ev.target.value } })} />
            </Campo>
          </div>
        )}
      </Modal>

      {/* Modal iFood */}
      <Modal
        aberto={!!edIfood.reg}
        aoFechar={edIfood.fechar}
        titulo={edIfood.reg?.novo ? "Registrar dia iFood" : "Editar dia iFood"}
        aoSalvar={salvarIfood}
      >
        {edIfood.reg && (
          <div className="grid gap-3 sm:grid-cols-3">
            <Campo rotulo="Data" erro={edIfood.erros["data"]}>
              <Entrada type="date" value={edIfood.reg.reg.data} onChange={(ev) => edIfood.mudar({ reg: { ...edIfood.reg!.reg, data: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Total vendido" erro={edIfood.erros["total"]}>
              <EntradaNum valor={edIfood.reg.reg.total} aoMudar={(n) => edIfood.mudar({ reg: { ...edIfood.reg!.reg, total: n } })} />
            </Campo>
            <Campo rotulo="Taxa iFood">
              <EntradaNum valor={edIfood.reg.reg.taxa} aoMudar={(n) => edIfood.mudar({ reg: { ...edIfood.reg!.reg, taxa: n } })} />
            </Campo>
          </div>
        )}
      </Modal>

      {/* Modal Recibo */}
      <Modal
        aberto={!!recibo}
        aoFechar={() => setRecibo(null)}
        titulo={`Recibo ${recibo ? numeroPedido(recibo.numero) : ""}`}
        rodape={
          recibo && (
            <>
              <Button
                type="button"
                variant="outline"
                onClick={() => void copiar(textoRecibo(recibo)).then((ok) => ok && toast.success("Recibo copiado"))}
              >
                <Copy /> Copiar resumo
              </Button>
              <Button type="button" onClick={() => window.print()}>
                <Printer /> Imprimir / PDF
              </Button>
            </>
          )
        }
      >
        {recibo && (
          <pre className="whitespace-pre-wrap rounded-2xl border bg-background/80 p-4 font-sans text-sm leading-relaxed">
            {textoRecibo(recibo)}
          </pre>
        )}
      </Modal>
    </div>
  );
}
