# Brown Confeitaria

Siga a identidade visual do print anexado (image.png).

Você é um desenvolvedor sênior full-stack e designer de produto. Crie um programa completo de gestão para uma doceria, entregue como um único arquivo HTML (HTML + CSS + JavaScript, sem dependências externas além de fontes), com dados salvos no navegador (localStorage) e botões de exportar/importar backup em JSON.

## CONTEXTO
- Nome da doceria: "Brown" (editável nas configurações). Começa vendendo só brownie, mas o sistema deve aceitar qualquer tipo de produto.
- Operação artesanal, pequena, como renda extra, mas com aparência profissional e consolidada.
- Usuária única, não técnica. Tudo precisa ser intuitivo, sem manual.
- Lançamento previsto: última semana de janeiro de 2027.
- Começar SEM dados fictícios. Tudo pode ser criado, editado e excluído (pedido, receita, ingrediente, cliente, etc.), com confirmação antes de excluir.

## DESIGN
- Fundo bem claro, painéis com efeito "liquid glass" (translúcido com blur sutil).
- Paleta artesanal: creme, marrom chocolate, azul esverdeado claro e bordô como destaque.
- Ícones simples, de uma cor, em SVG. Sem emojis.
- Modo claro, escuro e automático (segue o sistema).
- Menu lateral fixo (recolhe no celular), layout responsivo, tipografia elegante e legível.
- Estados vazios amigáveis ("Nenhum pedido ainda. Crie o primeiro!").

## MÓDULOS E FUNCIONALIDADES

### 1. Dashboard
- Boas-vindas com nome da doceria e data de hoje.
- Cards: faturamento do mês, lucro estimado, pedidos em aberto, itens com estoque baixo, contas a pagar nos próximos 7 dias, meta do mês (progresso).
- Próximas 5 encomendas (cliente, produto, data/hora de entrega, status).
- Botões rápidos: novo pedido, novo cliente, nova tarefa, nova despesa.
- Mini calendário/quadro de tarefas do dia e da semana.
- Alertas: estoque mínimo, validade próxima, pedidos atrasados, contas vencendo.

### 2. Insumos (estoque)
- Cadastro: nome, categoria (ingredientes, embalagens, descartáveis, etc.), unidade de compra, quantidade e preço pago, fornecedor.
- Custo por unidade calculado automaticamente (ex.: R$/g, R$/un).
- Estoque atual, estoque mínimo (alerta), data de validade e destaque do lote mais próximo de vencer.
- Entrada de compra (atualiza estoque e custo médio e gera despesa no financeiro) e baixa manual por perda/desperdício.
- Histórico de variação de preço por insumo.

### 3. Receitas (fichas técnicas)
- Montar receita com ingredientes vindos de Insumos, quantidades e rendimento (nº de unidades).
- Cálculo automático do custo total da receita e custo por unidade.
- Campo "custo de produção por receita" (gás, energia, água, mão de obra), puxado do módulo Financeiro e somado ao custo, depois dividido pelo rendimento.
- Campo "modo de preparo" e botão "Visualizar" (modo leitura em tela cheia).
- Tempo de preparo, tempo de forno/descanso e validade do produto pronto.
- Escalar receita (multiplicar por N lotes) mostrando a lista de insumos necessários.

### 4. Produtos
- Produto = receita + embalagens/insumos extras + outros gastos.
- Custo total automático, preço sugerido (a partir de margem de lucro desejada configurável) e preço de venda editável, com botão separado "Aplicar preço sugerido".
- Margem de lucro real e ponto de equilíbrio por produto.
- Histórico de preços (data, valor antigo, valor novo).
- Fotos e vídeos editáveis, com foto principal como miniatura na lista.
- Variações (tamanhos, sabores, kits/caixas) e status ativo/inativo.

### 5. Clientes
- Cadastro: nome, WhatsApp, endereço, aniversário, observações/preferências.
- Histórico de pedidos, total gasto, ticket médio, primeiro e último pedido, frequência de compra.
- Etiquetas (ex.: "recorrente", "indicação") e lembrete de aniversário.

