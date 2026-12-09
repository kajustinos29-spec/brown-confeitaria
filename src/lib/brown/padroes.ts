// Valores iniciais de cada tipo de registro. Também completam registros antigos ou importados.
import { novoId } from "./formato";
import type { Colecoes, NomeColecao } from "./tipos";

export const CANAIS = ["Direto", "WhatsApp", "Instagram", "iFood", "Outros"];
export const FORMAS = ["Pix", "Dinheiro", "Cartão de crédito", "Cartão de débito", "Transferência", "Outros"];
export const ITENS_MARCA = ["Logo", "Paleta de cores", "Embalagem", "Cardápio", "Perfil no Instagram", "Catálogo"];

type SemId<K extends NomeColecao> = Omit<Colecoes[K], "id">;
export const PADROES: { [K in NomeColecao]: () => SemId<K> } = {
  config: () => ({
    nome: "Brown",
    logo: "",
    tema: "auto",
    margemPadrao: 50,
    moeda: "BRL",
    unidades: ["g", "kg", "ml", "l", "un"],
    categoriasInsumo: ["Ingredientes", "Embalagens", "Descartáveis", "Outros"],
    proximoNumero: 1,
  }),
  insumos: () => ({
    nome: "",
    categoria: "Ingredientes",
    unidade: "g",
    fornecedor: "",
    qtdCompra: 0,
    precoPago: 0,
    custoUnit: 0,
    estoque: 0,
    estoqueMin: 0,
    lotes: [],
    historico: [],
  }),
  movimentos: () => ({ insumoId: "", tipo: "entrada", qtd: 0, valor: 0, data: "", obs: "" }),
  receitas: () => ({
    nome: "",
    itens: [],
    rendimento: 1,
    custoProducaoId: "",
    tempoPreparo: 0,
    tempoForno: 0,
    tempoDescanso: 0,
    validadeDias: 0,
    preparo: "",
  }),
  produtos: () => ({
    nome: "",
    descricao: "",
    receitaId: "",
    qtdReceita: 1,
    extras: [],
    outrosGastos: 0,
    margem: 50,
    preco: 0,
    historicoPreco: [],
    midias: [],
    principal: "",
    variacoes: [],
    ativo: true,
    estoquePronto: 0,
  }),
  clientes: () => ({ nome: "", whatsapp: "", endereco: "", aniversario: "", obs: "", etiquetas: [] }),
  pedidos: () => ({
    numero: 0,
    clienteId: "",
    itens: [],
    desconto: 0,
    frete: 0,
    forma: "Pix",
    sinal: 0,
    saldoPago: false,
    canal: "WhatsApp",
    tipoEntrega: "retirada",
    dataEntrega: "",
    endereco: "",
    status: "orcamento",
    cupom: "",
    obs: "",
    criadoEm: "",
  }),
  vendas_ifood: () => ({ data: "", total: 0, taxa: 0 }),
  producao: () => ({ pedidoId: "", baseEntrega: "", etapas: [], produzido: false, entregue: false }),
  tarefas: () => ({ titulo: "", data: "", feito: false, projetoId: "", obs: "" }),
  projetos: () => ({ nome: "", categoria: "Lançamento", data: "", status: "a_fazer" }),
  lancamentos: () => ({
    tipo: "despesa",
    data: "",
    descricao: "",
    categoria: "",
    classe: "",
    valor: 0,
    forma: "Pix",
    status: "pago",
    conta: "doceria",
    origem: { tipo: "", id: "" },
  }),
  recorrentes: () => ({
    nome: "",
    valor: 0,
    categoria: "",
    classe: "fixa",
    diaVencimento: 5,
    conta: "doceria",
    ativo: true,
  }),
  custos_producao: () => ({ nome: "", gas: 0, energia: 0, agua: 0, maoDeObra: 0 }),
  metas: () => ({ mes: "", faturamento: 0, lucro: 0 }),
  conteudos: () => ({ data: "", canal: "Instagram", formato: "Post", legenda: "", status: "ideia" }),
  campanhas: () => ({
    nome: "",
    inicio: "",
    fim: "",
    cupom: "",
    descontoPct: 0,
    produtos: [],
    custo: 0,
    obs: "",
  }),
  ideias: () => ({ tipo: "ideia", texto: "" }),
  marca: () => ({ itens: ITENS_MARCA.map((nome) => ({ id: novoId(), nome, feito: false })) }),
};

// Cria um registro novo, já com id
export function novo<K extends NomeColecao>(t: K): Colecoes[K] {
  return { id: novoId(), ...PADROES[t]() } as Colecoes[K];
}
// Completa um registro vindo do banco ou de um backup com os campos que faltarem
export function completar<K extends NomeColecao>(t: K, id: string, dados: unknown): Colecoes[K] {
  const d = dados && typeof dados === "object" ? (dados as Record<string, unknown>) : {};
  return { ...PADROES[t](), ...d, id } as Colecoes[K];
}
