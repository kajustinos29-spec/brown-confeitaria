// Regras de negócio: todos os custos e totais são calculados na hora, a partir dos dados atuais.
// Assim, quando o preço de um insumo muda, receitas, produtos e margens mudam junto.
import { diasEntre, hojeISO, isoDe, mesDe, paraData, somarDias, somarMinutos } from "./formato";
import { PADROES } from "./padroes";
import type {
  Config,
  CustoProducao,
  Estado,
  Etapa,
  Insumo,
  Lancamento,
  Pedido,
  Produto,
  Receita,
  Recorrente,
  StatusPedido,
} from "./tipos";

export function estadoVazio(): Estado {
  return {
    config: [],
    insumos: [],
    movimentos: [],
    receitas: [],
    produtos: [],
    clientes: [],
    pedidos: [],
    vendas_ifood: [],
    producao: [],
    tarefas: [],
    projetos: [],
    lancamentos: [],
    recorrentes: [],
    custos_producao: [],
    metas: [],
    conteudos: [],
    campanhas: [],
    ideias: [],
    marca: [],
  };
}
export function cfgDe(e: Estado): Config {
  return e.config[0] ?? { id: "", ...PADROES.config() };
}

/* ---------- Insumos ---------- */
// Custo por unidade = preço pago ÷ quantidade comprada
export function custoUnitCompra(precoPago: number, qtdCompra: number): number {
  return qtdCompra > 0 ? precoPago / qtdCompra : 0;
}
// Custo médio ponderado ao entrar uma nova compra
export function custoMedio(estoque: number, custoAtual: number, qtdNova: number, precoPago: number): number {
  if (qtdNova <= 0) return custoAtual;
  if (estoque <= 0) return precoPago / qtdNova;
  return (estoque * custoAtual + precoPago) / (estoque + qtdNova);
}
export function loteMaisProximo(i: Insumo) {
  return [...i.lotes].filter((l) => l.validade && l.qtd > 0).sort((a, b) => a.validade.localeCompare(b.validade))[0];
}

/* ---------- Receitas e produtos ---------- */
export function totalCustoProducao(c: CustoProducao | undefined): number {
  return c ? c.gas + c.energia + c.agua + c.maoDeObra : 0;
}
export function custoReceita(e: Estado, r: Receita) {
  const ingredientes = r.itens.reduce((s, it) => {
    const ins = e.insumos.find((i) => i.id === it.insumoId);
    return s + (ins ? ins.custoUnit * it.qtd : 0);
  }, 0);
  const producao = totalCustoProducao(e.custos_producao.find((c) => c.id === r.custoProducaoId));
  const total = ingredientes + producao;
  return { ingredientes, producao, total, porUnidade: r.rendimento > 0 ? total / r.rendimento : 0 };
}
export function custoProduto(e: Estado, p: Produto): number {
  const r = e.receitas.find((x) => x.id === p.receitaId);
  const base = r ? custoReceita(e, r).porUnidade * p.qtdReceita : 0;
  const extras = p.extras.reduce((s, it) => {
    const ins = e.insumos.find((i) => i.id === it.insumoId);
    return s + (ins ? ins.custoUnit * it.qtd : 0);
  }, 0);
  return base + extras + p.outrosGastos;
}
// Preço sugerido = custo ÷ (1 − margem desejada)
export function precoSugerido(custo: number, margemPct: number): number {
  const m = Math.min(Math.max(margemPct, 0), 95) / 100;
  return custo / (1 - m);
}
// Margem real = (preço − custo) ÷ preço, em %
export function margemReal(preco: number, custo: number): number {
  return preco > 0 ? ((preco - custo) / preco) * 100 : 0;
}
// Despesas fixas do mês (fixas + assinaturas ativas da doceria)
export function despesasFixasMes(e: Estado): number {
  return e.recorrentes.filter((r) => r.ativo && r.conta === "doceria").reduce((s, r) => s + r.valor, 0);
}
// Ponto de equilíbrio = despesas fixas ÷ (preço − custo), em unidades. null quando o preço não cobre o custo.
export function pontoEquilibrio(fixas: number, preco: number, custo: number): number | null {
  const lucroUnit = preco - custo;
  if (lucroUnit <= 0) return null;
  return Math.ceil(fixas / lucroUnit);
}

