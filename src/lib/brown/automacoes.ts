// Automações entre os módulos. Cada função devolve a lista de alterações (ops) que
// deve ser gravada de uma vez só: ou tudo é salvo, ou nada.
import {
  cfgDe,
  cronogramaReverso,
  custoMedio,
  necessidades,
  pedidoAtivo,
  temposPedido,
  totaisPedido,
  vencimentoNoMes,
  chaveRecorrente,
} from "./calculos";
import { hojeISO, novoId, numeroPedido } from "./formato";
import { novo } from "./padroes";
import type { Base, Colecoes, Estado, Insumo, Lote, NomeColecao, Op, Pedido, Recorrente, VendaIfood, Campanha } from "./tipos";

// Aplica alterações em uma cópia dos dados (usado na tela depois que a gravação dá certo)
export function aplicarOps(e: Estado, ops: Op[]): Estado {
  const prox = { ...e } as Record<NomeColecao, Base[]>;
  for (const op of ops) {
    const lista = prox[op.t];
    if (op.op === "delete") prox[op.t] = lista.filter((r) => r.id !== op.id);
    else {
      const reg = { ...op.dados, id: op.id } as Base;
      prox[op.t] = lista.some((r) => r.id === op.id) ? lista.map((r) => (r.id === op.id ? reg : r)) : [...lista, reg];
    }
  }
  return prox as unknown as Estado;
}

// Acumula alterações mantendo uma visão atualizada dos dados entre uma e outra
export class Trabalho {
  estado: Estado;
  ops: Op[] = [];
  constructor(e: Estado) {
    this.estado = e;
  }
  salvar<K extends NomeColecao>(t: K, reg: Colecoes[K]) {
    const { id, ...dados } = reg;
    const op: Op = { t, op: "upsert", id, dados: dados as Record<string, unknown> };
    this.ops.push(op);
    this.estado = aplicarOps(this.estado, [op]);
  }
  excluir(t: NomeColecao, id: string) {
    const op: Op = { t, op: "delete", id };
    this.ops.push(op);
    this.estado = aplicarOps(this.estado, [op]);
  }
}

/* ---------- Estoque ---------- */
// Tira quantidade dos lotes, começando pelo que vence primeiro
function baixarLotes(lotes: Lote[], qtd: number): Lote[] {
  let resta = qtd;
  const ordenados = [...lotes].sort((a, b) => (a.validade || "9999").localeCompare(b.validade || "9999"));
  const out: Lote[] = [];
  for (const l of ordenados) {
    const tira = Math.min(l.qtd, resta);
    resta -= tira;
    if (l.qtd - tira > 0.0001) out.push({ ...l, qtd: l.qtd - tira });
  }
  return out;
}

// Entrada de compra: atualiza estoque e custo médio, guarda o histórico de preço e gera a despesa
export function opsCompra(
  e: Estado,
  insumoId: string,
  c: { qtd: number; preco: number; validade: string; data: string; forma: string; pago: boolean },
): Op[] {
  const w = new Trabalho(e);
  const i = e.insumos.find((x) => x.id === insumoId);
  if (!i || c.qtd <= 0) return [];
  const custo = custoMedio(i.estoque, i.custoUnit, c.qtd, c.preco);
  w.salvar("insumos", {
    ...i,
    qtdCompra: c.qtd,
    precoPago: c.preco,
    custoUnit: custo,
    estoque: Math.max(0, i.estoque) + c.qtd,
    lotes: [...i.lotes, { id: novoId(), qtd: c.qtd, validade: c.validade }],
    historico: [...i.historico, { data: c.data, valor: c.preco / c.qtd }],
  });
  const mov = { ...novo("movimentos"), insumoId, tipo: "entrada" as const, qtd: c.qtd, valor: c.preco, data: c.data };
  w.salvar("movimentos", mov);
  if (c.preco > 0)
    w.salvar("lancamentos", {
      ...novo("lancamentos"),
      tipo: "despesa",
      data: c.data,
      descricao: `Compra: ${i.nome}`,
      categoria: i.categoria,
      classe: "variavel",
      valor: c.preco,
      forma: c.forma,
      status: c.pago ? "pago" : "pendente",
      origem: { tipo: "compra", id: mov.id },
    });
  return w.ops;
}

function consumir(w: Trabalho, i: Insumo, qtd: number, tipo: "perda" | "consumo", data: string, obs: string) {
  w.salvar("insumos", { ...i, estoque: Math.max(0, i.estoque - qtd), lotes: baixarLotes(i.lotes, qtd) });
  w.salvar("movimentos", { ...novo("movimentos"), insumoId: i.id, tipo, qtd, valor: qtd * i.custoUnit, data, obs });
}
// Baixa manual por perda ou desperdício
export function opsPerda(e: Estado, insumoId: string, qtd: number, data: string, obs: string): Op[] {
  const w = new Trabalho(e);
  const i = e.insumos.find((x) => x.id === insumoId);
  if (!i || qtd <= 0) return [];
  consumir(w, i, qtd, "perda", data, obs);
  return w.ops;
}

