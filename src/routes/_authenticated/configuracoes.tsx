// Módulo de Configurações: dados da doceria, tema, padrões, backup JSON e limpeza de dados
import { useEffect, useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { Download, Settings, Trash2, Upload } from "lucide-react";
import { toast } from "sonner";
import { Campo, Entrada, EntradaNum, Marcador, Painel, Selecao, useConfirmar } from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { baixar } from "@/lib/brown/arquivos";
import { estadoVazio } from "@/lib/brown/calculos";
import { useDados } from "@/lib/brown/dados";
import { hojeISO, novoId } from "@/lib/brown/formato";
import { imagemParaDataUrl, removerTodasMidias } from "@/lib/brown/midia";
import { completar } from "@/lib/brown/padroes";
import { COLECOES, type Config, type Estado, type Tema } from "@/lib/brown/tipos";

export const Route = createFileRoute("/_authenticated/configuracoes")({
  head: () => ({ meta: [{ title: "Configurações | Brown" }, { name: "robots", content: "noindex" }] }),
  component: TelaConfiguracoes,
});

function TelaConfiguracoes() {
  const { e, cfg, uid, salvar, substituirTudo } = useDados();
  const confirmar = useConfirmar();

  const [form, setForm] = useState<Config>(cfg);
  const [unidadesTxt, setUnidadesTxt] = useState(cfg.unidades.join(", "));
  const [catsTxt, setCatsTxt] = useState(cfg.categoriasInsumo.join(", "));
  const [baixarAntes, setBaixarAntes] = useState(true);
  const [salvando, setSalvando] = useState(false);

  useEffect(() => {
    setForm(cfg);
    setUnidadesTxt(cfg.unidades.join(", "));
    setCatsTxt(cfg.categoriasInsumo.join(", "));
  }, [cfg]);

  async function enviarLogo(arq: File | undefined) {
    if (!arq) return;
    try {
      const dataUrl = await imagemParaDataUrl(arq, 256);
      setForm((f) => ({ ...f, logo: dataUrl }));
    } catch {
      toast.error("Não foi possível ler esta imagem.");
    }
  }

  async function salvarConfig(ev: React.FormEvent) {
    ev.preventDefault();
    if (!form.nome.trim()) {
      toast.error("Informe o nome da doceria.");
      return;
    }
    const unidades = unidadesTxt
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);
    const categoriasInsumo = catsTxt
      .split(",")
      .map((x) => x.trim())
      .filter(Boolean);

    setSalvando(true);
    try {
      const pronta: Config = {
        ...form,
        id: form.id || novoId(),
        nome: form.nome.trim(),
        margemPadrao: Math.min(95, Math.max(0, form.margemPadrao)),
        unidades: unidades.length ? unidades : ["g", "kg", "ml", "l", "un"],
        categoriasInsumo: categoriasInsumo.length ? categoriasInsumo : ["Ingredientes", "Embalagens", "Descartáveis", "Outros"],
        proximoNumero: Math.max(1, Math.round(form.proximoNumero || 1)),
      };
      await salvar("config", pronta, "Configurações salvas");
    } finally {
      setSalvando(false);
    }
  }

  function exportarBackup() {
    const pacote = { versao: 1, exportadoEm: hojeISO(), estado: e };
    baixar(`brown-backup-${hojeISO()}.json`, JSON.stringify(pacote, null, 2), "application/json;charset=utf-8");
    toast.success("Backup JSON baixado");
  }

  async function importarBackup(arq: File | undefined) {
    if (!arq) return;
    try {
      const texto = await arq.text();
      const json = JSON.parse(texto) as { estado?: unknown } | Record<string, unknown>;
      const bruto = (json && typeof json === "object" && "estado" in json ? json.estado : json) as Record<string, unknown>;
      if (!bruto || typeof bruto !== "object") throw new Error("Formato inválido");

      const temColecao = COLECOES.some((c) => Array.isArray(bruto[c]));
      if (!temColecao) throw new Error("Arquivo não contém dados do Brown");

      const novoEstado = estadoVazio() as unknown as Record<string, unknown[]>;
      for (const col of COLECOES) {
        const lista = Array.isArray(bruto[col]) ? bruto[col] : [];
        novoEstado[col] = lista.map((item) => {
          const obj = item && typeof item === "object" ? (item as Record<string, unknown>) : {};
          const id = typeof obj["id"] === "string" && obj["id"] ? obj["id"] : novoId();
          return completar(col, id, obj);
        });
      }

      const ok = await confirmar({
        titulo: "Importar backup e substituir dados atuais?",
        texto: baixarAntes
          ? "Um backup do seu estado atual será baixado antes de aplicar o arquivo escolhido."
          : "Todos os dados atuais serão substituídos pelos do arquivo.",
        acao: "Importar",
      });
      if (!ok) return;

      if (baixarAntes) exportarBackup();
      if (await substituirTudo(novoEstado as unknown as Estado)) {
        toast.success("Backup restaurado com sucesso");
      }
    } catch {
      toast.error("Arquivo de backup inválido. Nenhuma alteração foi feita.");
    }
  }

  async function limparTudo() {
    const ok = await confirmar({
      titulo: "Limpar todos os dados da conta?",
      texto: "Insumos, receitas, produtos, clientes, pedidos, financeiro, marketing e mídias serão apagados permanentemente.",
      acao: "Apagar tudo",
    });
    if (!ok) return;
    await removerTodasMidias(uid);
    if (await substituirTudo(estadoVazio())) {
      toast.success("Todos os dados foram limpos");
    }
  }

  return (
    <div className="space-y-5">
      <form onSubmit={(ev) => void salvarConfig(ev)} className="grid gap-5 lg:grid-cols-2">
        <Painel titulo="Identidade da doceria">
          <div className="space-y-4">
            <Campo rotulo="Nome da doceria">
              <Entrada value={form.nome} onChange={(ev) => setForm((f) => ({ ...f, nome: ev.target.value }))} />
            </Campo>

            <div className="flex flex-wrap items-center gap-4">
              <span className="flex size-16 items-center justify-center overflow-hidden rounded-2xl bg-primary text-xl font-semibold text-primary-foreground">
                {form.logo ? <img src={form.logo} alt="" className="size-full object-cover" /> : form.nome.slice(0, 1).toUpperCase()}
              </span>
              <div className="flex flex-wrap gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-3 py-2 text-xs font-medium hover:bg-accent">
                  <Upload className="size-3.5" /> Enviar logo
                  <input type="file" accept="image/*" className="hidden" onChange={(ev) => void enviarLogo(ev.target.files?.[0])} />
                </label>
                {form.logo && (
                  <Button type="button" variant="outline" size="sm" onClick={() => setForm((f) => ({ ...f, logo: "" }))}>
                    Remover logo
                  </Button>
                )}
              </div>
            </div>

            <Campo rotulo="Tema do sistema">
              <Selecao value={form.tema} onChange={(ev) => setForm((f) => ({ ...f, tema: ev.target.value as Tema }))}>
                <option value="auto">Automático (segue o aparelho)</option>
                <option value="claro">Claro</option>
                <option value="escuro">Escuro</option>
              </Selecao>
            </Campo>
          </div>
        </Painel>

        <Painel titulo="Padrões de cálculo e cadastros">
          <div className="grid gap-3 sm:grid-cols-2">
            <Campo rotulo="Margem de lucro padrão (%)">
              <EntradaNum valor={form.margemPadrao} aoMudar={(n) => setForm((f) => ({ ...f, margemPadrao: n }))} />
            </Campo>
            <Campo rotulo="Moeda">
              <Selecao value={form.moeda} onChange={(ev) => setForm((f) => ({ ...f, moeda: ev.target.value }))}>
                <option value="BRL">Real (R$ / BRL)</option>
                <option value="USD">Dólar (USD)</option>
                <option value="EUR">Euro (EUR)</option>
              </Selecao>
            </Campo>
            <Campo rotulo="Unidades de medida (vírgula)" className="sm:col-span-2">
              <Entrada value={unidadesTxt} onChange={(ev) => setUnidadesTxt(ev.target.value)} />
            </Campo>
            <Campo rotulo="Categorias de insumo (vírgula)" className="sm:col-span-2">
              <Entrada value={catsTxt} onChange={(ev) => setCatsTxt(ev.target.value)} />
            </Campo>
            <Campo rotulo="Próximo número de pedido" className="sm:col-span-2">
              <EntradaNum valor={form.proximoNumero} aoMudar={(n) => setForm((f) => ({ ...f, proximoNumero: Math.max(1, Math.round(n)) }))} />
            </Campo>
          </div>
          <div className="mt-4 flex justify-end">
            <Button type="submit" disabled={salvando}>
              <Settings /> {salvando ? "Salvando..." : "Salvar configurações"}
            </Button>
          </div>
        </Painel>
      </form>

      <Painel titulo="Backup e manutenção de dados">
        <div className="space-y-4">
          <div className="flex flex-wrap items-center gap-3">
            <Button type="button" variant="outline" onClick={exportarBackup}>
              <Download /> Exportar backup JSON
            </Button>
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-input bg-background px-4 py-2 text-sm font-medium hover:bg-accent">
              <Upload className="size-4" /> Importar backup JSON
              <input
                type="file"
                accept="application/json,.json"
                className="hidden"
                onChange={(ev) => {
                  const arq = ev.target.files?.[0];
                  ev.target.value = "";
                  void importarBackup(arq);
                }}
              />
            </label>
          </div>
          <Marcador rotulo="Baixar backup automático do estado atual antes de importar" marcado={baixarAntes} aoMudar={setBaixarAntes} />
          <div className="border-t pt-4">
            <Button type="button" variant="destructive" onClick={() => void limparTudo()}>
              <Trash2 /> Limpar todos os dados da conta
            </Button>
          </div>
        </div>
      </Painel>
    </div>
  );
}