### 6. Pedidos
- Número automático sequencial (#00001...).
- Cliente novo (cadastro rápido) ou existente.
- Itens (produto, quantidade, observação), desconto, frete editável, forma de pagamento, sinal/entrada e saldo restante.
- Canal de venda (direto, WhatsApp, Instagram, iFood, outros) e opção de registrar iFood apenas como total por dia.
- Data e hora de entrega/retirada, endereço, status: orçamento > confirmado > em produção > pronto > entregue > cancelado.
- Ao confirmar o pedido, automatizar: gerar demanda na Produção, dar baixa prevista no Estoque, lançar receita no Financeiro e atualizar metas.
- Gerar resumo/recibo do pedido para copiar ou imprimir.

### 7. Produção e cronogramas
- Plano de produção gerado a partir dos pedidos confirmados: o que produzir, quanto, em qual dia.
- Lista de insumos necessários e alerta se faltar estoque, com sugestão de lista de compras.
- Cronograma reverso: a partir da data de entrega, calcular quando começar cada etapa (compra, preparo, forno, descanso, embalagem, entrega).
- Calendário semanal/mensal com tarefas arrastáveis ou agendáveis.
- Checklist por pedido e por etapa; ao marcar "produzido", atualizar estoque de insumos e de produto pronto.
- Quadro de projetos por categoria (ex.: lançamento, embalagem, marca) com data, status e progresso calculado automaticamente a partir das tarefas.

### 8. Financeiro
- Lançamentos de receitas e despesas (data, categoria, valor, forma de pagamento, status pago/pendente).
- Despesas: fixas, variáveis, assinaturas (recorrentes, com vencimento e lembrete), impostos/taxas (iFood, maquininha).
- Custos de produção por receita (alimenta o módulo Receitas).
- Fluxo de caixa mensal, contas a pagar e a receber, DRE simplificado (receita - custos - despesas = lucro).
- Separar dinheiro da doceria e pessoal (campo "conta/origem").
- Gráficos: faturamento x despesas, lucro por produto, despesas por categoria, vendas por canal.
- Metas mensais de faturamento e lucro, com progresso.

### 9. Marketing
- Calendário de conteúdo (data, canal, formato, legenda, status: ideia > criando > agendado > postado).
- Campanhas e promoções (período, cupom/desconto, produtos, resultado em vendas).
- Banco de ideias, legendas e hashtags salvas.
- Checklist de identidade da marca (logo, paleta, embalagem, cardápio, perfil no Instagram, catálogo).
- Controle de custo de marketing e retorno por campanha (ligado ao Financeiro e aos Pedidos).
- Gerador de cardápio/catálogo simples e de mensagem de WhatsApp com os produtos e preços.

### 10. Relatórios
- Vendas por período, produto, canal e cliente.
- Produtos mais lucrativos x mais vendidos, evolução de custos dos insumos, desperdício.
- Exportar para CSV/PDF (impressão).

### 11. Configurações
- Nome e logo da doceria, tema, margem de lucro padrão, moeda, unidades de medida.
- Backup (exportar/importar JSON) e opção de limpar dados.

## REGRAS DE NEGÓCIO IMPORTANTES
- Todos os cálculos de custo devem ser recalculados automaticamente quando um preço de insumo mudar.
- Nunca perder dados em caso de erro: validar campos, tratar valores vazios/negativos, formatar em R$ e datas em dd/mm/aaaa.
- Os módulos devem se comunicar (pedido > produção > estoque > financeiro > metas), sem retrabalho de digitação.
- Busca e filtros em todas as listas.

## ENTREGA
1. Primeiro, apresente um plano curto (módulos, estrutura de dados e fluxo entre telas) para eu aprovar.
2. Depois, entregue o código completo, organizado e comentado, em um único arquivo HTML funcional.
3. Ao final, escreva um guia de uso passo a passo (ordem sugerida: cadastrar insumos > receitas > produtos > primeiro pedido) e liste melhorias futuras.

This project was built with [Lovable](https://lovable.dev).

## Build with Lovable

Continue developing this project in the [Lovable editor](https://lovable.dev/projects/a56b6f39-52bd-4d42-b893-48136b8897d2).

- **Ship faster**: describe what you want to build and Lovable handles the code.
- **Stay in sync**: every change made in Lovable is committed straight to this repository.
- **Full ownership**: this code is yours. Push to `main` on GitHub and your changes sync back into Lovable, ready for your next prompt.

## Development

Prefer working locally? You need Node.js and npm — [install with nvm](https://github.com/nvm-sh/nvm#installing-and-updating).

```sh
git clone <this-repository-url>
cd <repository-name>
npm i
npm run dev
```
