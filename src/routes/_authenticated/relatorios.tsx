import { createFileRoute } from "@tanstack/react-router";
import { Hammer } from "lucide-react";
import { Painel, Vazio } from "@/components/brown/ui";

export const Route = createFileRoute("/_authenticated/relatorios")({
  head: () => ({ meta: [{ title: "Relatórios | Brown" }, { name: "robots", content: "noindex" }] }),
  component: Tela,
});

// Tela ainda em construção (ver roadmap.md)
function Tela() {
  return (
    <Painel>
      <Vazio icone={Hammer} titulo="Esta tela ainda está em construção" texto="A parte de Relatórios será montada na próxima etapa." />
    </Painel>
  );
}
