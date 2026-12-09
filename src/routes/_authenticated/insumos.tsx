// Módulo de Insumos: estoque, custo unitário, lotes com validade, compras, perdas e histórico de preço
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { AlertTriangle, ArrowDownCircle, ArrowUpCircle, History, Package, Plus } from "lucide-react";
import {
  Acoes,
  Barra,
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
  Selecao,
  Tabela,
  Vazio,
  useConfirmar,
  useEdicao,
  type Tom,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { opsCompra, opsPerda } from "@/lib/brown/automacoes";
import { custoUnitCompra, estoqueBaixo, loteMaisProximo, reservas } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, brlFino, contem, dataBR, diasEntre, hojeISO, novoId, qtd } from "@/lib/brown/formato";
import { FORMAS, novo } from "@/lib/brown/padroes";
import type { Insumo } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/insumos")({
  head: () => ({ meta: [{ title: "Insumos | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaInsumos,
});

interface FormInsumo {
  reg: Insumo;
  novo: boolean;
  validadeInicial: string;
  custoInicial: number;
}

interface FormCompra {
  insumo: Insumo;
  qtd: number;
  preco: number;
  validade: string;
  data: string;
  forma: string;
  pago: boolean;
}

interface FormPerda {
  insumo: Insumo;
  qtd: number;
  data: string;
  obs: string;
}

function statusValidade(validade: string, hoje: string): { texto: string; tom: Tom } {
  const d = diasEntre(hoje, validade);
  if (d < 0) return { texto: `${dataBR(validade)} (vencido)`, tom: "bordo" };
  if (d <= 7) return { texto: `${dataBR(validade)} (${d}d)`, tom: "caramelo" };
  return { texto: dataBR(validade), tom: "ok" };
}

function TelaInsumos() {
  const { e, cfg, gravar, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const hoje = hojeISO();

  const [busca, setBusca] = useState("");
  const [cat, setCat] = useState("todas");
  const [situacao, setSituacao] = useState("todos");

  const ed = useEdicao<FormInsumo>();
  const edCompra = useEdicao<FormCompra>();
  const edPerda = useEdicao<FormPerda>();
  const [hist, setHist] = useState<Insumo | null>(null);

  const res = useMemo(() => reservas(e), [e]);
  const baixos = useMemo(() => estoqueBaixo(e), [e]);

  const comValidadeAlerta = useMemo(
    () =>
      e.insumos.filter((i) => {
        const l = loteMaisProximo(i);
        return l ? diasEntre(hoje, l.validade) <= 7 : false;
      }),
    [e.insumos, hoje],
  );

  const valorEstoque = useMemo(
    () => e.insumos.reduce((s, i) => s + Math.max(0, i.estoque) * i.custoUnit, 0),
    [e.insumos],
  );

  const lista = useMemo(() => {
    return e.insumos
      .filter((i) => (cat === "todas" ? true : i.categoria === cat))
      .filter((i) => {
        if (situacao === "baixo") return i.estoqueMin > 0 && i.estoque <= i.estoqueMin;
        if (situacao === "validade") {
          const l = loteMaisProximo(i);
          return l ? diasEntre(hoje, l.validade) <= 7 : false;
        }
        return true;
      })
      .filter((i) => !busca.trim() || contem(`${i.nome} ${i.fornecedor} ${i.categoria}`, busca))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR"));
  }, [e.insumos, cat, situacao, busca, hoje]);

  function abrirNovo() {
    const reg = novo("insumos");
    reg.categoria = cfg.categoriasInsumo[0] ?? "Ingredientes";
    reg.unidade = cfg.unidades[0] ?? "g";
    ed.abrir({ reg, novo: true, validadeInicial: "", custoInicial: 0 });
  }

  function abrirEditar(i: Insumo) {
    ed.abrir({
      reg: { ...i, lotes: i.lotes.map((l) => ({ ...l })), historico: [...i.historico] },
      novo: false,
      validadeInicial: "",
      custoInicial: i.custoUnit,
    });
  }

  async function salvarInsumo() {
    const f = ed.reg;
    if (!f) return;
    const r = f.reg;
    const ok = ed.validar({
      nome: !r.nome.trim() && "Informe o nome do insumo.",
      qtdCompra: r.qtdCompra < 0 && "Quantidade inválida.",
      precoPago: r.precoPago < 0 && "Preço inválido.",
    });
    if (!ok) return;

    const custoCalc = r.qtdCompra > 0 && r.precoPago > 0 ? custoUnitCompra(r.precoPago, r.qtdCompra) : r.custoUnit;
    let lotes = r.lotes.filter((l) => l.qtd > 0);
    if (f.novo && r.estoque > 0 && lotes.length === 0) {
      lotes = [{ id: novoId(), qtd: r.estoque, validade: f.validadeInicial }];
    }
    const historico = [...r.historico];
    if (custoCalc > 0 && (f.novo || Math.abs(custoCalc - f.custoInicial) > 0.00001)) {
      historico.push({ data: hoje, valor: custoCalc });
    }

    const pronto: Insumo = {
      ...r,
      nome: r.nome.trim(),
      fornecedor: r.fornecedor.trim(),
      custoUnit: custoCalc,
      lotes,
      historico,
    };
    if (await salvar("insumos", pronto, f.novo ? "Insumo cadastrado" : "Insumo atualizado")) ed.fechar();
  }

  async function salvarCompra() {
    const f = edCompra.reg;
    if (!f) return;
    const ok = edCompra.validar({
      qtd: f.qtd <= 0 && "Informe a quantidade comprada.",
      preco: f.preco < 0 && "Informe um preço válido.",
      data: !f.data && "Informe a data da compra.",
    });
    if (!ok) return;
    const ops = opsCompra(e, f.insumo.id, {
      qtd: f.qtd,
      preco: f.preco,
      validade: f.validade,
      data: f.data,
      forma: f.forma,
      pago: f.pago,
    });
    if (await gravar(ops, "Compra registrada no estoque e no financeiro")) edCompra.fechar();
  }

  async function salvarPerda() {
    const f = edPerda.reg;
    if (!f) return;
    const ok = edPerda.validar({
      qtd: f.qtd <= 0 && "Informe a quantidade perdida.",
      data: !f.data && "Informe a data.",
    });
    if (!ok) return;
    const ops = opsPerda(e, f.insumo.id, f.qtd, f.data, f.obs.trim());
    if (await gravar(ops, "Baixa por perda registrada")) edPerda.fechar();
  }

  async function remover(i: Insumo) {
    const ok = await confirmar({
      titulo: `Excluir "${i.nome}"?`,
      texto: "Receitas ou produtos que usam este insumo ficarão sem esse custo.",
    });
    if (ok) await excluir("insumos", i.id);
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={Package} valor={String(e.insumos.length)} legenda="Insumos cadastrados" />
        <Indicador icone={AlertTriangle} valor={String(baixos.length)} legenda="Estoque baixo" tom={baixos.length ? "bordo" : "neutro"} />
        <Indicador icone={History} valor={String(comValidadeAlerta.length)} legenda="Validade próxima ou vencida" tom={comValidadeAlerta.length ? "bordo" : "neutro"} />
        <Indicador icone={ArrowUpCircle} valor={brl(valorEstoque)} legenda="Valor total em estoque" />
      </div>

      <Painel
        titulo="Estoque de insumos"
        acao={
          <Button type="button" onClick={abrirNovo}>
            <Plus /> Novo insumo
          </Button>
        }
      >
        <Barra>
          <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar insumo ou fornecedor" />
          <Filtro
            rotulo="Categoria"
            valor={cat}
            aoMudar={setCat}
            opcoes={[{ valor: "todas", nome: "Todas categorias" }, ...cfg.categoriasInsumo.map((c) => ({ valor: c, nome: c }))]}
          />
          <Filtro
            rotulo="Situação"
            valor={situacao}
            aoMudar={setSituacao}
            opcoes={[
              { valor: "todos", nome: "Todos" },
              { valor: "baixo", nome: "Estoque baixo" },
              { valor: "validade", nome: "Validade ≤ 7d" },
            ]}
          />
        </Barra>

        {e.insumos.length === 0 ? (
          <Vazio
            icone={Package}
            titulo="Nenhum insumo cadastrado ainda"
            texto="Cadastre seus ingredientes, embalagens e descartáveis para calcular o custo real das receitas."
            acao={
              <Button type="button" onClick={abrirNovo}>
                <Plus /> Cadastrar primeiro insumo
              </Button>
            }
          />
        ) : lista.length === 0 ? (
          <Vazio icone={Package} titulo="Nenhum insumo encontrado" texto="Tente limpar a busca ou trocar os filtros." />
        ) : (
          <Tabela>
            <thead>
              <tr>
                <th>Insumo</th>
                <th>Categoria</th>
                <th>Estoque</th>
                <th>Custo unitário</th>
                <th>Próxima validade</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((i) => {
                const baixo = i.estoqueMin > 0 && i.estoque <= i.estoqueMin;
                const reservado = res[i.id] ?? 0;
                const lote = loteMaisProximo(i);
                const val = lote ? statusValidade(lote.validade, hoje) : null;
                return (
                  <tr key={i.id}>
                    <td>
                      <p className="font-medium">{i.nome}</p>
                      {i.fornecedor && <p className="text-xs text-muted-foreground">{i.fornecedor}</p>}
                    </td>
                    <td>
                      <Chip>{i.categoria}</Chip>
                    </td>
                    <td>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-medium tabular-nums">
                          {qtd(i.estoque)} {i.unidade}
                        </span>
                        {baixo && <Chip tom="bordo">Mín. {qtd(i.estoqueMin)}</Chip>}
                      </div>
                      {reservado > 0 && (
                        <p className="text-xs text-muted-foreground">
                          Reservado: {qtd(reservado)} {i.unidade}
                        </p>
                      )}
                    </td>
                    <td className="tabular-nums">
                      {brlFino(i.custoUnit)}/{i.unidade}
                    </td>
                    <td>{val ? <Chip tom={val.tom}>{val.texto}</Chip> : <span className="text-xs text-muted-foreground">—</span>}</td>
                    <td>
                      <Acoes nome={i.nome} aoEditar={() => abrirEditar(i)} aoExcluir={() => void remover(i)}>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          title="Registrar compra"
                          onClick={() =>
                            edCompra.abrir({
                              insumo: i,
                              qtd: i.qtdCompra || 0,
                              preco: i.precoPago || 0,
                              validade: "",
                              data: hoje,
                              forma: "Pix",
                              pago: true,
                            })
                          }
                        >
                          <ArrowUpCircle /> Compra
                        </Button>
                        <Button
                          type="button"
                          variant="ghost"
                          size="sm"
                          title="Baixa por perda"
                          onClick={() => edPerda.abrir({ insumo: i, qtd: 0, data: hoje, obs: "" })}
                        >
                          <ArrowDownCircle /> Perda
                        </Button>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Histórico de ${i.nome}`} title="Histórico e lotes" onClick={() => setHist(i)}>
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

      {/* Modal Criar/Editar Insumo */}
      <Modal
        aberto={!!ed.reg}
        aoFechar={ed.fechar}
        titulo={ed.reg?.novo ? "Novo insumo" : `Editar ${ed.reg?.reg.nome ?? "insumo"}`}
        aoSalvar={salvarInsumo}
      >
        {ed.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome" erro={ed.erros["nome"]} className="sm:col-span-2">
              <Entrada value={ed.reg.reg.nome} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, nome: ev.target.value } })} placeholder="Ex.: Chocolate meio amargo 50%" />
            </Campo>
            <Campo rotulo="Categoria">
              <Selecao value={ed.reg.reg.categoria} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, categoria: ev.target.value } })}>
                {cfg.categoriasInsumo.map((c) => (
                  <option key={c} value={c}>
                    {c}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Unidade de uso">
              <Selecao value={ed.reg.reg.unidade} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, unidade: ev.target.value } })}>
                {cfg.unidades.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Fornecedor" className="sm:col-span-2">
              <Entrada value={ed.reg.reg.fornecedor} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, fornecedor: ev.target.value } })} placeholder="Opcional" />
            </Campo>
            <Campo rotulo={`Qtd da compra (${ed.reg.reg.unidade})`} erro={ed.erros["qtdCompra"]}>
              <EntradaNum valor={ed.reg.reg.qtdCompra} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, qtdCompra: n } })} />
            </Campo>
            <Campo rotulo="Preço pago" erro={ed.erros["precoPago"]}>
              <EntradaNum valor={ed.reg.reg.precoPago} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, precoPago: n } })} />
            </Campo>
            <div className="rounded-2xl bg-secondary/60 px-3.5 py-2.5 text-sm sm:col-span-2">
              Custo calculado por {ed.reg.reg.unidade}:{" "}
              <strong className="tabular-nums">
                {brlFino(
                  ed.reg.reg.qtdCompra > 0 && ed.reg.reg.precoPago > 0
                    ? custoUnitCompra(ed.reg.reg.precoPago, ed.reg.reg.qtdCompra)
                    : ed.reg.reg.custoUnit,
                )}
              </strong>
            </div>
            <Campo rotulo={`Estoque atual (${ed.reg.reg.unidade})`}>
              <EntradaNum valor={ed.reg.reg.estoque} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, estoque: n } })} />
            </Campo>
            <Campo rotulo={`Estoque mínimo (${ed.reg.reg.unidade})`}>
              <EntradaNum valor={ed.reg.reg.estoqueMin} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, estoqueMin: n } })} />
            </Campo>
            {ed.reg.novo && (
              <Campo rotulo="Validade do lote inicial" className="sm:col-span-2">
                <Entrada type="date" value={ed.reg.validadeInicial} onChange={(ev) => ed.mudar({ validadeInicial: ev.target.value })} />
              </Campo>
            )}
          </div>
        )}
      </Modal>

      {/* Modal Entrada de Compra */}
      <Modal
        aberto={!!edCompra.reg}
        aoFechar={edCompra.fechar}
        titulo={`Entrada de compra: ${edCompra.reg?.insumo.nome ?? ""}`}
        descricao="Atualiza estoque, custo médio, lotes e lança a despesa no Financeiro."
        aoSalvar={salvarCompra}
        rotuloSalvar="Registrar compra"
      >
        {edCompra.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo={`Quantidade (${edCompra.reg.insumo.unidade})`} erro={edCompra.erros["qtd"]}>
              <EntradaNum valor={edCompra.reg.qtd} aoMudar={(n) => edCompra.mudar({ qtd: n })} />
            </Campo>
            <Campo rotulo="Valor total pago" erro={edCompra.erros["preco"]}>
              <EntradaNum valor={edCompra.reg.preco} aoMudar={(n) => edCompra.mudar({ preco: n })} />
            </Campo>
            <Campo rotulo="Data da compra" erro={edCompra.erros["data"]}>
              <Entrada type="date" value={edCompra.reg.data} onChange={(ev) => edCompra.mudar({ data: ev.target.value })} />
            </Campo>
            <Campo rotulo="Validade do lote">
              <Entrada type="date" value={edCompra.reg.validade} onChange={(ev) => edCompra.mudar({ validade: ev.target.value })} />
            </Campo>
            <Campo rotulo="Forma de pagamento">
              <Selecao value={edCompra.reg.forma} onChange={(ev) => edCompra.mudar({ forma: ev.target.value })}>
                {FORMAS.map((f) => (
                  <option key={f} value={f}>
                    {f}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <div className="flex items-end pb-2">
              <Marcador rotulo="Já está pago" marcado={edCompra.reg.pago} aoMudar={(v) => edCompra.mudar({ pago: v })} />
            </div>
          </div>
        )}
      </Modal>

      {/* Modal Baixa por Perda */}
      <Modal
        aberto={!!edPerda.reg}
        aoFechar={edPerda.fechar}
        titulo={`Baixa por perda: ${edPerda.reg?.insumo.nome ?? ""}`}
        aoSalvar={salvarPerda}
        rotuloSalvar="Registrar perda"
      >
        {edPerda.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo={`Quantidade perdida (${edPerda.reg.insumo.unidade})`} erro={edPerda.erros["qtd"]}>
              <EntradaNum valor={edPerda.reg.qtd} aoMudar={(n) => edPerda.mudar({ qtd: n })} />
            </Campo>
            <Campo rotulo="Data" erro={edPerda.erros["data"]}>
              <Entrada type="date" value={edPerda.reg.data} onChange={(ev) => edPerda.mudar({ data: ev.target.value })} />
            </Campo>
            <Campo rotulo="Motivo / observação" className="sm:col-span-2">
              <Entrada value={edPerda.reg.obs} onChange={(ev) => edPerda.mudar({ obs: ev.target.value })} placeholder="Ex.: venceu, queimou, embalagem rasgou" />
            </Campo>
          </div>
        )}
      </Modal>

      {/* Modal Histórico e Lotes */}
      <Modal aberto={!!hist} aoFechar={() => setHist(null)} titulo={`Histórico e lotes: ${hist?.nome ?? ""}`} largo>
        {hist && (
          <div className="space-y-5">
            <div>
              <h3 className="mb-2 text-sm font-semibold">Variação do custo por {hist.unidade}</h3>
              {hist.historico.length === 0 ? (
                <p className="text-sm text-muted-foreground">Ainda não há histórico de preços.</p>
              ) : (
                <div className="space-y-3">
                  <GraficoBarras
                    grupos={hist.historico.slice(-10).map((h) => ({ rotulo: dataBR(h.data), valores: [h.valor] }))}
                    series={[{ nome: `Custo/${hist.unidade}`, cor: "var(--teal)" }]}
                    formato={brlFino}
                  />
                  <ul className="space-y-1 text-sm">
                    {[...hist.historico].reverse().slice(0, 8).map((h, idx) => (
                      <li key={idx} className="flex justify-between border-t py-1">
                        <span>{dataBR(h.data)}</span>
                        <span className="tabular-nums font-medium">{brlFino(h.valor)}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Lotes em estoque</h3>
              {hist.lotes.length === 0 ? (
                <p className="text-sm text-muted-foreground">Sem lotes registrados.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {[...hist.lotes]
                    .sort((a, b) => (a.validade || "9999").localeCompare(b.validade || "9999"))
                    .map((l) => (
                      <li key={l.id} className="flex justify-between border-t py-1.5">
                        <span>
                          {qtd(l.qtd)} {hist.unidade}
                        </span>
                        <span>{l.validade ? dataBR(l.validade) : "Sem validade"}</span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
            <div>
              <h3 className="mb-2 text-sm font-semibold">Movimentos recentes</h3>
              {e.movimentos.filter((m) => m.insumoId === hist.id).length === 0 ? (
                <p className="text-sm text-muted-foreground">Nenhum movimento registrado.</p>
              ) : (
                <ul className="space-y-1 text-sm">
                  {e.movimentos
                    .filter((m) => m.insumoId === hist.id)
                    .slice(-10)
                    .reverse()
                    .map((m) => (
                      <li key={m.id} className="flex flex-wrap justify-between gap-2 border-t py-1.5">
                        <span>
                          <Chip tom={m.tipo === "entrada" ? "ok" : m.tipo === "perda" ? "bordo" : "neutro"}>{m.tipo}</Chip>{" "}
                          <span className="ml-1">
                            {qtd(m.qtd)} {hist.unidade}
                          </span>
                          {m.obs && <span className="ml-2 text-xs text-muted-foreground">({m.obs})</span>}
                        </span>
                        <span className="text-xs text-muted-foreground">{dataBR(m.data)}</span>
                      </li>
                    ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </Modal>
    </div>
  );
}
