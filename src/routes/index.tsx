import { createFileRoute, redirect } from "@tanstack/react-router";

// A página inicial leva direto ao painel; quem não entrou é levado à tela de entrada.
export const Route = createFileRoute("/")({
  beforeLoad: () => {
    throw redirect({ to: "/painel" });
  },
});
