// Módulo de Marketing: calendário de conteúdo, campanhas com retorno, banco de ideias, checklist da marca e cardápio/WhatsApp
import { useMemo, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Calendar, CheckSquare, Copy, Lightbulb, Megaphone, MessageSquareText, Plus, Printer, Tag } from "lucide-react";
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
  Modal,
  Painel,
  Progresso,
  Selecao,
  Tabela,
  Vazio,
  useConfirmar,
  useEdicao,
  type Tom,
} from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { copiar } from "@/lib/brown/arquivos";
import { opsExcluirCampanha, opsSalvarCampanha, resultadoCampanha } from "@/lib/brown/automacoes";
import { useDados } from "@/lib/brown/dados";
import { brl, contem, dataBR, hojeISO, novoId, pct } from "@/lib/brown/formato";
import { novo } from "@/lib/brown/padroes";
import type { Campanha, Conteudo, Ideia } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/marketing")({
  head: () => ({ meta: [{ title: "Marketing | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaMarketing,
});

const STATUS_CONTEUDO: { chave: Conteudo["status"]; nome: string; tom: Tom }[] = [
  { chave: "ideia", nome: "Ideia", tom: "neutro" },
  { chave: "criando", nome: "Criando", tom: "caramelo" },
  { chave: "agendado", nome: "Agendado", tom: "teal" },
  { chave: "postado", nome: "Postado", tom: "ok" },
];

function TelaMarketing() {
  const { e, cfg, gravar, salvar, excluir } = useDados();
  const confirmar = useConfirmar();
  const hoje = hojeISO();

  const [aba, setAba] = useState<"conteudo" | "campanhas" | "ideias" | "catalogo">("conteudo");
  const [busca, setBusca] = useState("");
  const [filtroStatus, setFiltroStatus] = useState("todos");
  const [novoItemMarca, setNovoItemMarca] = useState("");

  const edCont = useEdicao<{ reg: Conteudo; novo: boolean }>();
  const edCamp = useEdicao<{ reg: Campanha; novo: boolean }>();
  const edIdeia = useEdicao<{ reg: Ideia; novo: boolean }>();

  const marca = useMemo(() => e.marca[0] ?? novo("marca"), [e.marca]);
  const marcaFeitos = marca.itens.filter((i) => i.feito).length;
  const marcaPct = marca.itens.length ? (marcaFeitos / marca.itens.length) * 100 : 0;

  const totalVendasCampanhas = useMemo(
    () => e.campanhas.reduce((s, c) => s + resultadoCampanha(e, c).vendas, 0),
    [e],
  );

  const listaConteudos = useMemo(() => {
    return e.conteudos
      .filter((c) => (filtroStatus === "todos" ? true : c.status === filtroStatus))
      .filter((c) => !busca.trim() || contem(`${c.canal} ${c.formato} ${c.legenda}`, busca))
      .sort((a, b) => (a.data || "9999").localeCompare(b.data || "9999"));
  }, [e.conteudos, filtroStatus, busca]);

  const produtosAtivos = useMemo(() => e.produtos.filter((p) => p.ativo), [e.produtos]);

  const mensagemWhatsApp = useMemo(() => {
    const linhas = [`*Cardápio — ${cfg.nome}*`, ""];
    if (!produtosAtivos.length) {
      linhas.push("Nenhum produto ativo no momento.");
    } else {
      for (const p of produtosAtivos) {
        linhas.push(`• *${p.nome}* — ${brl(p.preco)}`);
        if (p.descricao) linhas.push(`  _${p.descricao}_`);
        for (const v of p.variacoes) {
          linhas.push(`   - ${v.nome}: ${brl(v.preco)}`);
        }
      }
    }
    return linhas.join("\n");
  }, [cfg.nome, produtosAtivos]);

  async function salvarConteudo() {
    const f = edCont.reg;
    if (!f) return;
    if (!edCont.validar({ legenda: !f.reg.legenda.trim() && "Escreva o tema ou legenda do conteúdo." })) return;
    if (await salvar("conteudos", { ...f.reg, legenda: f.reg.legenda.trim() }, f.novo ? "Conteúdo salvo" : "Conteúdo atualizado"))
      edCont.fechar();
  }

  async function salvarCampanha() {
    const f = edCamp.reg;
    if (!f) return;
    if (!edCamp.validar({ nome: !f.reg.nome.trim() && "Informe o nome da campanha." })) return;
    const limpa: Campanha = {
      ...f.reg,
      nome: f.reg.nome.trim(),
      cupom: f.reg.cupom.trim(),
      obs: f.reg.obs.trim(),
    };
    if (await gravar(opsSalvarCampanha(e, limpa, hoje), f.novo ? "Campanha criada" : "Campanha atualizada")) edCamp.fechar();
  }

  async function excluirCampanha(c: Campanha) {
    const ok = await confirmar({
      titulo: `Excluir campanha "${c.nome}"?`,
      texto: "A despesa associada no Financeiro também será removida.",
    });
    if (ok) await gravar(opsExcluirCampanha(e, c.id), "Campanha excluída");
  }

  async function salvarIdeia() {
    const f = edIdeia.reg;
    if (!f) return;
    if (!edIdeia.validar({ texto: !f.reg.texto.trim() && "Escreva a ideia, legenda ou hashtags." })) return;
    if (await salvar("ideias", { ...f.reg, texto: f.reg.texto.trim() }, "Salvo no banco de ideias")) edIdeia.fechar();
  }

  async function alternarItemMarca(id: string) {
    const atualizada = {
      ...marca,
      itens: marca.itens.map((it) => (it.id === id ? { ...it, feito: !it.feito } : it)),
    };
    await salvar("marca", atualizada, "Checklist da marca atualizado");
  }

  async function adicionarItemMarca() {
    const nome = novoItemMarca.trim();
    if (!nome) return;
    const atualizada = {
      ...marca,
      itens: [...marca.itens, { id: novoId(), nome, feito: false }],
    };
    if (await salvar("marca", atualizada, "Item adicionado ao checklist")) setNovoItemMarca("");
  }

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Indicador icone={Calendar} valor={String(e.conteudos.filter((c) => c.status !== "postado").length)} legenda="Conteúdos em fila" />
        <Indicador icone={Tag} valor={String(e.campanhas.length)} legenda="Campanhas e promoções" />
        <Indicador icone={Megaphone} valor={brl(totalVendasCampanhas)} legenda="Vendas por cupons" />
        <Indicador icone={CheckSquare} valor={`${marcaFeitos}/${marca.itens.length}`} legenda="Identidade da marca" />
      </div>

      <Abas
        rotulo="Abas de marketing"
        atual={aba}
        aoMudar={setAba}
        abas={[
          { chave: "conteudo", nome: "Calendário de conteúdo" },
          { chave: "campanhas", nome: "Campanhas e cupons" },
          { chave: "ideias", nome: "Ideias e marca" },
          { chave: "catalogo", nome: "Cardápio e WhatsApp" },
        ]}
      />

      {aba === "conteudo" && (
        <Painel
          titulo="Calendário de conteúdo"
          acao={
            <Button type="button" onClick={() => edCont.abrir({ reg: { ...novo("conteudos"), data: hoje }, novo: true })}>
              <Plus /> Novo conteúdo
            </Button>
          }
        >
          <Barra>
            <Busca valor={busca} aoMudar={setBusca} rotulo="Buscar legenda, canal ou formato" />
            <Filtro
              rotulo="Status"
              valor={filtroStatus}
              aoMudar={setFiltroStatus}
              opcoes={[{ valor: "todos", nome: "Todos status" }, ...STATUS_CONTEUDO.map((s) => ({ valor: s.chave, nome: s.nome }))]}
            />
          </Barra>

          {listaConteudos.length === 0 ? (
            <Vazio
              icone={Calendar}
              titulo="Nenhum conteúdo planejado"
              texto="Organize seus posts, reels e stories por data e acompanhe do rascunho à publicação."
            />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Data</th>
                  <th>Canal / Formato</th>
                  <th>Tema / Legenda</th>
                  <th>Status</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {listaConteudos.map((c) => {
                  const st = STATUS_CONTEUDO.find((s) => s.chave === c.status)!;
                  return (
                    <tr key={c.id}>
                      <td className="whitespace-nowrap text-xs">{c.data ? dataBR(c.data) : "Sem data"}</td>
                      <td>
                        <p className="font-medium">{c.canal}</p>
                        <p className="text-xs text-muted-foreground">{c.formato}</p>
                      </td>
                      <td className="max-w-md text-sm">{c.legenda}</td>
                      <td>
                        <Selecao
                          aria-label="Status do conteúdo"
                          value={c.status}
                          onChange={(ev) => void salvar("conteudos", { ...c, status: ev.target.value as Conteudo["status"] }, "Status atualizado")}
                          className="h-8 w-auto text-xs"
                        >
                          {STATUS_CONTEUDO.map((s) => (
                            <option key={s.chave} value={s.chave}>
                              {s.nome}
                            </option>
                          ))}
                        </Selecao>
                        <div className="mt-1">
                          <Chip tom={st.tom}>{st.nome}</Chip>
                        </div>
                      </td>
                      <td>
                        <Acoes
                          nome={c.formato}
                          aoEditar={() => edCont.abrir({ reg: { ...c }, novo: false })}
                          aoExcluir={async () => {
                            if (await confirmar({ titulo: "Excluir este conteúdo?" })) await excluir("conteudos", c.id);
                          }}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        </Painel>
      )}

      {aba === "campanhas" && (
        <Painel
          titulo="Campanhas e promoções"
          acao={
            <Button type="button" onClick={() => edCamp.abrir({ reg: { ...novo("campanhas"), inicio: hoje }, novo: true })}>
              <Plus /> Nova campanha
            </Button>
          }
        >
          {e.campanhas.length === 0 ? (
            <Vazio
              icone={Tag}
              titulo="Nenhuma campanha criada"
              texto="Crie promoções com cupom e acompanhe o retorno direto dos pedidos que usarem o código."
            />
          ) : (
            <Tabela>
              <thead>
                <tr>
                  <th>Campanha</th>
                  <th>Período</th>
                  <th>Cupom / Desconto</th>
                  <th>Investimento</th>
                  <th>Retorno</th>
                  <th className="text-right">Ações</th>
                </tr>
              </thead>
              <tbody>
                {e.campanhas.map((c) => {
                  const res = resultadoCampanha(e, c);
                  return (
                    <tr key={c.id}>
                      <td>
                        <p className="font-medium">{c.nome}</p>
                        {c.obs && <p className="text-xs text-muted-foreground">{c.obs}</p>}
                      </td>
                      <td className="text-xs">
                        {c.inicio ? dataBR(c.inicio) : "—"} até {c.fim ? dataBR(c.fim) : "—"}
                      </td>
                      <td>
                        {c.cupom ? <Chip tom="teal">{c.cupom}</Chip> : "—"}
                        {c.descontoPct > 0 && <span className="ml-1.5 text-xs">{c.descontoPct}%</span>}
                      </td>
                      <td className="tabular-nums">{brl(c.custo)}</td>
                      <td className="tabular-nums">
                        <p className="font-medium">{brl(res.vendas)}</p>
                        <p className="text-xs text-muted-foreground">
                          {res.pedidos} pedido(s) {res.retorno !== null ? `• ROI ${pct(res.retorno)}` : ""}
                        </p>
                      </td>
                      <td>
                        <Acoes
                          nome={c.nome}
                          aoEditar={() => edCamp.abrir({ reg: { ...c, produtos: [...c.produtos] }, novo: false })}
                          aoExcluir={() => void excluirCampanha(c)}
                        />
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </Tabela>
          )}
        </Painel>
      )}

      {aba === "ideias" && (
        <div className="grid gap-5 lg:grid-cols-[1.4fr_1fr]">
          <Painel
            titulo="Banco de ideias, legendas e hashtags"
            acao={
              <Button type="button" onClick={() => edIdeia.abrir({ reg: novo("ideias"), novo: true })}>
                <Plus /> Nova anotação
              </Button>
            }
          >
            {e.ideias.length === 0 ? (
              <Vazio icone={Lightbulb} titulo="Banco de ideias vazio" texto="Guarde ganchos de reels, legendas prontas e grupos de hashtags." />
            ) : (
              <ul className="space-y-2.5">
                {e.ideias.map((id) => (
                  <li key={id.id} className="rounded-2xl border p-3 text-sm">
                    <div className="mb-1.5 flex items-center justify-between gap-2">
                      <Chip tom="teal">{id.tipo}</Chip>
                      <div className="flex items-center gap-1">
                        <Button
                          type="button"
                          size="sm"
                          variant="ghost"
                          onClick={() => void copiar(id.texto).then((ok) => ok && toast.success("Copiado"))}
                        >
                          <Copy /> Copiar
                        </Button>
                        <Acoes
                          nome={id.tipo}
                          aoEditar={() => edIdeia.abrir({ reg: { ...id }, novo: false })}
                          aoExcluir={async () => {
                            if (await confirmar({ titulo: "Excluir esta anotação?" })) await excluir("ideias", id.id);
                          }}
                        />
                      </div>
                    </div>
                    <p className="whitespace-pre-wrap text-muted-foreground">{id.texto}</p>
                  </li>
                ))}
              </ul>
            )}
          </Painel>

          <Painel titulo="Checklist de identidade da marca">
            <div className="mb-4 space-y-1.5">
              <div className="flex justify-between text-xs text-muted-foreground">
                <span>
                  {marcaFeitos} de {marca.itens.length} itens
                </span>
                <span>{Math.round(marcaPct)}%</span>
              </div>
              <Progresso valor={marcaPct} rotulo="Progresso da identidade da marca" />
            </div>
            <ul className="space-y-2">
              {marca.itens.map((it) => (
                <li key={it.id} className="flex items-center justify-between gap-2 border-t pt-2 text-sm">
                  <label className="flex flex-1 cursor-pointer items-center gap-2.5">
                    <input
                      type="checkbox"
                      checked={it.feito}
                      onChange={() => void alternarItemMarca(it.id)}
                      className="size-4 accent-[var(--primary)]"
                    />
                    <span className={it.feito ? "line-through opacity-60" : ""}>{it.nome}</span>
                  </label>
                </li>
              ))}
            </ul>
            <div className="mt-4 flex gap-2">
              <Entrada placeholder="Novo item da marca..." value={novoItemMarca} onChange={(ev) => setNovoItemMarca(ev.target.value)} />
              <Button type="button" variant="outline" onClick={() => void adicionarItemMarca()}>
                <Plus /> Adicionar
              </Button>
            </div>
          </Painel>
        </div>
      )}

      {aba === "catalogo" && (
        <div className="grid gap-5 lg:grid-cols-2">
          <Painel
            titulo={`Cardápio — ${cfg.nome}`}
            acao={
              <Button type="button" variant="outline" onClick={() => window.print()} className="print:hidden">
                <Printer /> Imprimir / PDF
              </Button>
            }
          >
            {produtosAtivos.length === 0 ? (
              <p className="text-sm text-muted-foreground">Cadastre e ative produtos para gerar o cardápio automaticamente.</p>
            ) : (
              <div className="space-y-4">
                {produtosAtivos.map((p) => (
                  <div key={p.id} className="border-b pb-3 last:border-b-0">
                    <div className="flex items-baseline justify-between gap-2">
                      <h3 className="font-semibold">{p.nome}</h3>
                      <span className="tabular-nums font-semibold text-primary">{brl(p.preco)}</span>
                    </div>
                    {p.descricao && <p className="mt-0.5 text-sm text-muted-foreground">{p.descricao}</p>}
                    {p.variacoes.length > 0 && (
                      <ul className="mt-1.5 space-y-0.5 text-xs text-muted-foreground">
                        {p.variacoes.map((v) => (
                          <li key={v.id} className="flex justify-between">
                            <span>{v.nome}</span>
                            <span className="tabular-nums">{brl(v.preco)}</span>
                          </li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </div>
            )}
          </Painel>

          <Painel
            titulo="Mensagem pronta para WhatsApp"
            acao={
              <Button type="button" onClick={() => void copiar(mensagemWhatsApp).then((ok) => ok && toast.success("Mensagem copiada"))}>
                <MessageSquareText /> Copiar mensagem
              </Button>
            }
          >
            <pre className="whitespace-pre-wrap rounded-2xl border bg-background/70 p-4 font-sans text-sm leading-relaxed">
              {mensagemWhatsApp}
            </pre>
          </Painel>
        </div>
      )}

      {/* Modais */}
      <Modal aberto={!!edCont.reg} aoFechar={edCont.fechar} titulo={edCont.reg?.novo ? "Novo conteúdo" : "Editar conteúdo"} aoSalvar={salvarConteudo}>
        {edCont.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Data">
              <Entrada type="date" value={edCont.reg.reg.data} onChange={(ev) => edCont.mudar({ reg: { ...edCont.reg!.reg, data: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Canal">
              <Entrada value={edCont.reg.reg.canal} onChange={(ev) => edCont.mudar({ reg: { ...edCont.reg!.reg, canal: ev.target.value } })} placeholder="Instagram, TikTok, WhatsApp" />
            </Campo>
            <Campo rotulo="Formato">
              <Entrada value={edCont.reg.reg.formato} onChange={(ev) => edCont.mudar({ reg: { ...edCont.reg!.reg, formato: ev.target.value } })} placeholder="Reels, Post, Stories" />
            </Campo>
            <Campo rotulo="Status">
              <Selecao value={edCont.reg.reg.status} onChange={(ev) => edCont.mudar({ reg: { ...edCont.reg!.reg, status: ev.target.value as Conteudo["status"] } })}>
                {STATUS_CONTEUDO.map((s) => (
                  <option key={s.chave} value={s.chave}>
                    {s.nome}
                  </option>
                ))}
              </Selecao>
            </Campo>
            <Campo rotulo="Tema / Legenda" erro={edCont.erros["legenda"]} className="sm:col-span-2">
              <AreaTexto rows={3} value={edCont.reg.reg.legenda} onChange={(ev) => edCont.mudar({ reg: { ...edCont.reg!.reg, legenda: ev.target.value } })} />
            </Campo>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edCamp.reg} aoFechar={edCamp.fechar} titulo={edCamp.reg?.novo ? "Nova campanha" : "Editar campanha"} aoSalvar={salvarCampanha}>
        {edCamp.reg && (
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Nome" erro={edCamp.erros["nome"]} className="sm:col-span-2">
              <Entrada value={edCamp.reg.reg.nome} onChange={(ev) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, nome: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Início">
              <Entrada type="date" value={edCamp.reg.reg.inicio} onChange={(ev) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, inicio: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Fim">
              <Entrada type="date" value={edCamp.reg.reg.fim} onChange={(ev) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, fim: ev.target.value } })} />
            </Campo>
            <Campo rotulo="Código do cupom">
              <Entrada value={edCamp.reg.reg.cupom} onChange={(ev) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, cupom: ev.target.value } })} placeholder="Ex.: BROWN10" />
            </Campo>
            <Campo rotulo="Desconto (%)">
              <EntradaNum valor={edCamp.reg.reg.descontoPct} aoMudar={(n) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, descontoPct: n } })} />
            </Campo>
            <Campo rotulo="Custo da campanha (gera despesa)">
              <EntradaNum valor={edCamp.reg.reg.custo} aoMudar={(n) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, custo: n } })} />
            </Campo>
            <Campo rotulo="Observações" className="sm:col-span-2">
              <AreaTexto rows={2} value={edCamp.reg.reg.obs} onChange={(ev) => edCamp.mudar({ reg: { ...edCamp.reg!.reg, obs: ev.target.value } })} />
            </Campo>
          </div>
        )}
      </Modal>

      <Modal aberto={!!edIdeia.reg} aoFechar={edIdeia.fechar} titulo={edIdeia.reg?.novo ? "Nova anotação" : "Editar anotação"} aoSalvar={salvarIdeia}>
        {edIdeia.reg && (
          <div className="space-y-3">
            <Campo rotulo="Tipo">
              <Selecao value={edIdeia.reg.reg.tipo} onChange={(ev) => edIdeia.mudar({ reg: { ...edIdeia.reg!.reg, tipo: ev.target.value as Ideia["tipo"] } })}>
                <option value="ideia">Ideia</option>
                <option value="legenda">Legenda</option>
                <option value="hashtags">Hashtags</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Texto" erro={edIdeia.erros["texto"]}>
              <AreaTexto rows={4} value={edIdeia.reg.reg.texto} onChange={(ev) => edIdeia.mudar({ reg: { ...edIdeia.reg!.reg, texto: ev.target.value } })} />
            </Campo>
          </div>
        )}
      </Modal>
    </div>
  );
}
