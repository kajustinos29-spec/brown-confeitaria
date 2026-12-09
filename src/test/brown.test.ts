import { describe, expect, it } from "vitest";
import { aplicarOps, opsCompra, opsSalvarPedido } from "@/lib/brown/automacoes";
import {
  custoProduto,
  custoReceita,
  custoUnitCompra,
  estadoVazio,
  margemReal,
  pontoEquilibrio,
  precoSugerido,
  reservas,
  totaisPedido,
  cronogramaReverso,
} from "@/lib/brown/calculos";
import { novo } from "@/lib/brown/padroes";
import type { Estado } from "@/lib/brown/tipos";
import { brl, dataBR, num, numeroPedido } from "@/lib/brown/formato";

// Cenário: chocolate a R$ 40 o kg (1000 g); receita usa 500 g, rende 10 brownies, custo de produção R$ 10
function cenario(): Estado {
  const e = estadoVazio();
  const choc = { ...novo("insumos"), id: "choc", nome: "Chocolate", custoUnit: 0.04, estoque: 1000 };
  const caixa = { ...novo("insumos"), id: "caixa", nome: "Caixa", unidade: "un", custoUnit: 1, estoque: 50 };
  const cp = { ...novo("custos_producao"), id: "cp", gas: 4, energia: 3, agua: 1, maoDeObra: 2 };
  const rec = { ...novo("receitas"), id: "rec", itens: [{ insumoId: "choc", qtd: 500 }], rendimento: 10, custoProducaoId: "cp", tempoPreparo: 30, tempoForno: 40, tempoDescanso: 120 };
  const prod = { ...novo("produtos"), id: "prod", nome: "Brownie", receitaId: "rec", extras: [{ insumoId: "caixa", qtd: 1 }], outrosGastos: 0.5, preco: 12 };
  return { ...e, insumos: [choc, caixa], custos_producao: [cp], receitas: [rec], produtos: [prod] };
}
const pedidoBase = () => ({
  ...novo("pedidos"),
  id: "ped",
  itens: [{ produtoId: "prod", variacao: "", qtd: 4, preco: 12, obs: "" }],
  desconto: 3,
  frete: 5,
  sinal: 20,
  dataEntrega: "2027-01-28T15:00",
  criadoEm: "2027-01-20",
});

describe("custos", () => {
  it("custo por unidade = preço pago ÷ quantidade", () => {
    expect(custoUnitCompra(40, 1000)).toBeCloseTo(0.04);
    expect(custoUnitCompra(40, 0)).toBe(0);
  });
  it("receita soma ingredientes e custo de produção e divide pelo rendimento", () => {
    const e = cenario();
    const c = custoReceita(e, e.receitas[0]!);
    expect(c.ingredientes).toBeCloseTo(20);
    expect(c.producao).toBeCloseTo(10);
    expect(c.porUnidade).toBeCloseTo(3);
  });
  it("produto = receita + extras + outros gastos", () => {
    const e = cenario();
    expect(custoProduto(e, e.produtos[0]!)).toBeCloseTo(4.5);
  });
  it("recalcula tudo quando o preço do insumo muda", () => {
    const e = cenario();
    const depois = aplicarOps(e, opsCompra({ ...e, insumos: e.insumos.map((i) => (i.id === "choc" ? { ...i, estoque: 0 } : i)) }, "choc", { qtd: 1000, preco: 60, validade: "", data: "2027-01-10", forma: "Pix", pago: true }));
    expect(custoProduto(depois, depois.produtos[0]!)).toBeCloseTo(5.5);
  });
  it("preço sugerido, margem real e ponto de equilíbrio", () => {
    expect(precoSugerido(4.5, 50)).toBeCloseTo(9);
    expect(margemReal(12, 4.5)).toBeCloseTo(62.5);
    expect(pontoEquilibrio(300, 12, 4.5)).toBe(40);
    expect(pontoEquilibrio(300, 4, 4.5)).toBeNull();
  });
});

describe("compra de insumo", () => {
  it("atualiza estoque, custo médio e gera despesa", () => {
    const e = cenario();
    const d = aplicarOps(e, opsCompra(e, "choc", { qtd: 1000, preco: 60, validade: "2027-06-01", data: "2027-01-10", forma: "Pix", pago: true }));
    const choc = d.insumos.find((i) => i.id === "choc")!;
    expect(choc.estoque).toBe(2000);
    expect(choc.custoUnit).toBeCloseTo(0.05); // (1000×0,04 + 60) ÷ 2000
    expect(choc.historico).toHaveLength(1);
    expect(d.lancamentos).toHaveLength(1);
    expect(d.lancamentos[0]!.tipo).toBe("despesa");
    expect(d.lancamentos[0]!.valor).toBe(60);
  });
});

