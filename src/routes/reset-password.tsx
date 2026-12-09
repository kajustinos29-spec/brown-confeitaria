// Tela de redefinição de senha (aberta pelo link enviado por e-mail)
import { useEffect, useState } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { toast } from "sonner";
import { Campo, Entrada } from "@/components/brown/ui";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useTema } from "@/lib/brown/tema";

export const Route = createFileRoute("/reset-password" as never)({
  head: () => ({
    meta: [{ title: "Redefinir senha | Brown" }, { name: "robots", content: "noindex" }],
  }),
  component: TelaRedefinir,
});

function TelaRedefinir() {
  useTema();
  const navegar = useNavigate();
  const [pronto, setPronto] = useState(false);
  const [temSessao, setTemSessao] = useState(false);
  const [senha, setSenha] = useState("");
  const [confirmacao, setConfirmacao] = useState("");
  const [erro, setErro] = useState("");
  const [ocupado, setOcupado] = useState(false);

  useEffect(() => {
    let ativo = true;
    void supabase.auth.getSession().then(({ data }) => {
      if (!ativo) return;
      setTemSessao(Boolean(data.session));
      setPronto(true);
    });
    const { data } = supabase.auth.onAuthStateChange((evento, sessao) => {
      if (!ativo) return;
      if (evento === "PASSWORD_RECOVERY" || evento === "SIGNED_IN" || evento === "TOKEN_REFRESHED") {
        setTemSessao(Boolean(sessao));
        setPronto(true);
      }
    });
    return () => {
      ativo = false;
      data.subscription.unsubscribe();
    };
  }, []);

  async function salvar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro("");
    if (senha.length < 6) return setErro("A nova senha precisa ter pelo menos 6 caracteres.");
    if (senha !== confirmacao) return setErro("As duas senhas não conferem.");
    setOcupado(true);
    try {
      const { error } = await supabase.auth.updateUser({ password: senha });
      if (error) return setErro("Não foi possível atualizar a senha. Peça um novo link de recuperação.");
      toast.success("Senha atualizada com sucesso");
      void navegar({ to: "/painel", replace: true });
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="glass w-full max-w-sm rounded-3xl p-7">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">B</span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">Redefinir senha</h1>
        <p className="mt-1 text-sm text-muted-foreground">Escolha uma nova senha para sua conta.</p>

        {!pronto ? (
          <p className="mt-6 text-sm text-muted-foreground">Verificando link de recuperação...</p>
        ) : !temSessao ? (
          <div className="mt-6 space-y-4">
            <p className="text-sm text-muted-foreground">
              Este link é inválido ou expirou. Solicite um novo link na tela de entrada.
            </p>
            <Button asChild className="w-full">
              <Link to="/auth">Voltar para entrar</Link>
            </Button>
          </div>
        ) : (
          <form noValidate onSubmit={salvar} className="mt-6 space-y-4">
            <Campo rotulo="Nova senha">
              <Entrada type="password" autoComplete="new-password" value={senha} onChange={(ev) => setSenha(ev.target.value)} maxLength={72} />
            </Campo>
            <Campo rotulo="Confirmar nova senha">
              <Entrada type="password" autoComplete="new-password" value={confirmacao} onChange={(ev) => setConfirmacao(ev.target.value)} maxLength={72} />
            </Campo>
            {erro && (
              <p role="alert" className="text-sm font-medium text-destructive">
                {erro}
              </p>
            )}
            <Button type="submit" className="w-full" disabled={ocupado}>
              {ocupado ? "Salvando..." : "Salvar nova senha"}
            </Button>
          </form>
        )}
      </div>
    </main>
  );
}