/* ---------- Pedidos ---------- */
export const STATUS: { chave: StatusPedido; nome: string }[] = [
  { chave: "orcamento", nome: "Orçamento" },
  { chave: "confirmado", nome: "Confirmado" },
  { chave: "em_producao", nome: "Em produção" },
  { chave: "pronto", nome: "Pronto" },
  { chave: "entregue", nome: "Entregue" },
  { chave: "cancelado", nome: "Cancelado" },
];
export const nomeStatus = (s: StatusPedido) => STATUS.find((x) => x.chave === s)?.nome ?? s;
// Pedido "ativo" é o que conta como venda: de confirmado até entregue
export const pedidoAtivo = (s: StatusPedido) => s !== "orcamento" && s !== "cancelado";
export const pedidoAberto = (s: StatusPedido) => s === "confirmado" || s === "em_producao" || s === "pronto";

// Saldo do pedido = itens − desconto + frete − sinal
export function totaisPedido(p: Pick<Pedido, "itens" | "desconto" | "frete" | "sinal">) {
  const itens = p.itens.reduce((s, it) => s + it.qtd * it.preco, 0);
  const total = Math.max(0, itens - p.desconto + p.frete);
  return { itens, total, saldo: Math.max(0, total - p.sinal) };
}
export function custoPedido(e: Estado, p: Pedido): number {
  return p.itens.reduce((s, it) => {
    const prod = e.produtos.find((x) => x.id === it.produtoId);
    return s + (prod ? custoProduto(e, prod) * it.qtd : 0);
  }, 0);
}

// Insumos necessários para produzir uma lista de produtos (id do insumo -> quantidade)
export function necessidades(e: Estado, itens: { produtoId: string; qtd: number }[]): Record<string, number> {
  const mapa: Record<string, number> = {};
  const soma = (id: string, q: number) => {
    mapa[id] = (mapa[id] ?? 0) + q;
  };
  for (const it of itens) {
    const p = e.produtos.find((x) => x.id === it.produtoId);
    if (!p) continue;
    const r = e.receitas.find((x) => x.id === p.receitaId);
    if (r && r.rendimento > 0) {
      const fator = (p.qtdReceita * it.qtd) / r.rendimento;
      for (const ri of r.itens) soma(ri.insumoId, ri.qtd * fator);
    }
    for (const ex of p.extras) soma(ex.insumoId, ex.qtd * it.qtd);
  }
  return mapa;
}
// Pedidos confirmados que ainda não foram produzidos
export function pedidosAProduzir(e: Estado): Pedido[] {
  return e.pedidos.filter(
    (p) => pedidoAberto(p.status) && !e.producao.find((x) => x.pedidoId === p.id)?.produzido,
  );
}
// Baixa prevista: quanto de cada insumo está reservado para pedidos ainda não produzidos
export function reservas(e: Estado): Record<string, number> {
  return necessidades(
    e,
    pedidosAProduzir(e).flatMap((p) => p.itens),
  );
}
// Lista de compras: o que falta para atender as reservas
export function listaDeCompras(e: Estado) {
  const res = reservas(e);
  return e.insumos
    .map((i) => ({ insumo: i, necessario: res[i.id] ?? 0, falta: (res[i.id] ?? 0) - i.estoque }))
    .filter((x) => x.falta > 0.0001);
}

