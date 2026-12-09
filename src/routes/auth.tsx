// Tela de entrada: entrar ou criar conta com e-mail e senha
import { useState } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { Button } from "@/components/ui/button";
import { Campo, Entrada } from "@/components/brown/ui";
import { supabase } from "@/integrations/supabase/client";
import { useTema } from "@/lib/brown/tema";

export const Route = createFileRoute("/auth")({
  head: () => ({
    meta: [
      { title: "Entrar | Brown" },
      { name: "description", content: "Entre na sua conta do Brown, o sistema de gestão da doceria." },
      { property: "og:title", content: "Entrar | Brown" },
      { property: "og:description", content: "Entre na sua conta do Brown, o sistema de gestão da doceria." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: TelaEntrada,
});

function TelaEntrada() {
  useTema();
  const navegar = useNavigate();
  const [modo, setModo] = useState<"entrar" | "criar">("entrar");
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [erro, setErro] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  async function enviar(ev: React.FormEvent) {
    ev.preventDefault();
    setErro("");
    setAviso("");
    if (!/^\S+@\S+\.\S+$/.test(email.trim())) return setErro("Digite um e-mail válido.");
    if (senha.length < 6) return setErro("A senha precisa ter pelo menos 6 caracteres.");
    setOcupado(true);
    try {
      if (modo === "entrar") {
        const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password: senha });
        if (error) return setErro("E-mail ou senha incorretos, ou e-mail ainda não confirmado.");
        void navegar({ to: "/painel", replace: true });
      } else {
        const { data, error } = await supabase.auth.signUp({ email: email.trim(), password: senha, options: { emailRedirectTo: window.location.origin } });
        if (error) return setErro("Não foi possível criar a conta. Tente outro e-mail ou uma senha mais forte.");
        if (data.session) void navegar({ to: "/painel", replace: true });
        else setAviso("Conta criada. Abra o e-mail que enviamos e confirme para poder entrar.");
      }
    } finally {
      setOcupado(false);
    }
  }

  return (
    <main className="flex min-h-screen items-center justify-center p-4">
      <div className="glass w-full max-w-sm rounded-3xl p-7">
        <span className="flex size-12 items-center justify-center rounded-2xl bg-primary text-lg font-semibold text-primary-foreground">B</span>
        <h1 className="mt-4 text-2xl font-semibold tracking-tight">{modo === "entrar" ? "Entrar no Brown" : "Criar conta"}</h1>
        <p className="mt-1 text-sm text-muted-foreground">Gestão da sua doceria, salva na sua conta.</p>
        <form noValidate onSubmit={enviar} className="mt-6 space-y-4">
          <Campo rotulo="E-mail">
            <Entrada type="email" autoComplete="email" value={email} onChange={(ev) => setEmail(ev.target.value)} maxLength={255} />
          </Campo>
          <Campo rotulo="Senha">
            <Entrada type="password" autoComplete={modo === "entrar" ? "current-password" : "new-password"} value={senha} onChange={(ev) => setSenha(ev.target.value)} maxLength={72} />
          </Campo>
          {erro && (
            <p role="alert" className="text-sm font-medium text-destructive">
              {erro}
            </p>
          )}
          {aviso && (
            <p role="status" className="text-sm">
              {aviso}
            </p>
          )}
          <Button type="submit" className="w-full" disabled={ocupado}>
            {ocupado ? "Aguarde..." : modo === "entrar" ? "Entrar" : "Criar conta"}
          </Button>
        </form>
        <button type="button" className="mt-4 w-full cursor-pointer text-center text-sm text-muted-foreground hover:text-foreground" onClick={() => { setModo(modo === "entrar" ? "criar" : "entrar"); setErro(""); setAviso(""); }}>
          {modo === "entrar" ? "Ainda não tem conta? Criar conta" : "Já tem conta? Entrar"}
        </button>
      </div>
    </main>
  );
}