/* ---------- Pedidos ---------- */
// Marca o pedido como produzido: tira os insumos do estoque e soma o produto pronto
function produzir(w: Trabalho, p: Pedido, data: string) {
  const prod = w.estado.producao.find((x) => x.pedidoId === p.id);
  if (!prod || prod.produzido) return;
  const nec = necessidades(w.estado, p.itens);
  for (const [insumoId, q] of Object.entries(nec)) {
    const i = w.estado.insumos.find((x) => x.id === insumoId);
    if (i) consumir(w, i, q, "consumo", data, `Pedido ${numeroPedido(p.numero)}`);
  }
  for (const it of p.itens) {
    const pr = w.estado.produtos.find((x) => x.id === it.produtoId);
    if (pr) w.salvar("produtos", { ...pr, estoquePronto: pr.estoquePronto + it.qtd });
  }
  w.salvar("producao", {
    ...prod,
    produzido: true,
    etapas: prod.etapas.map((et) => (et.chave === "entrega" ? et : { ...et, feito: true })),
  });
}
function entregar(w: Trabalho, p: Pedido) {
  const prod = w.estado.producao.find((x) => x.pedidoId === p.id);
  if (!prod || prod.entregue) return;
  for (const it of p.itens) {
    const pr = w.estado.produtos.find((x) => x.id === it.produtoId);
    if (pr) w.salvar("produtos", { ...pr, estoquePronto: Math.max(0, pr.estoquePronto - it.qtd) });
  }
  const atual = w.estado.producao.find((x) => x.pedidoId === p.id) ?? prod;
  w.salvar("producao", { ...atual, entregue: true, etapas: atual.etapas.map((et) => ({ ...et, feito: true })) });
}

// Salva um pedido e mantém Produção, Estoque e Financeiro em dia com ele.
// Pode ser chamada quantas vezes for preciso: nunca duplica lançamentos.
export function opsSalvarPedido(e: Estado, pedido: Pedido, hoje = hojeISO()): Op[] {
  const w = new Trabalho(e);
  let p = pedido;
  // Pedido novo recebe o próximo número da sequência
  if (!p.numero) {
    const cfg = cfgDe(e);
    p = { ...p, numero: cfg.proximoNumero, criadoEm: p.criadoEm || hoje };
    w.salvar("config", { ...cfg, id: cfg.id || novoId(), proximoNumero: cfg.proximoNumero + 1 });
  }
  w.salvar("pedidos", p);

  // Financeiro: refaz os lançamentos deste pedido (sinal recebido + saldo a receber)
  for (const l of e.lancamentos) if (l.origem.tipo === "pedido" && l.origem.id === p.id) w.excluir("lancamentos", l.id);
  const ativo = pedidoAtivo(p.status);
  if (ativo) {
    const { total } = totaisPedido(p);
    const sinal = Math.min(p.sinal, total);
    const saldo = total - sinal;
    const base = {
      ...novo("lancamentos"),
      tipo: "receita" as const,
      categoria: "Vendas",
      forma: p.forma,
      origem: { tipo: "pedido" as const, id: p.id },
    };
    if (sinal > 0)
      w.salvar("lancamentos", { ...base, id: novoId(), data: p.criadoEm || hoje, descricao: `Pedido ${numeroPedido(p.numero)} (sinal)`, valor: sinal, status: "pago" });
    if (saldo > 0)
      w.salvar("lancamentos", {
        ...base,
        id: novoId(),
        data: p.dataEntrega.slice(0, 10) || p.criadoEm || hoje,
        descricao: `Pedido ${numeroPedido(p.numero)}${sinal > 0 ? " (saldo)" : ""}`,
        valor: saldo,
        status: p.saldoPago ? "pago" : "pendente",
      });
  }

  // Produção: cria a demanda com o cronograma reverso; remove se o pedido deixou de valer
  const prod = e.producao.find((x) => x.pedidoId === p.id);
  if (ativo) {
    const entrega = p.dataEntrega || `${hoje}T12:00`;
    if (!prod)
      w.salvar("producao", {
        ...novo("producao"),
        pedidoId: p.id,
        baseEntrega: entrega,
        etapas: cronogramaReverso(entrega, temposPedido(w.estado, p)),
      });
    else if (prod.baseEntrega !== entrega && !prod.produzido)
      w.salvar("producao", { ...prod, baseEntrega: entrega, etapas: cronogramaReverso(entrega, temposPedido(w.estado, p)) });
    // Estoque: "pronto" ou "entregue" significa que já foi produzido
    if (p.status === "pronto" || p.status === "entregue") produzir(w, p, hoje);
    if (p.status === "entregue") entregar(w, p);
  } else if (prod && !prod.produzido) {
    w.excluir("producao", prod.id);
  }
  return w.ops;
}
export function opsProduzirPedido(e: Estado, pedidoId: string, hoje = hojeISO()): Op[] {
  const p = e.pedidos.find((x) => x.id === pedidoId);
  if (!p) return [];
  return opsSalvarPedido(e, { ...p, status: p.status === "entregue" ? "entregue" : "pronto" }, hoje);
}
export function opsExcluirPedido(e: Estado, pedidoId: string): Op[] {
  const w = new Trabalho(e);
  for (const l of e.lancamentos) if (l.origem.tipo === "pedido" && l.origem.id === pedidoId) w.excluir("lancamentos", l.id);
  for (const pr of e.producao) if (pr.pedidoId === pedidoId) w.excluir("producao", pr.id);
  w.excluir("pedidos", pedidoId);
  return w.ops;
}