/* ---------- Cronograma reverso ---------- */
export function temposPedido(e: Estado, p: Pedido) {
  let preparo = 0,
    forno = 0,
    descanso = 0;
  for (const it of p.itens) {
    const prod = e.produtos.find((x) => x.id === it.produtoId);
    const r = prod && e.receitas.find((x) => x.id === prod.receitaId);
    if (!r) continue;
    preparo = Math.max(preparo, r.tempoPreparo);
    forno = Math.max(forno, r.tempoForno);
    descanso = Math.max(descanso, r.tempoDescanso);
  }
  return { preparo, forno, descanso };
}
// A partir da data de entrega, volta no tempo para saber quando começar cada etapa
export function cronogramaReverso(
  dataEntrega: string,
  t: { preparo: number; forno: number; descanso: number },
): Etapa[] {
  const entrega = dataEntrega.includes("T") ? dataEntrega : `${dataEntrega}T12:00`;
  const embalagem = somarMinutos(entrega, -60);
  const descanso = somarMinutos(embalagem, -t.descanso);
  const forno = somarMinutos(descanso, -t.forno);
  const preparo = somarMinutos(forno, -t.preparo);
  const compra = `${somarDias(preparo, -1)}T09:00`;
  const etapa = (chave: string, nome: string, data: string): Etapa => ({ chave, nome, data, feito: false });
  return [
    etapa("compra", "Compra", compra),
    etapa("preparo", "Preparo", preparo),
    etapa("forno", "Forno", forno),
    etapa("descanso", "Descanso", descanso),
    etapa("embalagem", "Embalagem", embalagem),
    etapa("entrega", "Entrega", entrega),
  ];
}

/* ---------- Financeiro ---------- */
export function lancsMes(e: Estado, mes: string, conta: "doceria" | "pessoal" | "todas" = "doceria"): Lancamento[] {
  return e.lancamentos.filter((l) => mesDe(l.data) === mes && (conta === "todas" || l.conta === conta));
}
export function resumoMes(e: Estado, mes: string, conta: "doceria" | "pessoal" | "todas" = "doceria") {
  const ls = lancsMes(e, mes, conta);
  const receita = ls.filter((l) => l.tipo === "receita").reduce((s, l) => s + l.valor, 0);
  // Custos = compras de insumos; despesas = todo o resto
  const custos = ls.filter((l) => l.tipo === "despesa" && l.origem.tipo === "compra").reduce((s, l) => s + l.valor, 0);
  const despesas = ls.filter((l) => l.tipo === "despesa" && l.origem.tipo !== "compra").reduce((s, l) => s + l.valor, 0);
  return { receita, custos, despesas, lucro: receita - custos - despesas };
}
// Data de vencimento de uma despesa recorrente em um mês (dia ajustado ao tamanho do mês)
export function vencimentoNoMes(r: Recorrente, mes: string): string {
  const [a = 1970, m = 1] = mes.split("-").map(Number);
  const ultimo = new Date(a, m, 0).getDate();
  return `${mes}-${String(Math.min(Math.max(r.diaVencimento, 1), ultimo)).padStart(2, "0")}`;
}
export const chaveRecorrente = (r: Recorrente, mes: string) => `${r.id}:${mes}`;
export function recorrenteLancada(e: Estado, r: Recorrente, mes: string): boolean {
  return e.lancamentos.some((l) => l.origem.tipo === "recorrente" && l.origem.id === chaveRecorrente(r, mes));
}
export interface Conta {
  descricao: string;
  data: string;
  valor: number;
  lancamentoId: string;
  recorrenteId: string;
}
// Contas a pagar: despesas pendentes + recorrentes ainda não lançadas, até uma data limite
export function contasAPagar(e: Estado, hoje = hojeISO(), dias = 7): Conta[] {
  const limite = somarDias(hoje, dias);
  const contas: Conta[] = e.lancamentos
    .filter((l) => l.tipo === "despesa" && l.status === "pendente" && l.data <= limite)
    .map((l) => ({ descricao: l.descricao || l.categoria, data: l.data, valor: l.valor, lancamentoId: l.id, recorrenteId: "" }));
  for (const mes of new Set([mesDe(hoje), mesDe(limite)])) {
    for (const r of e.recorrentes.filter((x) => x.ativo)) {
      const venc = vencimentoNoMes(r, mes);
      if (venc <= limite && !recorrenteLancada(e, r, mes) && (venc >= hoje || mes === mesDe(hoje)))
        contas.push({ descricao: r.nome, data: venc, valor: r.valor, lancamentoId: "", recorrenteId: r.id });
    }
  }
  return contas.sort((a, b) => a.data.localeCompare(b.data));
}
export function contasAReceber(e: Estado): Lancamento[] {
  return e.lancamentos
    .filter((l) => l.tipo === "receita" && l.status === "pendente")
    .sort((a, b) => a.data.localeCompare(b.data));
}

