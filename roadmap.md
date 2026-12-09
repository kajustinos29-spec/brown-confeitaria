# Roadmap

Plano aprovado: .lovable/plan/ (Brown, site com conta e senha).

- [x] Lovable Cloud ligado, login por e-mail e senha habilitado, tabelas por conta, gravação em lote (salvar_lote), pasta privada de mídias
- [x] Regras de negócio e automações (src/lib/brown) com testes (src/test/brown.test.ts)
- [x] Visual base: paleta, vidro, peças de tela (src/components/brown/ui.tsx) e casca com menu (casca.tsx)
- [ ] Rotas: __root (Toaster, Poppins, títulos, onAuthStateChange), index (redireciona para /painel), /auth, /reset-password, _authenticated/route.tsx (ssr:false + ProvedorDados + ProvedorConfirmar + Casca)
- [ ] Telas: painel, insumos, receitas, produtos, clientes, pedidos, producao, financeiro, marketing, relatorios, configuracoes (a casca já aponta para essas rotas; o typecheck falha até existirem)
- [ ] Teste do fluxo completo no navegador, guia de uso e melhorias futuras