/* ---------- Financeiro ligado a outros módulos ---------- */
// iFood registrado só como total do dia: gera a receita e, se houver, a taxa
export function opsSalvarIfood(e: Estado, v: VendaIfood): Op[] {
  const w = new Trabalho(e);
  w.salvar("vendas_ifood", v);
  for (const l of e.lancamentos) if (l.origem.tipo === "ifood" && l.origem.id === v.id) w.excluir("lancamentos", l.id);
  const base = { ...novo("lancamentos"), data: v.data, forma: "Outros", origem: { tipo: "ifood" as const, id: v.id } };
  if (v.total > 0) w.salvar("lancamentos", { ...base, id: novoId(), tipo: "receita", descricao: "Vendas iFood (total do dia)", categoria: "Vendas", valor: v.total });
  if (v.taxa > 0) w.salvar("lancamentos", { ...base, id: novoId(), tipo: "despesa", descricao: "Taxa iFood", categoria: "Taxas", classe: "imposto", valor: v.taxa });
  return w.ops;
}
export function opsExcluirIfood(e: Estado, id: string): Op[] {
  const w = new Trabalho(e);
  for (const l of e.lancamentos) if (l.origem.tipo === "ifood" && l.origem.id === id) w.excluir("lancamentos", l.id);
  w.excluir("vendas_ifood", id);
  return w.ops;
}
// Lança no mês a despesa recorrente (fixa ou assinatura)
export function opsLancarRecorrente(r: Recorrente, mes: string, pago: boolean): Op[] {
  const l = {
    ...novo("lancamentos"),
    tipo: "despesa" as const,
    data: vencimentoNoMes(r, mes),
    descricao: r.nome,
    categoria: r.categoria,
    classe: r.classe,
    valor: r.valor,
    status: pago ? ("pago" as const) : ("pendente" as const),
    conta: r.conta,
    origem: { tipo: "recorrente" as const, id: chaveRecorrente(r, mes) },
  };
  const { id, ...dados } = l;
  return [{ t: "lancamentos", op: "upsert", id, dados }];
}
// Campanha de marketing: o custo vira despesa no Financeiro
export function opsSalvarCampanha(e: Estado, c: Campanha, hoje = hojeISO()): Op[] {
  const w = new Trabalho(e);
  w.salvar("campanhas", c);
  for (const l of e.lancamentos) if (l.origem.tipo === "campanha" && l.origem.id === c.id) w.excluir("lancamentos", l.id);
  if (c.custo > 0)
    w.salvar("lancamentos", {
      ...novo("lancamentos"),
      tipo: "despesa",
      data: c.inicio || hoje,
      descricao: `Campanha: ${c.nome}`,
      categoria: "Marketing",
      classe: "variavel",
      valor: c.custo,
      origem: { tipo: "campanha", id: c.id },
    });
  return w.ops;
}
export function opsExcluirCampanha(e: Estado, id: string): Op[] {
  const w = new Trabalho(e);
  for (const l of e.lancamentos) if (l.origem.tipo === "campanha" && l.origem.id === id) w.excluir("lancamentos", l.id);
  w.excluir("campanhas", id);
  return w.ops;
}
// Resultado de uma campanha: pedidos válidos que usaram o cupom
export function resultadoCampanha(e: Estado, c: Campanha) {
  const pedidos = c.cupom
    ? e.pedidos.filter((p) => pedidoAtivo(p.status) && p.cupom.trim().toLowerCase() === c.cupom.trim().toLowerCase())
    : [];
  const vendas = pedidos.reduce((s, p) => s + totaisPedido(p).total, 0);
  return { pedidos: pedidos.length, vendas, retorno: c.custo > 0 ? ((vendas - c.custo) / c.custo) * 100 : null };
}
