// Tipos de dados do sistema Brown. Cada registro tem um id e fica guardado na conta da usuária.
export type Id = string;
export interface Base {
  id: Id;
}

export type Tema = "claro" | "escuro" | "auto";
export interface Config extends Base {
  nome: string;
  logo: string; // imagem pequena em data URL
  tema: Tema;
  margemPadrao: number; // %
  moeda: string;
  unidades: string[];
  categoriasInsumo: string[];
  proximoNumero: number; // próximo número de pedido
}

export interface Lote {
  id: Id;
  qtd: number;
  validade: string; // aaaa-mm-dd ou ""
}
export interface HistoricoValor {
  data: string;
  valor: number;
}
export interface Insumo extends Base {
  nome: string;
  categoria: string;
  unidade: string;
  fornecedor: string;
  qtdCompra: number; // última compra: quantidade
  precoPago: number; // última compra: valor pago
  custoUnit: number; // custo médio por unidade
  estoque: number;
  estoqueMin: number;
  lotes: Lote[];
  historico: HistoricoValor[]; // custo por unidade ao longo do tempo
}
export type TipoMovimento = "entrada" | "perda" | "consumo";
export interface Movimento extends Base {
  insumoId: Id;
  tipo: TipoMovimento;
  qtd: number;
  valor: number;
  data: string;
  obs: string;
}

export interface ItemInsumo {
  insumoId: Id;
  qtd: number;
}
export interface Receita extends Base {
  nome: string;
  itens: ItemInsumo[];
  rendimento: number;
  custoProducaoId: Id; // vem do Financeiro
  tempoPreparo: number; // minutos
  tempoForno: number;
  tempoDescanso: number;
  validadeDias: number;
  preparo: string;
}

export interface Midia {
  id: Id;
  tipo: "foto" | "video" | "link";
  caminho: string; // caminho no armazenamento da conta, ou endereço quando for link
}
export interface Variacao {
  id: Id;
  nome: string;
  preco: number;
}
export interface HistoricoPreco {
  data: string;
  antigo: number;
  novo: number;
}
export interface Produto extends Base {
  nome: string;
  descricao: string;
  receitaId: Id;
  qtdReceita: number; // quantas unidades da receita vão em 1 produto
  extras: ItemInsumo[];
  outrosGastos: number;
  margem: number; // % desejada
  preco: number;
  historicoPreco: HistoricoPreco[];
  midias: Midia[];
  principal: Id; // id da mídia principal
  variacoes: Variacao[];
  ativo: boolean;
  estoquePronto: number;
}

export interface Cliente extends Base {
  nome: string;
  whatsapp: string;
  endereco: string;
  aniversario: string;
  obs: string;
  etiquetas: string[];
}

export type StatusPedido =
  | "orcamento"
  | "confirmado"
  | "em_producao"
  | "pronto"
  | "entregue"
  | "cancelado";
export interface ItemPedido {
  produtoId: Id;
  variacao: string;
  qtd: number;
  preco: number;
  obs: string;
}
export interface Pedido extends Base {
  numero: number;
  clienteId: Id;
  itens: ItemPedido[];
  desconto: number;
  frete: number;
  forma: string;
  sinal: number;
  saldoPago: boolean;
  canal: string;
  tipoEntrega: "entrega" | "retirada";
  dataEntrega: string; // aaaa-mm-ddThh:mm
  endereco: string;
  status: StatusPedido;
  cupom: string;
  obs: string;
  criadoEm: string; // aaaa-mm-dd
}
export interface VendaIfood extends Base {
  data: string;
  total: number;
  taxa: number;
}

export interface Etapa {
  chave: string;
  nome: string;
  data: string; // aaaa-mm-ddThh:mm
  feito: boolean;
}
export interface Producao extends Base {
  pedidoId: Id;
  baseEntrega: string;
  etapas: Etapa[];
  produzido: boolean;
  entregue: boolean;
}
export interface Tarefa extends Base {
  titulo: string;
  data: string;
  feito: boolean;
  projetoId: Id;
  obs: string;
}
export interface Projeto extends Base {
  nome: string;
  categoria: string;
  data: string;
  status: "a_fazer" | "andamento" | "concluido";
}

export interface Origem {
  tipo: "" | "pedido" | "compra" | "ifood" | "recorrente" | "campanha";
  id: string;
}
export interface Lancamento extends Base {
  tipo: "receita" | "despesa";
  data: string;
  descricao: string;
  categoria: string;
  classe: "" | "fixa" | "variavel" | "assinatura" | "imposto";
  valor: number;
  forma: string;
  status: "pago" | "pendente";
  conta: "doceria" | "pessoal";
  origem: Origem;
}
export interface Recorrente extends Base {
  nome: string;
  valor: number;
  categoria: string;
  classe: "fixa" | "assinatura";
  diaVencimento: number;
  conta: "doceria" | "pessoal";
  ativo: boolean;
}
export interface CustoProducao extends Base {
  nome: string;
  gas: number;
  energia: number;
  agua: number;
  maoDeObra: number;
}
export interface Meta extends Base {
  mes: string; // aaaa-mm
  faturamento: number;
  lucro: number;
}

export interface Conteudo extends Base {
  data: string;
  canal: string;
  formato: string;
  legenda: string;
  status: "ideia" | "criando" | "agendado" | "postado";
}
export interface Campanha extends Base {
  nome: string;
  inicio: string;
  fim: string;
  cupom: string;
  descontoPct: number;
  produtos: Id[];
  custo: number;
  obs: string;
}
export interface Ideia extends Base {
  tipo: "ideia" | "legenda" | "hashtags";
  texto: string;
}
export interface ItemMarca {
  id: Id;
  nome: string;
  feito: boolean;
}
export interface Marca extends Base {
  itens: ItemMarca[];
}

// Mapa nome da coleção -> tipo do registro (os nomes são os mesmos das tabelas)
export interface Colecoes {
  config: Config;
  insumos: Insumo;
  movimentos: Movimento;
  receitas: Receita;
  produtos: Produto;
  clientes: Cliente;
  pedidos: Pedido;
  vendas_ifood: VendaIfood;
  producao: Producao;
  tarefas: Tarefa;
  projetos: Projeto;
  lancamentos: Lancamento;
  recorrentes: Recorrente;
  custos_producao: CustoProducao;
  metas: Meta;
  conteudos: Conteudo;
  campanhas: Campanha;
  ideias: Ideia;
  marca: Marca;
}
export type NomeColecao = keyof Colecoes;
export type Estado = { [K in NomeColecao]: Colecoes[K][] };

export const COLECOES: NomeColecao[] = [
  "config",
  "insumos",
  "movimentos",
  "receitas",
  "produtos",
  "clientes",
  "pedidos",
  "vendas_ifood",
  "producao",
  "tarefas",
  "projetos",
  "lancamentos",
  "recorrentes",
  "custos_producao",
  "metas",
  "conteudos",
  "campanhas",
  "ideias",
  "marca",
];

// Uma alteração a gravar: criar/atualizar ou excluir um registro
export type Op =
  | { t: NomeColecao; op: "upsert"; id: Id; dados: Record<string, unknown> }
  | { t: NomeColecao; op: "delete"; id: Id };
