import { createFileRoute } from "@tanstack/react-router";
import { Hammer } from "lucide-react";
import { Painel, Vazio } from "@/components/brown/ui";

export const Route = createFileRoute("/_authenticated/financeiro")({
  head: () => ({ meta: [{ title: "Financeiro | Brown" }, { name: "robots", content: "noindex" }] }),
  component: Tela,
});

// Tela ainda em construção (ver roadmap.md)
function Tela() {
  return (
    <Painel>
      <Vazio icone={Hammer} titulo="Esta tela ainda está em construção" texto="A parte de Financeiro será montada na próxima etapa." />
    </Painel>
  );
}
