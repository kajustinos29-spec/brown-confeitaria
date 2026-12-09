# Brown — sistema de gestão da doceria

Um site completo de gestão, com conta protegida por e-mail e senha. Tudo fica salvo na sua conta, acessível de qualquer aparelho, e começa totalmente vazio.

## Visual (seguindo o print)

- Fundo quase branco, menu lateral estreito só com ícones (abre com os nomes ao passar/tocar; vira gaveta no celular).
- Topo com título da tela, frase de boas-vindas, busca e nome/logo da doceria à direita.
- Fileira de cards de indicadores com ícone, valor grande, legenda e mini gráfico de barras, como no print.
- Painéis arredondados em "liquid glass" (translúcidos, blur sutil, borda fina), gráficos de barras arredondadas em tons suaves.
- Paleta: creme, marrom chocolate, azul esverdeado claro; bordô nos destaques e alertas.
- Letra geométrica e arredondada como a do print (Poppins), números bem legíveis.
- Ícones em SVG de uma cor, sem emojis. Tema claro, escuro e automático.
- Estados vazios amigáveis com botão para criar o primeiro item.

## Acesso

- Tela de entrada com e-mail e senha, criação de conta e "esqueci minha senha" (redefinição por e-mail).
- Cada conta vê apenas os próprios dados; nada do sistema abre sem entrar.
- Botão de sair no menu.

## Módulos

