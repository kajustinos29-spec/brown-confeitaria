// Módulo de Receitas (fichas técnicas): ingredientes, custo de produção, leitura em tela cheia e escala por N lotes
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { BookOpen, Clock, Eye, Plus, Trash2, X } from "lucide-react";
import {
  Acoes,
  Barra,
  Busca,
  Campo,
  Chip,
  Entrada,
  EntradaNum,
  Indicador,
  Modal,
  Painel,
  Selecao,
  Tabela,
  AreaTexto,
  Vazio,
  useConfirmar,
  useEdicao,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { custoReceita, totalCustoProducao } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, brlFino, contem, qtd } from "@/lib/brown/formato";
import { novo } from "@/lib/brown/padroes";
import type { Receita } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/receitas")({
  head: () => ({ meta: [{ title: "Receitas | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaReceitas,
});

function TelaReceitas() {
  const { e, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const [busca, setBusca] = useState("");
  const [leitura, setLeitura] = useState<Receita | null>(null);
  const [lotesEscala, setLotesEscala] = useState(1);
  const ed = useEdicao<{ reg: Receita; novo: boolean }>();

  const lista = useMemo(
    () =>
      e.receitas
        .filter((r) => !busca.trim() || contem(r.nome, busca))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [e.receitas, busca],
  );

  const custoMedioUn = useMemo(() => {
    if (!e.receitas.length) return 0;
    return e.receitas.reduce((s, r) => s + custoReceita(e, r).porUnidade, 0) / e.receitas.length;
  }, [e]);

  const tempoMedio = useMemo(() => {
    if (!e.receitas.length) return 0;
    return Math.round(e.receitas.reduce((s, r) => s + r.tempoPreparo + r.tempoForno + r.tempoDescanso, 0) / e.receitas.length);
  }, [e.receitas]);

  function abrirNovo() {
    ed.abrir({ reg: novo("receitas"), novo: true });
  }

  function abrirEditar(r: Receita) {
    ed.abrir({ reg: { ...r, itens: r.itens.map((i) => ({ ...i })) }, novo: false });
  }

  async function salvarReceita() {
    const f = ed.reg;
    if (!f) return;
    const r = f.reg;
    const ok = ed.validar({
      nome: !r.nome.trim() && "Informe o nome da receita.",
      rendimento: r.rendimento <= 0 && "O rendimento precisa ser maior que zero.",
    });
    if (!ok) return;
    const limpa: Receita = {
      ...r,
      nome: r.nome.trim(),
      itens: r.itens.filter((it) => it.insumoId && it.qtd > 0),
    };
    if (await salvar("receitas", limpa, f.novo ? "Receita cadastrada" : "Receita atualizada")) ed.fechar();
  }

  async function remover(r: Receita) {
    const ok = await confirmar({
      titulo: `Excluir "${r.nome}"?`,
      texto: "Produtos ligados a esta receita perderão esse custo base.",
    });
    if (ok) await excluir("receitas", r.id);
  }

  function abrirLeitura(r: Receita) {
    setLotesEscala(1);
    setLeitura(r);
  }

  const custoEd = ed.reg ? custoReceita(e, ed.reg.reg) : null;
  const custoLeitura = leitura ? custoReceita(e, leitura) : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Indicador icone={BookOpen} valor={String(e.receitas.length)} legenda="Receitas cadastradas" />
        <Indicador icone={BookOpen} valor={brlFino(custoMedioUn)} legenda="Custo médio por unidade" />
        <Indicador icone={Clock} valor={`${tempoMedio} min`} legenda="Tempo total médio" />
      </div>

      <Painel
        titulo="Fichas técnicas"
        acao={
          <Button type="button" onClick={abrirNovo}>
            <Plus /> Nova receita
          </Button>
        }
      >
        <Barra>
          <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar receita" />
        </Barra>

        {e.receitas.length === 0 ? (
          <Vazio
            icone={BookOpen}
            titulo="Nenhuma receita ainda"
            texto="Monte suas fichas técnicas com os insumos cadastrados para calcular o custo por unidade."
            acao={
              <Button type="button" onClick={abrirNovo}>
                <Plus /> Criar primeira receita
              </Button>
            }
          />
        ) : lista.length === 0 ? (
          <Vazio icone={BookOpen} titulo="Nenhuma receita encontrada" texto="Tente outro termo de busca." />
        ) : (
          <Tabela>
            <thead>
              <tr>
                <th>Receita</th>
                <th>Rendimento</th>
                <th>Ingredientes</th>
                <th>Custo total</th>
                <th>Custo/un</th>
                <th>Tempo / Validade</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((r) => {
                const c = custoReceita(e, r);
                const tempoTotal = r.tempoPreparo + r.tempoForno + r.tempoDescanso;
                return (
                  <tr key={r.id}>
                    <td className="font-medium">{r.nome}</td>
                    <td>{qtd(r.rendimento)} un</td>
                    <td>{r.itens.length} item(ns)</td>
                    <td className="tabular-nums">{brl(c.total)}</td>
                    <td className="font-medium tabular-nums">{brlFino(c.porUnidade)}</td>
                    <td>
                      <div className="flex flex-wrap gap-1">
                        {tempoTotal > 0 && <Chip>{tempoTotal} min</Chip>}
                        {r.validadeDias > 0 && <Chip tom="teal">{r.validadeDias}d</Chip>}
                      </div>
                    </td>
                    <td>
                      <Acoes nome={r.nome} aoEditar={() => abrirEditar(r)} aoExcluir={() => void remover(r)}>
                        <Button type="button" variant="ghost" size="sm" onClick={() => abrirLeitura(r)}>
                          <Eye /> Visualizar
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

      {/* Modal Criar/Editar Receita */}
      <Modal
        aberto={!!ed.reg}
        aoFechar={ed.fechar}
        titulo={ed.reg?.novo ? "Nova receita" : `Editar ${ed.reg?.reg.nome ?? "receita"}`}
        aoSalvar={salvarReceita}
        largo
      >
        {ed.reg && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-3">
              <Campo rotulo="Nome da receita" erro={ed.erros["nome"]} className="sm:col-span-2">
                <Entrada value={ed.reg.reg.nome} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, nome: ev.target.value } })} placeholder="Ex.: Massa tradicional de brownie" />
              </Campo>
              <Campo rotulo="Rendimento (unidades)" erro={ed.erros["rendimento"]}>
                <EntradaNum valor={ed.reg.reg.rendimento} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, rendimento: n } })} />
              </Campo>
              <Campo rotulo="Custo de produção (Financeiro)" className="sm:col-span-3" dica="Gás, energia, água e mão de obra cadastrados no Financeiro.">
                <Selecao
                  value={ed.reg.reg.custoProducaoId}
                  onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, custoProducaoId: ev.target.value } })}
                >
                  <option value="">Sem custo de produção</option>
                  {e.custos_producao.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.nome || "Padrão"} ({brl(totalCustoProducao(c))})
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Preparo (min)">
                <EntradaNum valor={ed.reg.reg.tempoPreparo} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, tempoPreparo: n } })} />
              </Campo>
              <Campo rotulo="Forno (min)">
                <EntradaNum valor={ed.reg.reg.tempoForno} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, tempoForno: n } })} />
              </Campo>
              <Campo rotulo="Descanso (min)">
                <EntradaNum valor={ed.reg.reg.tempoDescanso} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, tempoDescanso: n } })} />
              </Campo>
              <Campo rotulo="Validade pronto (dias)">
                <EntradaNum valor={ed.reg.reg.validadeDias} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, validadeDias: n } })} />
              </Campo>
            </div>

            <div className="space-y-2 rounded-2xl border p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Ingredientes</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={e.insumos.length === 0}
                  onClick={() =>
                    ed.mudar({
                      reg: {
                        ...ed.reg!.reg,
                        itens: [...ed.reg!.reg.itens, { insumoId: e.insumos[0]?.id ?? "", qtd: 0 }],
                      },
                    })
                  }
                >
                  <Plus /> Adicionar ingrediente
                </Button>
              </div>
              {e.insumos.length === 0 ? (
                <p className="text-xs text-muted-foreground">Cadastre insumos antes para montar os ingredientes.</p>
              ) : ed.reg.reg.itens.length === 0 ? (
                <p className="text-xs text-muted-foreground">Nenhum ingrediente adicionado.</p>
              ) : (
                <div className="space-y-2">
                  {ed.reg.reg.itens.map((it, idx) => {
                    const ins = e.insumos.find((x) => x.id === it.insumoId);
                    return (
                      <div key={idx} className="grid grid-cols-[1fr_7rem_auto_auto] items-center gap-2">
                        <Selecao
                          value={it.insumoId}
                          onChange={(ev) => {
                            const itens = ed.reg!.reg.itens.map((x, j) => (j === idx ? { ...x, insumoId: ev.target.value } : x));
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        >
                          <option value="">Selecione...</option>
                          {e.insumos.map((i) => (
                            <option key={i.id} value={i.id}>
                              {i.nome} ({i.unidade})
                            </option>
                          ))}
                        </Selecao>
                        <EntradaNum
                          valor={it.qtd}
                          placeholder={ins?.unidade ?? "Qtd"}
                          aoMudar={(n) => {
                            const itens = ed.reg!.reg.itens.map((x, j) => (j === idx ? { ...x, qtd: n } : x));
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        />
                        <span className="w-20 text-right text-xs tabular-nums text-muted-foreground">
                          {brl((ins?.custoUnit ?? 0) * it.qtd)}
                        </span>
                        <Button
                          type="button"
                          variant="ghost"
                          size="icon"
                          aria-label="Remover ingrediente"
                          onClick={() => {
                            const itens = ed.reg!.reg.itens.filter((_, j) => j !== idx);
                            ed.mudar({ reg: { ...ed.reg!.reg, itens } });
                          }}
                        >
                          <Trash2 />
                        </Button>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {custoEd && (
              <div className="grid gap-2 rounded-2xl bg-secondary/60 p-3.5 text-sm sm:grid-cols-4">
                <div>
                  <span className="text-xs text-muted-foreground">Ingredientes</span>
                  <p className="font-semibold tabular-nums">{brl(custoEd.ingredientes)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Produção</span>
                  <p className="font-semibold tabular-nums">{brl(custoEd.producao)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Custo total</span>
                  <p className="font-semibold tabular-nums">{brl(custoEd.total)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Por unidade</span>
                  <p className="font-semibold tabular-nums text-primary">{brlFino(custoEd.porUnidade)}</p>
                </div>
              </div>
            )}

            <Campo rotulo="Modo de preparo">
              <AreaTexto rows={5} value={ed.reg.reg.preparo} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, preparo: ev.target.value } })} placeholder="Passo a passo para preparar e assar..." />
            </Campo>
          </div>
        )}
      </Modal>

      {/* Modo leitura em tela cheia + Escalar por N lotes */}
      {leitura && (
        <div role="dialog" aria-modal="true" aria-label={leitura.nome} className="fixed inset-0 z-50 overflow-y-auto bg-background p-4 sm:p-8">
          <div className="mx-auto max-w-4xl space-y-6">
            <div className="flex flex-wrap items-start justify-between gap-4 border-b pb-4">
              <div>
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Modo leitura</p>
                <h2 className="text-3xl font-semibold">{leitura.nome}</h2>
                <div className="mt-2 flex flex-wrap gap-2">
                  <Chip tom="teal">Rende {qtd(leitura.rendimento * lotesEscala)} un</Chip>
                  {leitura.tempoPreparo > 0 && <Chip>Preparo: {leitura.tempoPreparo} min</Chip>}
                  {leitura.tempoForno > 0 && <Chip>Forno: {leitura.tempoForno} min</Chip>}
                  {leitura.tempoDescanso > 0 && <Chip>Descanso: {leitura.tempoDescanso} min</Chip>}
                  {leitura.validadeDias > 0 && <Chip tom="ok">Validade: {leitura.validadeDias} dia(s)</Chip>}
                  {custoLeitura && <Chip>Custo: {brl(custoLeitura.total * lotesEscala)}</Chip>}
                </div>
              </div>
              <Button type="button" variant="outline" onClick={() => setLeitura(null)}>
                <X /> Fechar leitura
              </Button>
            </div>

            <div className="glass flex flex-wrap items-center justify-between gap-4 rounded-3xl p-4">
              <div>
                <p className="font-medium">Escalar receita</p>
                <p className="text-xs text-muted-foreground">Multiplique por quantos lotes vai produzir agora.</p>
              </div>
              <div className="flex items-center gap-2">
                <Button type="button" variant="outline" size="sm" onClick={() => setLotesEscala((n) => Math.max(0.5, n - 1))}>
                  -1
                </Button>
                <EntradaNum className="w-24 text-center" valor={lotesEscala} aoMudar={(n) => setLotesEscala(Math.max(0.1, n || 1))} />
                <Button type="button" variant="outline" size="sm" onClick={() => setLotesEscala((n) => n + 1)}>
                  +1
                </Button>
              </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
              <Painel titulo={`Ingredientes (${lotesEscala}x)`}>
                {leitura.itens.length === 0 ? (
                  <p className="text-sm text-muted-foreground">Nenhum ingrediente cadastrado.</p>
                ) : (
                  <ul className="space-y-2">
                    {leitura.itens.map((it, idx) => {
                      const ins = e.insumos.find((x) => x.id === it.insumoId);
                      const nec = it.qtd * lotesEscala;
                      const falta = ins ? nec > ins.estoque : false;
                      return (
                        <li key={idx} className="flex items-center justify-between gap-3 border-b pb-2 text-base">
                          <span>{ins?.nome ?? "Insumo removido"}</span>
                          <span className="flex items-center gap-2 tabular-nums font-medium">
                            {qtd(nec)} {ins?.unidade ?? ""}
                            {falta && <Chip tom="bordo">Falta estoque</Chip>}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </Painel>

              <Painel titulo="Modo de preparo">
                <p className="whitespace-pre-wrap text-base leading-relaxed">
                  {leitura.preparo.trim() || "Nenhum modo de preparo informado."}
                </p>
              </Painel>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
