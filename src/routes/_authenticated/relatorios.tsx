// Módulo de Relatórios: vendas por período, produto, canal e cliente; lucro x volume; custos e desperdício
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BarChart3, Download, Printer, Trash2, TrendingUp } from "lucide-react";
import {
  BarrasH,
  Campo,
  Entrada,
  GraficoBarras,
  Indicador,
  Painel,
  Selecao,
  Tabela,
  Vazio,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { baixarCSV } from "@/lib/brown/arquivos";
import { custoProduto, pedidoAtivo, totaisPedido } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, brlFino, dataBR, hojeISO, mesDe, qtd } from "@/lib/brown/formato";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({ meta: [{ title: "Relatórios | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaRelatorios,
});

function TelaRelatorios() {
  const { e } = useDados();
  const hoje = hojeISO();
  const inicioMes = `${mesDe(hoje)}-01`;

  const [de, setDe] = useState(inicioMes);
  const [ate, setAte] = useState(hoje);
  const [insumoId, setInsumoId] = useState(e.insumos[0]?.id ?? "");

  const pedidosPeriodo = useMemo(
    () =>
      e.pedidos.filter((p) => pedidoAtivo(p.status) && (!de || p.criadoEm >= de) && (!ate || p.criadoEm <= ate)),
    [e.pedidos, de, ate],
  );

  const ifoodPeriodo = useMemo(
    () => e.vendas_ifood.filter((v) => (!de || v.data >= de) && (!ate || v.data <= ate)),
    [e.vendas_ifood, de, ate],
  );

  const faturamentoPedidos = useMemo(
    () => pedidosPeriodo.reduce((s, p) => s + totaisPedido(p).total, 0),
    [pedidosPeriodo],
  );
  const faturamentoIfood = useMemo(() => ifoodPeriodo.reduce((s, v) => s + v.total, 0), [ifoodPeriodo]);
  const faturamentoTotal = faturamentoPedidos + faturamentoIfood;
  const ticketMedio = pedidosPeriodo.length ? faturamentoPedidos / pedidosPeriodo.length : 0;

  const porProduto = useMemo(() => {
    const mapa = new Map<string, { nome: string; qtd: number; vendas: number; lucro: number }>();
    for (const p of pedidosPeriodo) {
      for (const it of p.itens) {
        const pr = e.produtos.find((x) => x.id === it.produtoId);
        const nome = pr?.nome ?? "Produto";
        const custo = pr ? custoProduto(e, pr) : 0;
        const atual = mapa.get(it.produtoId) ?? { nome, qtd: 0, vendas: 0, lucro: 0 };
        atual.qtd += it.qtd;
        atual.vendas += it.qtd * it.preco;
        atual.lucro += (it.preco - custo) * it.qtd;
        mapa.set(it.produtoId, atual);
      }
    }
    return [...mapa.values()];
  }, [pedidosPeriodo, e]);

  const lucroTotalProdutos = useMemo(() => porProduto.reduce((s, p) => s + p.lucro, 0), [porProduto]);

  const porCanal = useMemo(() => {
    const mapa: Record<string, number> = {};
    for (const p of pedidosPeriodo) mapa[p.canal] = (mapa[p.canal] ?? 0) + totaisPedido(p).total;
    if (faturamentoIfood > 0) mapa["iFood (diário)"] = (mapa["iFood (diário)"] ?? 0) + faturamentoIfood;
    return Object.entries(mapa).map(([rotulo, valor]) => ({ rotulo, valor }));
  }, [pedidosPeriodo, faturamentoIfood]);

  const porCliente = useMemo(() => {
    const mapa = new Map<string, { chave: string; nome: string; pedidos: number; total: number }>();
    for (const p of pedidosPeriodo) {
      const cli = e.clientes.find((c) => c.id === p.clienteId);
      const chave = p.clienteId || "sem_cliente";
      const atual = mapa.get(chave) ?? { chave, nome: cli?.nome ?? "Sem cliente vinculado", pedidos: 0, total: 0 };
      atual.pedidos += 1;
      atual.total += totaisPedido(p).total;
      mapa.set(chave, atual);
    }
    return [...mapa.values()].sort((a, b) => b.total - a.total);
  }, [pedidosPeriodo, e.clientes]);

  const perdasPeriodo = useMemo(
    () =>
      e.movimentos
        .filter((m) => m.tipo === "perda" && (!de || m.data >= de) && (!ate || m.data <= ate))
        .sort((a, b) => b.data.localeCompare(a.data)),
    [e.movimentos, de, ate],
  );
  const totalPerdas = useMemo(() => perdasPeriodo.reduce((s, m) => s + m.valor, 0), [perdasPeriodo]);

  const insumoSelecionado = e.insumos.find((i) => i.id === insumoId) ?? e.insumos[0];

  function exportarCSV() {
    baixarCSV(
      `relatorio-brown-${de || "inicio"}-${ate || "fim"}.csv`,
      ["Produto", "Quantidade vendida", "Faturamento", "Lucro estimado"],
      porProduto.map((p) => [p.nome, p.qtd, p.vendas, p.lucro]),
    );
  }

  return (
    <div className="space-y-5">
      <div className="glass flex flex-wrap items-end justify-between gap-3 rounded-3xl p-4 print:hidden">
        <div className="flex flex-wrap gap-3">
          <Campo rotulo="De">
            <Entrada type="date" value={de} onChange={(ev) => setDe(ev.target.value)} />
          </Campo>
          <Campo rotulo="Até">
            <Entrada type="date" value={ate} onChange={(ev) => setAte(ev.target.value)} />
          </Campo>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" variant="outline" onClick={exportarCSV}>
            <Download /> Exportar CSV
          </Button>
          <Button type="button" onClick={() => window.print()}>
            <Printer /> Imprimir / PDF
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={TrendingUp} valor={brl(faturamentoTotal)} legenda="Vendas no período" />
        <Indicador icone={BarChart3} valor={brl(lucroTotalProdutos)} legenda="Lucro estimado (itens)" />
        <Indicador icone={BarChart3} valor={brl(ticketMedio)} legenda={`Ticket médio (${pedidosPeriodo.length} ped.)`} />
        <Indicador icone={Trash2} valor={brl(totalPerdas)} legenda="Desperdício / perdas" tom={totalPerdas > 0 ? "bordo" : "neutro"} />
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Painel titulo="Produtos mais vendidos (unidades)">
          <BarrasH
            itens={porProduto.map((p) => ({ rotulo: p.nome, valor: p.qtd }))}
            formato={(n) => `${qtd(n)} un`}
            cor="var(--teal)"
            vazio="Nenhuma venda de produto no período."
          />
        </Painel>
        <Painel titulo="Produtos mais lucrativos">
          <BarrasH
            itens={porProduto.map((p) => ({ rotulo: p.nome, valor: p.lucro }))}
            formato={brl}
            cor="var(--sucesso)"
            vazio="Nenhuma venda de produto no período."
          />
        </Painel>
        <Painel titulo="Vendas por canal">
          <BarrasH itens={porCanal} formato={brl} cor="var(--caramelo)" />
        </Painel>
        <Painel
          titulo="Evolução de custo por insumo"
          acao={
            e.insumos.length > 0 && (
              <Selecao
                aria-label="Insumo"
                value={insumoSelecionado?.id ?? ""}
                onChange={(ev) => setInsumoId(ev.target.value)}
                className="h-9 w-48"
              >
                {e.insumos.map((i) => (
                  <option key={i.id} value={i.id}>
                    {i.nome}
                  </option>
                ))}
              </Selecao>
            )
          }
        >
          {!insumoSelecionado || insumoSelecionado.historico.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Sem histórico de variação de custo para este insumo.</p>
          ) : (
            <GraficoBarras
              grupos={insumoSelecionado.historico.slice(-10).map((h) => ({ rotulo: dataBR(h.data), valores: [h.valor] }))}
              series={[{ nome: `Custo/${insumoSelecionado.unidade}`, cor: "var(--teal)" }]}
              formato={brlFino}
            />
          )}
        </Painel>
      </div>

      <div className="grid gap-5 lg:grid-cols-2">
        <Painel titulo="Vendas por cliente">
          {porCliente.length === 0 ? (
            <Vazio icone={BarChart3} titulo="Sem vendas no período" />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Cliente</th>
                  <th>Pedidos</th>
                  <th>Total</th>
                </tr>
              </thead>
              <tbody>
                {porCliente.map((c) => (
                  <tr key={c.chave}>
                    <td className="font-medium">{c.nome}</td>
                    <td>{c.pedidos}</td>
                    <td className="tabular-nums font-semibold">{brl(c.total)}</td>
                  </tr>
                ))}
              </tbody>
            </Tabela>
          )}
        </Painel>

        <Painel titulo="Desperdício e perdas no período">
          {perdasPeriodo.length === 0 ? (
            <p className="py-6 text-center text-sm text-muted-foreground">Nenhuma perda registrada neste período.</p>
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Insumo</th>
                  <th>Qtd</th>
                  <th>Valor</th>
                  <th>Motivo</th>
                </tr>
              </thead>
              <tbody>
                {perdasPeriodo.map((m) => {
                  const ins = e.insumos.find((i) => i.id === m.insumoId);
                  return (
                    <tr key={m.id}>
                      <td className="text-xs">{dataBR(m.data)}</td>
                      <td className="font-medium">{ins?.nome ?? "Insumo"}</td>
                      <td className="tabular-nums">
                        {qtd(m.qtd)} {ins?.unidade ?? ""}
                      </td>
                      <td className="tabular-nums text-destructive">{brl(m.valor)}</td>
                      <td className="text-xs text-muted-foreground">{m.obs || "—"}</td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        </Painel>
      </div>
    </div>
  );
}
