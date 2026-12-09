// Módulo Financeiro: lançamentos, contas a pagar/receber, recorrentes, custos de produção, DRE, gráficos e metas
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { ArrowDownCircle, ArrowUpCircle, ChevronLeft, ChevronRight, Flame, Plus, Target, Wallet } from "lucide-react";
import {
  Abas,
  Acoes,
  Barra,
  BarrasH,
  Busca,
  Campo,
  Chip,
  Entrada,
  EntradaNum,
  Filtro,
  GraficoBarras,
  Indicador,
  Marcador,
  Modal,
  Painel,
  Progresso,
  Selecao,
  Tabela,
  Vazio,
  useConfirmar,
  useEdicao,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { opsLancarRecorrente } from "@/lib/brown/automacoes";
import {
  contasAPagar,
  contasAReceber,
  custoProduto,
  lancsMes,
  pedidoAtivo,
  recorrenteLancada,
  resumoMes,
  totalCustoProducao,
  totaisPedido,
} from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, contem, dataBR, hojeISO, mesDe, nomeMes, somarMeses } from "@/lib/brown/formato";
import { FORMAS, novo } from "@/lib/brown/padroes";
import type { CustoProducao, Lancamento, Meta, Recorrente } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaFinanceiro,
});

function TelaFinanceiro() {
  const { e, gravar, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const hoje = hojeISO();

  const [mes, setMes] = useState(mesDe(hoje));
  const [conta, setConta] = useState<"doceria" | "pessoal" | "todas">("doceria");
  const [aba, setAba] = useState<"lancamentos" | "contas" | "custos" | "metas">("lancamentos");
  const [busca, setBusca] = useState("");
  const [filtroTipo, setFiltroTipo] = useState("todos");
  const [filtroStatus, setFiltroStatus] = useState("todos");

  const edLanc = useEdicao<{ reg: Lancamento; novo: boolean }>();
  const edRec = useEdicao<{ reg: Recorrente; novo: boolean }>();
  const edCusto = useEdicao<{ reg: CustoProducao; novo: boolean }>();
  const edMeta = useEdicao<Meta>();

  const res = useMemo(() => resumoMes(e, mes, conta), [e, mes, conta]);
  const aPagar7 = useMemo(() => contasAPagar(e, hoje, 7), [e, hoje]);
  const aPagar30 = useMemo(() => contasAPagar(e, hoje, 30), [e, hoje]);
  const aReceber = useMemo(() => contasAReceber(e), [e]);
  const metaMes = useMemo(() => e.metas.find((m) => m.mes === mes), [e.metas, mes]);

  const lancamentosLista = useMemo(() => {
    return lancsMes(e, mes, conta)
      .filter((l) => (filtroTipo === "todos" ? true : l.tipo === filtroTipo))
      .filter((l) => (filtroStatus === "todos" ? true : l.status === filtroStatus))
      .filter((l) => !busca.trim() || contem(`${l.descricao} ${l.categoria} ${l.forma}`, busca))
      .sort((a, b) => b.data.localeCompare(a.data));
  }, [e, mes, conta, filtroTipo, filtroStatus, busca]);

  // Gráficos dos últimos 6 meses
  const serie6Meses = useMemo(() => {
    return Array.from({ length: 6 }, (_, i) => {
      const m = somarMeses(mes, i - 5);
      const r = resumoMes(e, m, conta);
      return { rotulo: nomeMes(m, true), valores: [r.receita, r.custos + r.despesas] };
    });
  }, [e, mes, conta]);

  const despesasPorCat = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const l of lancsMes(e, mes, conta)) {
      if (l.tipo !== "despesa") continue;
      const cat = l.categoria || "Sem categoria";
      mapa[cat] = (mapa[cat] ?? 0) + l.valor;
    }
    return Object.entries(mapa).map(([rotulo, valor]) => ({ rotulo, valor }));
  }, [e, mes, conta]);

  const vendasPorCanal = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const p of e.pedidos) {
      if (!pedidoAtivo(p.status) || mesDe(p.criadoEm) !== mes) continue;
      mapa[p.canal] = (mapa[p.canal] ?? 0) + totaisPedido(p).total;
    }
    const ifood = e.vendas_ifood.filter((v) => mesDe(v.data) === mes).reduce((s, v) => s + v.total, 0);
    if (ifood > 0) mapa["iFood (diário)"] = (mapa["iFood (diário)"] ?? 0) + ifood;
    return Object.entries(mapa).map(([rotulo, valor]) => ({ rotulo, valor }));
  }, [e, mes]);

  const lucroPorProduto = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const p of e.pedidos) {
      if (!pedidoAtivo(p.status) || mesDe(p.criadoEm) !== mes) continue;
      for (const it of p.itens) {
        const pr = e.produtos.find((x) => x.id === it.produtoId);
        const nome = pr?.nome ?? "Produto";
        const custo = pr ? custoProduto(e, pr) : 0;
        mapa[nome] = (mapa[nome] ?? 0) + (it.preco - custo) * it.qtd;
      }
    }
    return Object.entries(mapa).map(([rotulo, valor]) => ({ rotulo, valor }));
  }, [e, mes]);

  async function salvarLancamento() {
    const f = edLanc.reg;
    if (!f) return;
    const ok = edLanc.validar({
      data: !f.reg.data && "Informe a data.",
      descricao: !f.reg.descricao.trim() && "Informe a descrição.",
      valor: f.reg.valor <= 0 && "Informe um valor maior que zero.",
    });
    if (!ok) return;
    const limpo: Lancamento = {
      ...f.reg,
      descricao: f.reg.descricao.trim(),
      categoria: f.reg.categoria.trim() || (f.reg.tipo === "receita" ? "Vendas" : "Outros"),
    };
    if (await salvar("lancamentos", limpo, f.novo ? "Lançamento salvo" : "Lançamento atualizado")) edLanc.fechar();
  }

  async function removerLancamento(l: Lancamento) {
    const ok = await confirmar({ titulo: `Excluir "${l.descricao}"?` });
    if (ok) await excluir("lancamentos", l.id);
  }

  async function salvarRecorrente() {
    const f = edRec.reg;
    if (!f) return;
    const ok = edRec.validar({
      nome: !f.reg.nome.trim() && "Informe o nome.",
      valor: f.reg.valor <= 0 && "Informe o valor.",
    });
    if (!ok) return;
    const limpa: Recorrente = { ...f.reg, nome: f.reg.nome.trim(), categoria: f.reg.categoria.trim() || "Fixas" };
    if (await salvar("recorrentes", limpa, f.novo ? "Recorrente cadastrada" : "Recorrente atualizada")) edRec.fechar();
  }

  async function removerRecorrente(r: Recorrente) {
    const ok = await confirmar({ titulo: `Excluir "${r.nome}"?` });
    if (ok) await excluir("recorrentes", r.id);
  }

  async function salvarCustoProd() {
    const f = edCusto.reg;
    if (!f) return;
    const ok = edCusto.validar({ nome: !f.reg.nome.trim() && "Informe o nome (ex.: Fornada brownie)." });
    if (!ok) return;
    if (await salvar("custos_producao", { ...f.reg, nome: f.reg.nome.trim() }, f.novo ? "Custo criado" : "Custo atualizado")) edCusto.fechar();
  }

  async function removerCustoProd(c: CustoProducao) {
    const ok = await confirmar({ titulo: `Excluir "${c.nome}"?` });
    if (ok) await excluir("custos_producao", c.id);
  }

  async function salvarMeta() {
    if (!edMeta.reg) return;
    if (await salvar("metas", edMeta.reg, "Meta do mês salva")) edMeta.fechar();
  }

  return (
    <div className="space-y-5">
      {/* Barra de mês e conta */}
      <div className="glass flex flex-wrap items-center justify-between gap-3 rounded-3xl px-4 py-3">
        <div className="flex items-center gap-2">
          <Button type="button" variant="outline" size="icon" aria-label="Mês anterior" onClick={() => setMes((m) => somarMeses(m, -1))}>
            <ChevronLeft />
          </Button>
          <span className="min-w-36 text-center font-semibold capitalize">{nomeMes(mes)}</span>
          <Button type="button" variant="outline" size="icon" aria-label="Próximo mês" onClick={() => setMes((m) => somarMeses(m, 1))}>
            <ChevronRight />
          </Button>
        </div>
        <div className="flex items-center gap-2">
          <span className="text-xs text-muted-foreground">Conta:</span>
          <Selecao aria-label="Filtrar conta" value={conta} onChange={(ev) => setConta(ev.target.value as typeof conta)} className="h-9 w-auto">
            <option value="doceria">Somente doceria</option>
            <option value="pessoal">Somente pessoal</option>
            <option value="todas">Todas as contas</option>
          </Selecao>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={ArrowUpCircle} valor={brl(res.receita)} legenda="Receitas do mês" />
        <Indicador icone={ArrowDownCircle} valor={brl(res.custos + res.despesas)} legenda="Custos + despesas" />
        <Indicador icone={Wallet} valor={brl(res.lucro)} legenda="Lucro líquido (DRE)" tom={res.lucro < 0 ? "bordo" : "neutro"} />
        <Indicador
          icone={Wallet}
          valor={brl(aPagar7.reduce((s, c) => s + c.valor, 0))}
          legenda={`${aPagar7.length} conta(s) nos próximos 7d`}
          tom={aPagar7.length ? "bordo" : "neutro"}
        />
      </div>

      <Abas
        rotulo="Abas do financeiro"
        atual={aba}
        aoMudar={setAba}
        abas={[
          { chave: "lancamentos", nome: "Lançamentos e DRE" },
          { chave: "contas", nome: "Contas e recorrentes" },
          { chave: "custos", nome: "Custos de produção" },
          { chave: "metas", nome: "Metas e gráficos" },
        ]}
      />

      {aba === "lancamentos" && (
        <div className="grid gap-5 lg:grid-cols-[1.7fr_1fr]">
          <Painel
            titulo="Fluxo de caixa do mês"
            acao={
              <Button
                type="button"
                onClick={() =>
                  edLanc.abrir({
                    reg: { ...novo("lancamentos"), data: hoje, conta: conta === "pessoal" ? "pessoal" : "doceria" },
                    novo: true,
                  })
                }
              >
                <Plus /> Novo lançamento
              </Button>
            }
          >
            <Barra>
              <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar descrição ou categoria" />
              <Filtro
                rotulo="Tipo"
                valor={filtroTipo}
                aoMudar={setFiltroTipo}
                opcoes={[
                  { valor: "todos", nome: "Receitas e despesas" },
                  { valor: "receita", nome: "Receitas" },
                  { valor: "despesa", nome: "Despesas" },
                ]}
              />
              <Filtro
                rotulo="Status"
                valor={filtroStatus}
                aoMudar={setFiltroStatus}
                opcoes={[
                  { valor: "todos", nome: "Todos status" },
                  { valor: "pago", nome: "Pagos" },
                  { valor: "pendente", nome: "Pendentes" },
                ]}
              />
            </Barra>

            {lancamentosLista.length === 0 ? (
              <Vazio icone={Wallet} titulo="Nenhum lançamento neste mês" texto="Registre suas vendas, compras e despesas ou confirme pedidos." />
            ) : (
              <Tabela>
                <thead>
                  <tr>
                    <th>Data</th>
                    <th>Descrição</th>
                    <th>Conta</th>
                    <th>Status</th>
                    <th>Valor</th>
                    <th className="text-right">Ações</th>
                  </tr>
                </thead>
                <tbody>
                  {lancamentosLista.map((l) => (
                    <tr key={l.id}>
                      <td className="whitespace-nowrap text-xs">{dataBR(l.data)}</td>
                      <td>
                        <p className="font-medium">{l.descricao}</p>
                        <p className="text-xs text-muted-foreground">
                          {l.categoria} {l.classe ? `• ${l.classe}` : ""} • {l.forma}
                        </p>
                      </td>
                      <td>
                        <Chip tom={l.conta === "doceria" ? "teal" : "neutro"}>{l.conta === "doceria" ? "Doceria" : "Pessoal"}</Chip>
                      </td>
                      <td>
                        <button
                          type="button"
                          onClick={() => void salvar("lancamentos", { ...l, status: l.status === "pago" ? "pendente" : "pago" }, "Status atualizado")}
                          className="cursor-pointer"
                          title="Clique para alternar pago/pendente"
                        >
                          <Chip tom={l.status === "pago" ? "ok" : "caramelo"}>{l.status === "pago" ? "Pago" : "Pendente"}</Chip>
                        </button>
                      </td>
                      <td className={`tabular-nums font-semibold ${l.tipo === "receita" ? "text-sucesso" : "text-destructive"}`}>
                        {l.tipo === "receita" ? "+" : "-"}
                        {brl(l.valor)}
                      </td>
                      <td>
                        <Acoes
                          nome={l.descricao}
                          aoEditar={() => edLanc.abrir({ reg: { ...l }, novo: false })}
                          aoExcluir={() => void removerLancamento(l)}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </Tabela>
            )}
          </Painel>

          <Painel titulo="DRE simplificado do mês">
            <dl className="space-y-3 text-sm">
              <div className="flex justify-between">
                <dt className="text-muted-foreground">Receita bruta</dt>
                <dd className="tabular-nums font-medium">{brl(res.receita)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">(-) Custos de insumos</dt>
                <dd className="tabular-nums text-destructive">{brl(res.custos)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-muted-foreground">(-) Despesas operacionais</dt>
                <dd className="tabular-nums text-destructive">{brl(res.despesas)}</dd>
              </div>
              <div className="flex justify-between border-t pt-3 text-base font-semibold">
                <dt>Resultado (Lucro)</dt>
                <dd className={`tabular-nums ${res.lucro < 0 ? "text-destructive" : "text-sucesso"}`}>{brl(res.lucro)}</dd>
              </div>
            </dl>
          </Painel>
        </div>
      )}

      {aba === "contas" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <div className="space-y-5">
            <Painel titulo="Contas a pagar (próximos 30 dias)">
              {aPagar30.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhuma conta pendente nos próximos 30 dias.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {aPagar30.map((c, idx) => (
                    <li key={idx} className="flex items-center justify-between gap-2 border-t pt-2">
                      <div>
                        <p className="font-medium">{c.descricao}</p>
                        <p className="text-xs text-muted-foreground">Vence em {dataBR(c.data)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold">{brl(c.valor)}</span>
                        <Button
                          type="button"
                          size="sm"
                          variant="outline"
                          onClick={() => {
                            if (c.lancamentoId) {
                              const l = e.lancamentos.find((x) => x.id === c.lancamentoId);
                              if (l) void salvar("lancamentos", { ...l, status: "pago" }, "Conta paga");
                            } else if (c.recorrenteId) {
                              const r = e.recorrentes.find((x) => x.id === c.recorrenteId);
                              if (r) void gravar(opsLancarRecorrente(r, mesDe(c.data), true), "Recorrente lançada como paga");
                            }
                          }}
                        >
                          Pagar
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Painel>

            <Painel titulo="Contas a receber">
              {aReceber.length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum recebimento pendente.</p>
              ) : (
                <ul className="space-y-2 text-sm">
                  {aReceber.map((l) => (
                    <li key={l.id} className="flex items-center justify-between gap-2 border-t pt-2">
                      <div>
                        <p className="font-medium">{l.descricao}</p>
                        <p className="text-xs text-muted-foreground">Previsão: {dataBR(l.data)}</p>
                      </div>
                      <div className="flex items-center gap-2">
                        <span className="tabular-nums font-semibold">{brl(l.valor)}</span>
                        <Button type="button" size="sm" variant="outline" onClick={() => void salvar("lancamentos", { ...l, status: "pago" }, "Recebimento confirmado")}>
                          Receber
                        </Button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </Painel>
          </div>

          <Painel
            titulo="Despesas fixas e assinaturas"
            acao={
              <Button type="button" onClick={() => edRec.abrir({ reg: novo("recorrentes"), novo: true })}>
                <Plus /> Nova recorrente
              </Button>
            }
          >
            {e.recorrentes.length === 0 ? (
              <Vazio icone={Wallet} titulo="Nenhuma despesa recorrente" texto="Cadastre aluguel, internet, MEI, assinaturas e lembre-se dos vencimentos todo mês." />
            ) : (
              <ul className="space-y-2.5 text-sm">
                {e.recorrentes.map((r) => {
                  const lancada = recorrenteLancada(e, r, mes);
                  return (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-2 border-t pt-2.5">
                      <div>
                        <p className="font-medium">
                          {r.nome} {!r.ativo && <Chip>Inativa</Chip>}
                        </p>
                        <p className="text-xs text-muted-foreground">
                          Dia {r.diaVencimento} • {r.classe} • {r.conta} • <strong className="tabular-nums">{brl(r.valor)}</strong>
                        </p>
                      </div>
                      <div className="flex items-center gap-1">
                        {lancada ? (
                          <Chip tom="ok">Lançada em {mes}</Chip>
                        ) : (
                          <Button type="button" size="sm" variant="outline" onClick={() => void gravar(opsLancarRecorrente(r, mes, false), "Lançada no mês")}>
                            Lançar no mês
                          </Button>
                        )}
                        <Acoes nome={r.nome} aoEditar={() => edRec.abrir({ reg: { ...r }, novo: false })} aoExcluir={() => void removerRecorrente(r)} />
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </Painel>
        </div>
      )}

      {aba === "custos" && (
        <Painel
          titulo="Custos de produção por receita"
          acao={
            <Button type="button" onClick={() => edCusto.abrir({ reg: novo("custos_producao"), novo: true })}>
              <Plus /> Novo custo de produção
            </Button>
          }
        >
          {e.custos_producao.length === 0 ? (
            <Vazio
              icone={Flame}
              titulo="Nenhum custo de produção cadastrado"
              texto="Cadastre gás, energia, água e mão de obra por fornada/receita para somar automaticamente nas fichas técnicas."
            />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Nome</th>
                  <th>Gás</th>
                  <th>Energia</th>
                  <th>Água</th>
                  <th>Mão de obra</th>
                  <th>Total</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {e.custos_producao.map((c) => (
                  <tr key={c.id}>
                    <td className="font-medium">{c.nome}</td>
                    <td className="tabular-nums">{brl(c.gas)}</td>
                    <td className="tabular-nums">{brl(c.energia)}</td>
                    <td className="tabular-nums">{brl(c.agua)}</td>
                    <td className="tabular-nums">{brl(c.maoDeObra)}</td>
                    <td className="tabular-nums font-semibold">{brl(totalCustoProducao(c))}</td>
                    <td>
                      <Acoes nome={c.nome} aoEditar={() => edCusto.abrir({ reg: { ...c }, novo: false })} aoExcluir={() => void removerCustoProd(c)} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Painel>
      )}

      {aba === "metas" && (
        <div className="space-y-5">
          <Painel
            titulo={`Metas de ${nomeMes(mes)}`}
            acao={
              <Button
                type="button"
                variant="outline"
                onClick={() => edMeta.abrir(metaMes ? { ...metaMes } : { ...novo("metas"), mes })}
              >
                <Target /> {metaMes ? "Editar meta" : "Definir meta"}
              </Button>
            }
          >
            {!metaMes ? (
              <p className="text-sm text-muted-foreground">Defina uma meta de faturamento e lucro para acompanhar seu progresso no mês.</p>
            ) : (
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>Faturamento</span>
                    <span className="tabular-nums font-medium">
                      {brl(res.receita)} / {brl(metaMes.faturamento)}
                    </span>
                  </div>
                  <Progresso valor={metaMes.faturamento > 0 ? (res.receita / metaMes.faturamento) * 100 : 0} rotulo="Meta de faturamento" />
                </div>
                <div className="space-y-1.5">
                  <div className="flex justify-between text-sm">
                    <span>Lucro</span>
                    <span className="tabular-nums font-medium">
                      {brl(res.lucro)} / {brl(metaMes.lucro)}
                    </span>
                  </div>
                  <Progresso valor={metaMes.lucro > 0 ? (res.lucro / metaMes.lucro) * 100 : 0} rotulo="Meta de lucro" />
                </div>
              </div>
            )}
          </Painel>

          <div className="grid gap-5 lg:grid-cols-2">
            <Painel titulo="Faturamento × Despesas (6 meses)">
              <GraficoBarras
                grupos={serie6Meses}
                series={[
                  { nome: "Faturamento", cor: "var(--teal)" },
                  { nome: "Custos e despesas", cor: "var(--caramelo)" },
                ]}
                formato={brl}
              />
            </Painel>
            <Painel titulo="Despesas por categoria">
              <BarrasH itens={despesasPorCat} formato={brl} cor="var(--bordo)" />
            </Painel>
            <Painel titulo="Vendas por canal">
              <BarrasH itens={vendasPorCanal} formato={brl} cor="var(--teal)" />
            </Painel>
            <Painel titulo="Lucro estimado por produto">
              <BarrasH itens={lucroPorProduto} formato={brl} cor="var(--sucesso)" />
            </Painel>
          </div>
        </div>
      )}

      {/* Modais */}
      <Modal
        aberto={!!edLanc.reg}
        aoFechar={edLanc.fechar}
        titulo={edLanc.reg?.novo ? "Novo lançamento" : "Editar lançamento"}
        aoSalvar={salvarLancamento}
      >
        {edLanc.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Tipo">
              <Selecao value={edLanc.reg.reg.tipo} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, tipo: ev.target.value as "receita" | "despesa" } })}>
                <option value="despesa">Despesa</option>
                <option value="receita">Receita</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Data" erro={edLanc.erros["data"]}>
              <Entrada type="date" value={edLanc.reg.reg.data} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, data: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Descrição" erro={edLanc.erros["descricao"]} className="sm:col-span-2">
              <Entrada value={edLanc.reg.reg.descricao} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, descricao: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Valor" erro={edLanc.erros["valor"]}>
              <EntradaNum valor={edLanc.reg.reg.valor} aoMudar={(n) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, valor: n } })} />
            </Campo>
            <Campo rotulo="Categoria">
              <Entrada value={edLanc.reg.reg.categoria} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, categoria: ev.target.value } })} placeholder="Ex.: Ingredientes, Vendas, Taxas" />
            </Campo>
            <Campo rotulo="Classificação">
              <Selecao value={edLanc.reg.reg.classe} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, classe: ev.target.value as Lancamento["classe"] } })}>
                <option value="">Padrão</option>
                <option value="fixa">Fixa</option>
                <option value="variavel">Variável</option>
                <option value="assinatura">Assinatura</option>
                <option value="imposto">Imposto / Taxa</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Forma">
              <Selecao value={edLanc.reg.reg.forma} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, forma: ev.target.value } })}>
                {FORMAS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Conta">
              <Selecao value={edLanc.reg.reg.conta} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, conta: ev.target.value as "doceria" | "pessoal" } })}>
                <option value="doceria">Doceria</option>
                <option value="pessoal">Pessoal</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Status">
              <Selecao value={edLanc.reg.reg.status} onChange={(ev) => edLanc.mudar({ reg: { ...edLanc.reg!.reg, status: ev.target.value as "pago" | "pendente" } })}>
                <option value="pago">Pago</option>
                <option value="pendente">Pendente</option>
              </Selecao>
            </Campo>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edRec.reg} aoFechar={edRec.fechar} titulo={edRec.reg?.novo ? "Nova recorrente" : "Editar recorrente"} aoSalvar={salvarRecorrente}>
        {edRec.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome" erro={edRec.erros["nome"]} className="sm:col-span-2">
              <Entrada value={edRec.reg.reg.nome} onChange={(ev) => edRec.mudar({ reg: { ...edRec.reg!.reg, nome: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Valor" erro={edRec.erros["valor"]}>
              <EntradaNum valor={edRec.reg.reg.valor} aoMudar={(n) => edRec.mudar({ reg: { ...edRec.reg!.reg, valor: n } })} />
            </Campo>
            <Campo rotulo="Dia do vencimento (1 a 31)">
              <EntradaNum valor={edRec.reg.reg.diaVencimento} aoMudar={(n) => edRec.mudar({ reg: { ...edRec.reg!.reg, diaVencimento: Math.min(31, Math.max(1, Math.round(n))) } })} />
            </Campo>
            <Campo rotulo="Categoria">
              <Entrada value={edRec.reg.reg.categoria} onChange={(ev) => edRec.mudar({ reg: { ...edRec.reg!.reg, categoria: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Classe">
              <Selecao value={edRec.reg.reg.classe} onChange={(ev) => edRec.mudar({ reg: { ...edRec.reg!.reg, classe: ev.target.value as "fixa" | "assinatura" } })}>
                <option value="fixa">Fixa</option>
                <option value="assinatura">Assinatura</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Conta">
              <Selecao value={edRec.reg.reg.conta} onChange={(ev) => edRec.mudar({ reg: { ...edRec.reg!.reg, conta: ev.target.value as "doceria" | "pessoal" } })}>
                <option value="doceria">Doceria</option>
                <option value="pessoal">Pessoal</option>
              </Selecao>
            </Campo>
            <div className="flex items-end pb-2">
              <Marcador rotulo="Ativa" marcado={edRec.reg.reg.ativo} aoMudar={(v) => edRec.mudar({ reg: { ...edRec.reg!.reg, ativo: v } })} />
            </div>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edCusto.reg} aoFechar={edCusto.fechar} titulo={edCusto.reg?.novo ? "Novo custo de produção" : "Editar custo de produção"} aoSalvar={salvarCustoProd}>
        {edCusto.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome (ex.: Fornada padrão)" erro={edCusto.erros["nome"]} className="sm:col-span-2">
              <Entrada value={edCusto.reg.reg.nome} onChange={(ev) => edCusto.mudar({ reg: { ...edCusto.reg!.reg, nome: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Gás">
              <EntradaNum valor={edCusto.reg.reg.gas} aoMudar={(n) => edCusto.mudar({ reg: { ...edCusto.reg!.reg, gas: n } })} />
            </Campo>
            <Campo rotulo="Energia">
              <EntradaNum valor={edCusto.reg.reg.energia} aoMudar={(n) => edCusto.mudar({ reg: { ...edCusto.reg!.reg, energia: n } })} />
            </Campo>
            <Campo rotulo="Água">
              <EntradaNum valor={edCusto.reg.reg.agua} aoMudar={(n) => edCusto.mudar({ reg: { ...edCusto.reg!.reg, agua: n } })} />
            </Campo>
            <Campo rotulo="Mão de obra">
              <EntradaNum valor={edCusto.reg.reg.maoDeObra} aoMudar={(n) => edCusto.mudar({ reg: { ...edCusto.reg!.reg, maoDeObra: n } })} />
            </Campo>
            <div className="rounded-2xl bg-secondary/60 px-3.5 py-2 text-sm sm:col-span-2">
              Total por receita: <strong className="tabular-nums">{brl(totalCustoProducao(edCusto.reg.reg))}</strong>
            </div>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edMeta.reg} aoFechar={edMeta.fechar} titulo={`Meta de ${nomeMes(mes)}`} aoSalvar={salvarMeta}>
        {edMeta.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Meta de faturamento">
              <EntradaNum valor={edMeta.reg.faturamento} aoMudar={(n) => edMeta.mudar({ faturamento: n })} />
            </Campo>
            <Campo rotulo="Meta de lucro">
              <EntradaNum valor={edMeta.reg.lucro} aoMudar={(n) => edMeta.mudar({ lucro: n })} />
            </Campo>
          </div>
        )}
      </Modal>
    </div>
  );
}