/* ---------- Clientes ---------- */
export function estatisticasCliente(e: Estado, clienteId: string) {
  const pedidos = e.pedidos
    .filter((p) => p.clienteId === clienteId && pedidoAtivo(p.status))
    .sort((a, b) => a.criadoEm.localeCompare(b.criadoEm));
  const total = pedidos.reduce((s, p) => s + totaisPedido(p).total, 0);
  const primeiro = pedidos[0]?.criadoEm ?? "";
  const ultimo = pedidos[pedidos.length - 1]?.criadoEm ?? "";
  // Frequência: média de dias entre um pedido e outro
  const frequencia = pedidos.length > 1 ? Math.round(diasEntre(primeiro, ultimo) / (pedidos.length - 1)) : 0;
  return { pedidos, total, ticket: pedidos.length ? total / pedidos.length : 0, primeiro, ultimo, frequencia };
}
// Dias até o próximo aniversário (0 = hoje)
export function diasAteAniversario(aniversario: string, hoje = hojeISO()): number | null {
  if (!aniversario) return null;
  const h = paraData(hoje);
  const a = paraData(aniversario);
  let prox = new Date(h.getFullYear(), a.getMonth(), a.getDate());
  if (isoDe(prox) < hoje) prox = new Date(h.getFullYear() + 1, a.getMonth(), a.getDate());
  return diasEntre(hoje, isoDe(prox));
}

/* ---------- Alertas do dashboard ---------- */
export interface Alerta {
  tipo: "estoque" | "validade" | "atraso" | "conta" | "aniversario";
  texto: string;
  rota: "/insumos" | "/pedidos" | "/financeiro" | "/clientes";
}
export function estoqueBaixo(e: Estado): Insumo[] {
  return e.insumos.filter((i) => i.estoqueMin > 0 && i.estoque <= i.estoqueMin);
}
export function alertas(e: Estado, hoje = hojeISO()): Alerta[] {
  const lista: Alerta[] = [];
  for (const i of estoqueBaixo(e)) lista.push({ tipo: "estoque", texto: `${i.nome} está com estoque baixo`, rota: "/insumos" });
  for (const i of e.insumos) {
    const l = loteMaisProximo(i);
    if (!l) continue;
    const d = diasEntre(hoje, l.validade);
    if (d < 0) lista.push({ tipo: "validade", texto: `${i.nome} tem lote vencido`, rota: "/insumos" });
    else if (d <= 7) lista.push({ tipo: "validade", texto: `${i.nome} vence em ${d} dia(s)`, rota: "/insumos" });
  }
  for (const p of e.pedidos)
    if (pedidoAberto(p.status) && p.dataEntrega && p.dataEntrega.slice(0, 10) < hoje)
      lista.push({ tipo: "atraso", texto: `Pedido #${String(p.numero).padStart(5, "0")} está atrasado`, rota: "/pedidos" });
  for (const c of contasAPagar(e, hoje, 3))
    lista.push({
      tipo: "conta",
      texto: c.data < hoje ? `${c.descricao} está vencida` : `${c.descricao} vence em ${diasEntre(hoje, c.data)} dia(s)`,
      rota: "/financeiro",
    });
  for (const c of e.clientes) {
    const d = diasAteAniversario(c.aniversario, hoje);
    if (d !== null && d <= 7) lista.push({ tipo: "aniversario", texto: d === 0 ? `Hoje é aniversário de ${c.nome}` : `Aniversário de ${c.nome} em ${d} dia(s)`, rota: "/clientes" });
  }
  return lista;
}