1. **Dashboard** — boas-vindas e data; cards (faturamento do mês, lucro estimado, pedidos em aberto, estoque baixo, contas dos próximos 7 dias, meta do mês); próximas 5 encomendas; botões rápidos; tarefas do dia e da semana; alertas.
2. **Insumos** — cadastro, custo por unidade automático, estoque atual e mínimo, lotes com validade, entrada de compra (atualiza estoque, custo médio e gera despesa), baixa por perda, histórico de preço.
3. **Receitas** — ingredientes vindos de Insumos, rendimento, custo total e por unidade, custo de produção vindo do Financeiro, modo de preparo com "Visualizar" em tela cheia, tempos, validade, escalar por N lotes.
4. **Produtos** — receita + embalagens/extras + outros gastos; custo automático, preço sugerido pela margem, preço de venda editável, botão "Aplicar preço sugerido", margem real, ponto de equilíbrio, histórico de preços, fotos e vídeos, variações, ativo/inativo.
5. **Clientes** — cadastro, etiquetas, histórico, total gasto, ticket médio, primeiro/último pedido, frequência, lembrete de aniversário.
6. **Pedidos** — número sequencial (#00001), cliente novo ou existente, itens, desconto, frete, pagamento, sinal e saldo, canal de venda, iFood como total do dia, entrega/retirada, status, recibo para copiar ou imprimir.
7. **Produção** — plano a partir dos pedidos confirmados, insumos necessários e lista de compras, cronograma reverso, calendário semanal/mensal com tarefas arrastáveis, checklists, quadro de projetos com progresso automático.
8. **Financeiro** — receitas e despesas, fixas/variáveis/assinaturas/taxas, custos de produção por receita, fluxo de caixa, contas a pagar e receber, DRE simplificado, conta doceria x pessoal, gráficos, metas.
9. **Marketing** — calendário de conteúdo, campanhas e cupons com retorno, banco de ideias/legendas/hashtags, checklist da marca, gerador de cardápio e de mensagem de WhatsApp.
10. **Relatórios** — vendas por período, produto, canal e cliente; mais lucrativos x mais vendidos; evolução de custos; desperdício; exportar CSV e imprimir/PDF.
11. **Configurações** — nome e logo, tema, margem padrão, moeda, unidades, backup (exportar/importar) e limpar dados.

Em todas as listas: busca, filtros, criar, editar e excluir com confirmação.

## Fluxo entre telas

```text
Insumos ──> Receitas ──> Produtos ──> Pedidos ──> Clientes (histórico)
   ^            ^                        │
   │            │                        ├──> Produção (demanda, cronograma, checklist)
   │   custo de produção                 ├──> Estoque (baixa prevista -> baixa real ao "produzido")
   │            │                        ├──> Financeiro (receita, sinal, saldo a receber)
Compra ──> Financeiro <──────────────────┘         │
(gera despesa)   │                                  v
                 └──> Metas, Dashboard, Relatórios, Marketing (retorno por cupom)
```

- Mudou o preço de um insumo: receitas, produtos, margens e preço sugerido se atualizam sozinhos (os custos nunca ficam guardados, são sempre calculados na hora).
- Confirmar um pedido: cria a demanda de produção, reserva os insumos, lança a receita no financeiro e soma na meta. Cancelar desfaz tudo isso.
- Marcar "produzido": tira os insumos do estoque de verdade e soma o produto pronto.
- Pedido com cupom: entra no resultado da campanha.

## Regras de negócio

- Custo unitário do insumo = preço pago ÷ quantidade comprada; nas compras seguintes, custo médio ponderado.
- Custo da receita = soma dos ingredientes + custo de produção por receita; custo por unidade = total ÷ rendimento.
- Custo do produto = custo por unidade da receita × quantidade + extras + outros gastos.
- Preço sugerido = custo ÷ (1 − margem desejada). Margem real = (preço − custo) ÷ preço.
- Ponto de equilíbrio = despesas fixas do mês ÷ (preço − custo), em unidades.
- Saldo do pedido = itens − desconto + frete − sinal.
- Valores vazios ou negativos são barrados com aviso ao lado do campo; nada é salvo pela metade.
- Dinheiro em R$ e datas em dd/mm/aaaa.

## Entrega

1. Site funcionando na pré-visualização, pronto para publicar e acessar por um endereço na internet (em vez de um arquivo HTML único).
2. Código organizado por módulo e comentado.
3. Guia de uso passo a passo (insumos > receitas > produtos > primeiro pedido) e lista de melhorias futuras, na resposta final.

Ordem de construção: conta e acesso > base visual e navegação > Insumos > Receitas > Produtos > Clientes > Pedidos e automações > Produção > Financeiro > Dashboard > Marketing > Relatórios > Configurações e backup > testes do fluxo completo.

## Detalhes técnicos

- Site construído no próprio projeto, com Lovable Cloud para contas (e-mail e senha) e para guardar os dados.
- Estrutura de dados (tabelas no banco do Lovable Cloud, cada registro ligado à conta dona e protegido por regras de acesso por conta):
  - `config` (nome, logo, tema, margem, moeda, unidades, contador de pedidos)
  - `insumos` (dados, estoque, mínimo, custo médio, `lotes[]`, `historicoPreco[]`), `movimentos` (entrada, perda, reserva, consumo)
  - `receitas` (`itens[]`, rendimento, tempos, validade, preparo, custo de produção vinculado)
  - `produtos` (receita, `extras[]`, outros gastos, preço, margem, `variacoes[]`, `historicoPreco[]`, mídias, estoque pronto, ativo)
  - `clientes` (dados, etiquetas)
  - `pedidos` (número, cliente, `itens[]`, desconto, frete, pagamento, sinal, canal, entrega, status, cupom), `vendasIfood` (total por dia)
  - `producao` (demandas por pedido, etapas, checklist), `tarefas`, `projetos`
  - `lancamentos` (tipo, data, categoria, valor, forma, status, conta, origem), `recorrentes`, `custosProducao`, `metas`
  - `conteudos`, `campanhas`, `ideias`, `marca`
- Lançamentos automáticos guardam a origem (pedido ou compra) para serem atualizados ou desfeitos sem duplicar.
- Gravação protegida: se o salvamento falhar, a tela mantém o que foi digitado e a usuária é avisada. Automações com várias gravações (confirmar pedido, entrada de compra, marcar produzido) acontecem de uma vez só, tudo ou nada.
- Gráficos desenhados em SVG.
- Fotos são reduzidas e comprimidas ao enviar. Fotos e vídeos ficam no armazenamento de arquivos da conta, privados; vídeos terão limite de tamanho e opção de usar link.
- Backup JSON inclui todos os dados da conta (fotos e vídeos ficam guardados na conta); importar valida o arquivo antes de substituir e oferece baixar um backup do estado atual.
- Impressão/PDF por folha de estilo de impressão (recibo, cardápio, relatórios).
- Verificação: testes automatizados no navegador do fluxo criar conta > entrar > insumo > receita > produto > pedido confirmado > produção > financeiro, backup e os três temas.

## Limites a saber

- Os dados ficam só na sua conta, na internet: é preciso estar conectada para usar, e dá para entrar de qualquer aparelho com o mesmo e-mail e senha.
- O backup em JSON continua disponível como cópia de segurança extra.
- Qualquer pessoa com o endereço do site consegue criar uma conta própria (vazia e separada da sua); se preferir, posso fechar o cadastro depois que a sua conta existir.
