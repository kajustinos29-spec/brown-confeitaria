// Módulo de Produtos: preço sugerido, margem real, ponto de equilíbrio, variações, histórico e mídias
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { CakeSlice, History, Image as ImageIcon, Link2, Plus, Star, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import {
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
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { custoProduto, despesasFixasMes, margemReal, pontoEquilibrio, precoSugerido } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { brl, contem, dataBR, hojeISO, novoId, pct, qtd } from "@/lib/brown/formato";
import { LIMITE_VIDEO_MB, enviarMidia, removerMidias, useUrlMidia } from "@/lib/brown/midia";
import { novo } from "@/lib/brown/padroes";
import type { Midia, Produto } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/produtos")({
  head: () => ({ meta: [{ title: "Produtos | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaProdutos,
});

function Miniatura({ midia, className = "size-11" }: { midia: Midia | undefined; className?: string }) {
  const urlAssinada = useUrlMidia(midia && midia.tipo !== "link" ? midia.caminho : "");
  const src = midia?.tipo === "link" ? midia.caminho : urlAssinada;
  if (!midia || !src) {
    return (
      <span className={`flex shrink-0 items-center justify-center rounded-xl bg-secondary text-muted-foreground ${className}`}>
        <ImageIcon className="size-4" aria-hidden />
      </span>
    );
  }
  if (midia.tipo === "video") {
    return <video src={src} className={`shrink-0 rounded-xl object-cover ${className}`} muted playsInline />;
  }
  return <img src={src} alt="" className={`shrink-0 rounded-xl object-cover ${className}`} />;
}

interface FormProduto {
  reg: Produto;
  novo: boolean;
  precoAnterior: number;
  linkMidia: string;
}

function TelaProdutos() {
  const { e, cfg, uid, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const [busca, setBusca] = useState("");
  const [status, setStatus] = useState("todos");
  const [hist, setHist] = useState<Produto | null>(null);
  const [enviando, setEnviando] = useState(false);
  const ed = useEdicao<FormProduto>();

  const fixas = useMemo(() => despesasFixasMes(e), [e]);

  const lista = useMemo(
    () =>
      e.produtos
        .filter((p) => (status === "ativos" ? p.ativo : status === "inativos" ? !p.ativo : true))
        .filter((p) => !busca.trim() || contem(`${p.nome} ${p.descricao}`, busca))
        .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR")),
    [e.produtos, status, busca],
  );

  const ativos = useMemo(() => e.produtos.filter((p) => p.ativo), [e.produtos]);
  const margemMedia = useMemo(() => {
    if (!ativos.length) return 0;
    return ativos.reduce((s, p) => s + margemReal(p.preco, custoProduto(e, p)), 0) / ativos.length;
  }, [ativos, e]);
  const estoqueTotal = useMemo(() => e.produtos.reduce((s, p) => s + p.estoquePronto, 0), [e.produtos]);

  function abrirNovo() {
    const reg = novo("produtos");
    reg.margem = cfg.margemPadrao;
    ed.abrir({ reg, novo: true, precoAnterior: 0, linkMidia: "" });
  }

  function abrirEditar(p: Produto) {
    ed.abrir({
      reg: {
        ...p,
        extras: p.extras.map((x) => ({ ...x })),
        variacoes: p.variacoes.map((v) => ({ ...v })),
        midias: p.midias.map((m) => ({ ...m })),
        historicoPreco: [...p.historicoPreco],
      },
      novo: false,
      precoAnterior: p.preco,
      linkMidia: "",
    });
  }

  async function subirArquivo(files: FileList | null) {
    if (!files?.length || !ed.reg) return;
    setEnviando(true);
    try {
      const novas: Midia[] = [];
      for (const arq of Array.from(files)) {
        const res = await enviarMidia(uid, arq);
        novas.push({ id: novoId(), tipo: res.tipo, caminho: res.caminho });
      }
      const todas = [...ed.reg.reg.midias, ...novas];
      ed.mudar({
        reg: {
          ...ed.reg.reg,
          midias: todas,
          principal: ed.reg.reg.principal || todas[0]?.id || "",
        },
      });
      toast.success("Mídia enviada");
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Erro ao enviar mídia.");
    } finally {
      setEnviando(false);
    }
  }

  function adicionarLink() {
    if (!ed.reg) return;
    const url = ed.reg.linkMidia.trim();
    if (!/^https?:\/\//i.test(url)) {
      toast.error("Digite um link começando com http:// ou https://");
      return;
    }
    const m: Midia = { id: novoId(), tipo: "link", caminho: url };
    const midias = [...ed.reg.reg.midias, m];
    ed.mudar({
      linkMidia: "",
      reg: { ...ed.reg.reg, midias, principal: ed.reg.reg.principal || m.id },
    });
  }

  async function salvarProduto() {
    const f = ed.reg;
    if (!f) return;
    const p = f.reg;
    const ok = ed.validar({
      nome: !p.nome.trim() && "Informe o nome do produto.",
      preco: p.preco < 0 && "Preço inválido.",
    });
    if (!ok) return;

    const historicoPreco = [...p.historicoPreco];
    if (!f.novo && Math.abs(p.preco - f.precoAnterior) > 0.001) {
      historicoPreco.push({ data: hojeISO(), antigo: f.precoAnterior, novo: p.preco });
    }
    const pronto: Produto = {
      ...p,
      nome: p.nome.trim(),
      descricao: p.descricao.trim(),
      extras: p.extras.filter((x) => x.insumoId && x.qtd > 0),
      variacoes: p.variacoes.filter((v) => v.nome.trim()),
      historicoPreco,
    };
    if (await salvar("produtos", pronto, f.novo ? "Produto cadastrado" : "Produto atualizado")) ed.fechar();
  }

  async function remover(p: Produto) {
    const ok = await confirmar({
      titulo: `Excluir "${p.nome}"?`,
      texto: "O produto será removido do catálogo.",
    });
    if (!ok) return;
    const caminhos = p.midias.filter((m) => m.tipo !== "link").map((m) => m.caminho);
    if (await excluir("produtos", p.id)) void removerMidias(caminhos);
  }

  const custoEd = ed.reg ? custoProduto(e, ed.reg.reg) : 0;
  const sugEd = ed.reg ? precoSugerido(custoEd, ed.reg.reg.margem) : 0;
  const margemEd = ed.reg ? margemReal(ed.reg.reg.preco, custoEd) : 0;
  const eqEd = ed.reg ? pontoEquilibrio(fixas, ed.reg.reg.preco, custoEd) : null;

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
        <Indicador icone={CakeSlice} valor={`${ativos.length}/${e.produtos.length}`} legenda="Produtos ativos" />
        <Indicador icone={CakeSlice} valor={pct(margemMedia)} legenda="Margem real média" />
        <Indicador icone={CakeSlice} valor={qtd(estoqueTotal)} legenda="Unidades em estoque pronto" />
      </div>

      <Painel
        titulo="Catálogo de produtos"
        acao={
          <Button type="button" onClick={abrirNovo}>
            <Plus /> Novo produto
          </Button>
        }
      >
        <Barra>
          <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar produto" />
          <Filtro
            rotulo="Status"
            valor={status}
            aoMudar={setStatus}
            opcoes={[
              { valor: "todos", nome: "Todos" },
              { valor: "ativos", nome: "Ativos" },
              { valor: "inativos", nome: "Inativos" },
            ]}
          />
        </Barra>

        {e.produtos.length === 0 ? (
          <Vazio
            icone={CakeSlice}
            titulo="Nenhum produto ainda"
            texto="Junte uma receita com embalagens e defina seu preço de venda."
            acao={
              <Button type="button" onClick={abrirNovo}>
                <Plus /> Cadastrar primeiro produto
              </Button>
            }
          />
        ) : lista.length === 0 ? (
          <Vazio icone={CakeSlice} titulo="Nenhum produto encontrado" texto="Tente alterar a busca ou o filtro." />
        ) : (
          <Tabela>
            <thead>
              <tr>
                <th>Produto</th>
                <th>Custo</th>
                <th>Preço / Sugerido</th>
                <th>Margem / Equilíbrio</th>
                <th>Pronto</th>
                <th>Status</th>
                <th className="text-right">Ações</th>
              </tr>
            </thead>
            <tbody>
              {lista.map((p) => {
                const custo = custoProduto(e, p);
                const sug = precoSugerido(custo, p.margem);
                const mReal = margemReal(p.preco, custo);
                const eq = pontoEquilibrio(fixas, p.preco, custo);
                const capa = p.midias.find((m) => m.id === p.principal) ?? p.midias[0];
                return (
                  <tr key={p.id}>
                    <td>
                      <div className="flex items-center gap-3">
                        <Miniatura midia={capa} />
                        <div className="min-w-0">
                          <p className="font-medium">{p.nome}</p>
                          <div className="flex flex-wrap gap-1 text-xs text-muted-foreground">
                            {p.variacoes.length > 0 && <span>{p.variacoes.length} variação(ões)</span>}
                          </div>
                        </div>
                      </div>
                    </td>
                    <td className="tabular-nums">{brl(custo)}</td>
                    <td className="tabular-nums">
                      <p className="font-semibold">{brl(p.preco)}</p>
                      <p className="text-xs text-muted-foreground">Sugerido: {brl(sug)}</p>
                    </td>
                    <td className="tabular-nums">
                      <Chip tom={mReal >= p.margem ? "ok" : mReal > 0 ? "caramelo" : "bordo"}>{pct(mReal)}</Chip>
                      <p className="mt-1 text-xs text-muted-foreground">
                        {eq !== null ? `Equilíbrio: ${eq} un/mês` : "Preço não cobre custo"}
                      </p>
                    </td>
                    <td className="tabular-nums">{qtd(p.estoquePronto)}</td>
                    <td>
                      <Chip tom={p.ativo ? "teal" : "neutro"}>{p.ativo ? "Ativo" : "Inativo"}</Chip>
                    </td>
                    <td>
                      <Acoes nome={p.nome} aoEditar={() => abrirEditar(p)} aoExcluir={() => void remover(p)}>
                        <Button type="button" variant="ghost" size="icon" aria-label={`Histórico de preços de ${p.nome}`} title="Histórico de preços" onClick={() => setHist(p)}>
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

      {/* Modal Criar/Editar Produto */}
      <Modal
        aberto={!!ed.reg}
        aoFechar={ed.fechar}
        titulo={ed.reg?.novo ? "Novo produto" : `Editar ${ed.reg?.reg.nome ?? "produto"}`}
        aoSalvar={salvarProduto}
        largo
      >
        {ed.reg && (
          <div className="space-y-4">
            <div className="grid gap-3 sm:grid-cols-2">
              <Campo rotulo="Nome do produto" erro={ed.erros["nome"]}>
                <Entrada value={ed.reg.reg.nome} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, nome: ev.target.value } })} placeholder="Ex.: Brownie tradicional" />
              </Campo>
              <Campo rotulo="Estoque pronto (unidades)">
                <EntradaNum valor={ed.reg.reg.estoquePronto} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, estoquePronto: n } })} />
              </Campo>
              <Campo rotulo="Descrição" className="sm:col-span-2">
                <AreaTexto rows={2} value={ed.reg.reg.descricao} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, descricao: ev.target.value } })} />
              </Campo>
              <Campo rotulo="Receita base">
                <Selecao value={ed.reg.reg.receitaId} onChange={(ev) => ed.mudar({ reg: { ...ed.reg!.reg, receitaId: ev.target.value } })}>
                  <option value="">Sem receita</option>
                  {e.receitas.map((r) => (
                    <option key={r.id} value={r.id}>
                      {r.nome}
                    </option>
                  ))}
                </Selecao>
              </Campo>
              <Campo rotulo="Unidades da receita por produto">
                <EntradaNum valor={ed.reg.reg.qtdReceita} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, qtdReceita: n } })} />
              </Campo>
              <div className="sm:col-span-2">
                <Marcador rotulo="Produto ativo no catálogo" marcado={ed.reg.reg.ativo} aoMudar={(v) => ed.mudar({ reg: { ...ed.reg!.reg, ativo: v } })} />
              </div>
            </div>

            {/* Extras / Embalagens */}
            <div className="space-y-2 rounded-2xl border p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Embalagens e insumos extras</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  disabled={e.insumos.length === 0}
                  onClick={() =>
                    ed.mudar({
                      reg: {
                        ...ed.reg!.reg,
                        extras: [...ed.reg!.reg.extras, { insumoId: e.insumos[0]?.id ?? "", qtd: 1 }],
                      },
                    })
                  }
                >
                  <Plus /> Adicionar extra
                </Button>
              </div>
              {ed.reg.reg.extras.map((ex, idx) => {
                const ins = e.insumos.find((x) => x.id === ex.insumoId);
                return (
                  <div key={idx} className="grid grid-cols-[1fr_7rem_auto_auto] items-center gap-2">
                    <Selecao
                      value={ex.insumoId}
                      onChange={(ev) => {
                        const extras = ed.reg!.reg.extras.map((x, j) => (j === idx ? { ...x, insumoId: ev.target.value } : x));
                        ed.mudar({ reg: { ...ed.reg!.reg, extras } });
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
                      valor={ex.qtd}
                      aoMudar={(n) => {
                        const extras = ed.reg!.reg.extras.map((x, j) => (j === idx ? { ...x, qtd: n } : x));
                        ed.mudar({ reg: { ...ed.reg!.reg, extras } });
                      }}
                    />
                    <span className="w-20 text-right text-xs tabular-nums text-muted-foreground">
                      {brl((ins?.custoUnit ?? 0) * ex.qtd)}
                    </span>
                    <Button
                      type="button"
                      variant="ghost"
                      size="icon"
                      aria-label="Remover extra"
                      onClick={() =>
                        ed.mudar({ reg: { ...ed.reg!.reg, extras: ed.reg!.reg.extras.filter((_, j) => j !== idx) } })
                      }
                    >
                      <Trash2 />
                    </Button>
                  </div>
                );
              })}
              <Campo rotulo="Outros gastos por unidade (R$)">
                <EntradaNum valor={ed.reg.reg.outrosGastos} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, outrosGastos: n } })} />
              </Campo>
            </div>

            {/* Precificação */}
            <div className="space-y-3 rounded-2xl bg-secondary/60 p-3.5">
              <div className="grid gap-3 sm:grid-cols-3">
                <div>
                  <span className="text-xs text-muted-foreground">Custo automático</span>
                  <p className="text-lg font-semibold tabular-nums">{brl(custoEd)}</p>
                </div>
                <Campo rotulo="Margem desejada (%)">
                  <EntradaNum valor={ed.reg.reg.margem} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, margem: Math.min(95, n) } })} />
                </Campo>
                <div>
                  <span className="text-xs text-muted-foreground">Preço sugerido</span>
                  <div className="flex items-center gap-2">
                    <p className="text-lg font-semibold tabular-nums">{brl(sugEd)}</p>
                    <Button
                      type="button"
                      size="sm"
                      variant="outline"
                      onClick={() => ed.mudar({ reg: { ...ed.reg!.reg, preco: Math.round(sugEd * 100) / 100 } })}
                    >
                      Aplicar preço sugerido
                    </Button>
                  </div>
                </div>
              </div>
              <div className="grid gap-3 sm:grid-cols-3">
                <Campo rotulo="Preço de venda" erro={ed.erros["preco"]}>
                  <EntradaNum valor={ed.reg.reg.preco} aoMudar={(n) => ed.mudar({ reg: { ...ed.reg!.reg, preco: n } })} />
                </Campo>
                <div>
                  <span className="text-xs text-muted-foreground">Margem real</span>
                  <p className="text-base font-semibold tabular-nums">{pct(margemEd)}</p>
                </div>
                <div>
                  <span className="text-xs text-muted-foreground">Ponto de equilíbrio</span>
                  <p className="text-base font-semibold tabular-nums">
                    {eqEd !== null ? `${eqEd} un/mês` : "—"}
                  </p>
                </div>
              </div>
            </div>

            {/* Variações */}
            <div className="space-y-2 rounded-2xl border p-3.5">
              <div className="flex items-center justify-between">
                <h3 className="text-sm font-semibold">Variações (sabores, tamanhos, kits)</h3>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={() =>
                    ed.mudar({
                      reg: {
                        ...ed.reg!.reg,
                        variacoes: [...ed.reg!.reg.variacoes, { id: novoId(), nome: "", preco: ed.reg!.reg.preco }],
                      },
                    })
                  }
                >
                  <Plus /> Adicionar variação
                </Button>
              </div>
              {ed.reg.reg.variacoes.map((v, idx) => (
                <div key={v.id} className="grid grid-cols-[1fr_8rem_auto] items-center gap-2">
                  <Entrada
                    placeholder="Ex.: Caixa com 6"
                    value={v.nome}
                    onChange={(ev) => {
                      const variacoes = ed.reg!.reg.variacoes.map((x, j) => (j === idx ? { ...x, nome: ev.target.value } : x));
                      ed.mudar({ reg: { ...ed.reg!.reg, variacoes } });
                    }}
                  />
                  <EntradaNum
                    valor={v.preco}
                    aoMudar={(n) => {
                      const variacoes = ed.reg!.reg.variacoes.map((x, j) => (j === idx ? { ...x, preco: n } : x));
                      ed.mudar({ reg: { ...ed.reg!.reg, variacoes } });
                    }}
                  />
                  <Button
                    type="button"
                    variant="ghost"
                    size="icon"
                    aria-label="Remover variação"
                    onClick={() =>
                      ed.mudar({ reg: { ...ed.reg!.reg, variacoes: ed.reg!.reg.variacoes.filter((_, j) => j !== idx) } })
                    }
                  >
                    <Trash2 />
                  </Button>
                </div>
              ))}
            </div>

            {/* Fotos e vídeos */}
            <div className="space-y-3 rounded-2xl border p-3.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold">Fotos e vídeos</h3>
                  <p className="text-xs text-muted-foreground">Vídeos até {LIMITE_VIDEO_MB} MB; fotos são comprimidas automaticamente.</p>
                </div>
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-3 py-1.5 text-xs font-medium hover:bg-accent">
                  <Upload className="size-3.5" /> {enviando ? "Enviando..." : "Enviar foto ou vídeo"}
                  <input type="file" accept="image/*,video/*" multiple disabled={enviando} className="hidden" onChange={(ev) => void subirArquivo(ev.target.files)} />
                </label>
              </div>
              <div className="flex gap-2">
                <Entrada
                  placeholder="Ou cole o link de uma foto/vídeo..."
                  value={ed.reg.linkMidia}
                  onChange={(ev) => ed.mudar({ linkMidia: ev.target.value })}
                />
                <Button type="button" variant="outline" onClick={adicionarLink}>
                  <Link2 /> Adicionar link
                </Button>
              </div>
              {ed.reg.reg.midias.length > 0 && (
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {ed.reg.reg.midias.map((m) => {
                    const principal = ed.reg!.reg.principal === m.id;
                    return (
                      <div key={m.id} className="rounded-2xl border p-2">
                        <Miniatura midia={m} className="h-24 w-full" />
                        <div className="mt-2 flex items-center justify-between gap-1">
                          <Button
                            type="button"
                            size="sm"
                            variant={principal ? "default" : "ghost"}
                            onClick={() => ed.mudar({ reg: { ...ed.reg!.reg, principal: m.id } })}
                          >
                            <Star /> {principal ? "Principal" : "Usar capa"}
                          </Button>
                          <Button
                            type="button"
                            size="icon"
                            variant="ghost"
                            aria-label="Remover mídia"
                            onClick={() => {
                              const midias = ed.reg!.reg.midias.filter((x) => x.id !== m.id);
                              ed.mudar({
                                reg: {
                                  ...ed.reg!.reg,
                                  midias,
                                  principal: principal ? midias[0]?.id ?? "" : ed.reg!.reg.principal,
                                },
                              });
                            }}
                          >
                            <Trash2 />
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </Modal>

      {/* Histórico de Preços */}
      <Modal aberto={!!hist} aoFechar={() => setHist(null)} titulo={`Histórico de preços: ${hist?.nome ?? ""}`}>
        {hist && (
          hist.historicoPreco.length === 0 ? (
            <p className="text-sm text-muted-foreground">Nenhuma alteração de preço registrada ainda.</p>
          ) : (
            <ul className="space-y-2 text-sm">
              {[...hist.historicoPreco].reverse().map((h, i) => (
                <li key={i} className="flex items-center justify-between border-t pt-2">
                  <span>{dataBR(h.data)}</span>
                  <span className="tabular-nums">
                    <span className="text-muted-foreground line-through">{brl(h.antigo)}</span> → <strong>{brl(h.novo)}</strong>
                  </span>
                </li>
              ))}
            </ul>
          )
        )}
      </Modal>
    </div>
  );
}
