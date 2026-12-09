DO $$
DECLARE t text;
BEGIN
  FOREACH t IN ARRAY ARRAY['config','insumos','movimentos','receitas','produtos','clientes','pedidos','vendas_ifood','producao','tarefas','projetos','lancamentos','recorrentes','custos_producao','metas','conteudos','campanhas','ideias','marca']
  LOOP
    EXECUTE format('CREATE TABLE public.%I (
      id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
      user_id uuid NOT NULL DEFAULT auth.uid(),
      dados jsonb NOT NULL DEFAULT ''{}''::jsonb,
      criado_em timestamptz NOT NULL DEFAULT now(),
      atualizado_em timestamptz NOT NULL DEFAULT now()
    )', t);
    EXECUTE format('CREATE INDEX %I ON public.%I (user_id)', t || '_user_id_idx', t);
    EXECUTE format('GRANT SELECT, INSERT, UPDATE, DELETE ON public.%I TO authenticated', t);
    EXECUTE format('GRANT ALL ON public.%I TO service_role', t);
    EXECUTE format('ALTER TABLE public.%I ENABLE ROW LEVEL SECURITY', t);
    EXECUTE format('CREATE POLICY "Dona ve os proprios registros" ON public.%I FOR SELECT TO authenticated USING (user_id = auth.uid())', t);
    EXECUTE format('CREATE POLICY "Dona cria os proprios registros" ON public.%I FOR INSERT TO authenticated WITH CHECK (user_id = auth.uid())', t);
    EXECUTE format('CREATE POLICY "Dona edita os proprios registros" ON public.%I FOR UPDATE TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid())', t);
    EXECUTE format('CREATE POLICY "Dona exclui os proprios registros" ON public.%I FOR DELETE TO authenticated USING (user_id = auth.uid())', t);
  END LOOP;
END $$;

-- Grava varias alteracoes de uma vez (tudo ou nada). Roda com as permissoes de quem chama, entao as regras por conta valem.
CREATE OR REPLACE FUNCTION public.salvar_lote(ops jsonb, limpar boolean DEFAULT false)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = public
AS $$
DECLARE
  permitidas text[] := ARRAY['config','insumos','movimentos','receitas','produtos','clientes','pedidos','vendas_ifood','producao','tarefas','projetos','lancamentos','recorrentes','custos_producao','metas','conteudos','campanhas','ideias','marca'];
  op jsonb;
  t text;
BEGIN
  IF auth.uid() IS NULL THEN
    RAISE EXCEPTION 'nao autenticado';
  END IF;
  IF limpar THEN
    FOREACH t IN ARRAY permitidas LOOP
      EXECUTE format('DELETE FROM public.%I WHERE user_id = auth.uid()', t);
    END LOOP;
  END IF;
  FOR op IN SELECT * FROM jsonb_array_elements(COALESCE(ops, '[]'::jsonb)) LOOP
    t := op->>'t';
    IF NOT (t = ANY(permitidas)) THEN
      RAISE EXCEPTION 'colecao invalida: %', t;
    END IF;
    IF op->>'op' = 'delete' THEN
      EXECUTE format('DELETE FROM public.%I WHERE id = $1 AND user_id = auth.uid()', t) USING (op->>'id')::uuid;
    ELSE
      EXECUTE format('INSERT INTO public.%I (id, user_id, dados) VALUES ($1, auth.uid(), $2)
        ON CONFLICT (id) DO UPDATE SET dados = EXCLUDED.dados, atualizado_em = now()', t)
        USING (op->>'id')::uuid, COALESCE(op->'dados', '{}'::jsonb);
    END IF;
  END LOOP;
END $$;

REVOKE EXECUTE ON FUNCTION public.salvar_lote(jsonb, boolean) FROM public, anon;
GRANT EXECUTE ON FUNCTION public.salvar_lote(jsonb, boolean) TO authenticated, service_role;

-- Fotos e videos: cada conta so acessa a propria pasta
CREATE POLICY "Midias: ver as proprias" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'midias' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Midias: enviar as proprias" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'midias' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Midias: alterar as proprias" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'midias' AND (storage.foldername(name))[1] = auth.uid()::text)
  WITH CHECK (bucket_id = 'midias' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "Midias: excluir as proprias" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'midias' AND (storage.foldername(name))[1] = auth.uid()::text);