describe("pedidos", () => {
  it("saldo = itens − desconto + frete − sinal", () => {
    expect(totaisPedido(pedidoBase())).toEqual({ itens: 48, total: 50, saldo: 30 });
  });
  it("numera em sequência a partir de #00001", () => {
    let e = cenario();
    e = aplicarOps(e, opsSalvarPedido(e, pedidoBase(), "2027-01-20"));
    e = aplicarOps(e, opsSalvarPedido(e, { ...pedidoBase(), id: "ped2" }, "2027-01-20"));
    expect(e.pedidos.map((p) => numeroPedido(p.numero))).toEqual(["#00001", "#00002"]);
  });
  it("orçamento não gera produção nem financeiro", () => {
    const e = cenario();
    const d = aplicarOps(e, opsSalvarPedido(e, pedidoBase(), "2027-01-20"));
    expect(d.producao).toHaveLength(0);
    expect(d.lancamentos).toHaveLength(0);
    expect(reservas(d)).toEqual({});
  });
  it("confirmar gera produção, reserva insumos e lança sinal e saldo", () => {
    const e = cenario();
    const d = aplicarOps(e, opsSalvarPedido(e, { ...pedidoBase(), status: "confirmado" }, "2027-01-20"));
    expect(d.producao).toHaveLength(1);
    expect(reservas(d)).toEqual({ choc: 200, caixa: 4 });
    const ls = d.lancamentos.map((l) => [l.valor, l.status]);
    expect(ls).toEqual([[20, "pago"], [30, "pendente"]]);
    // estoque real só muda quando produzir
    expect(d.insumos.find((i) => i.id === "choc")!.estoque).toBe(1000);
  });
  it("salvar de novo não duplica lançamentos; cancelar desfaz", () => {
    let e = cenario();
    const conf = { ...pedidoBase(), status: "confirmado" as const };
    e = aplicarOps(e, opsSalvarPedido(e, conf, "2027-01-20"));
    const salvo = e.pedidos[0]!;
    e = aplicarOps(e, opsSalvarPedido(e, salvo, "2027-01-21"));
    expect(e.lancamentos).toHaveLength(2);
    e = aplicarOps(e, opsSalvarPedido(e, { ...salvo, status: "cancelado" }, "2027-01-21"));
    expect(e.lancamentos).toHaveLength(0);
    expect(e.producao).toHaveLength(0);
  });
  it("produzido tira insumos do estoque e soma produto pronto; entregue baixa o pronto", () => {
    let e = cenario();
    e = aplicarOps(e, opsSalvarPedido(e, { ...pedidoBase(), status: "confirmado" }, "2027-01-20"));
    e = aplicarOps(e, opsSalvarPedido(e, { ...e.pedidos[0]!, status: "pronto" }, "2027-01-27"));
    expect(e.insumos.find((i) => i.id === "choc")!.estoque).toBe(800);
    expect(e.insumos.find((i) => i.id === "caixa")!.estoque).toBe(46);
    expect(e.produtos[0]!.estoquePronto).toBe(4);
    expect(reservas(e)).toEqual({});
    // salvar de novo como pronto não consome duas vezes
    e = aplicarOps(e, opsSalvarPedido(e, e.pedidos[0]!, "2027-01-27"));
    expect(e.insumos.find((i) => i.id === "choc")!.estoque).toBe(800);
    e = aplicarOps(e, opsSalvarPedido(e, { ...e.pedidos[0]!, status: "entregue" }, "2027-01-28"));
    expect(e.produtos[0]!.estoquePronto).toBe(0);
  });
});

describe("cronograma reverso", () => {
  it("volta da entrega até a compra", () => {
    const et = cronogramaReverso("2027-01-28T15:00", { preparo: 30, forno: 40, descanso: 120 });
    expect(et.map((x) => [x.chave, x.data])).toEqual([
      ["compra", "2027-01-27T09:00"],
      ["preparo", "2027-01-28T10:50"],
      ["forno", "2027-01-28T11:20"],
      ["descanso", "2027-01-28T12:00"],
      ["embalagem", "2027-01-28T14:00"],
      ["entrega", "2027-01-28T15:00"],
    ]);
  });
});

describe("formatos", () => {
  it("dinheiro em R$ e data em dd/mm/aaaa", () => {
    expect(brl(1234.5).replace(/\s/g, " ")).toBe("R$ 1.234,50");
    expect(dataBR("2027-01-28")).toBe("28/01/2027");
  });
  it("lê números digitados com vírgula e trata vazio", () => {
    expect(num("1.234,56")).toBeCloseTo(1234.56);
    expect(num("12,5")).toBe(12.5);
    expect(num("")).toBe(0);
    expect(num("abc")).toBe(0);
  });
});
