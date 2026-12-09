// Portão das telas internas: só abre para quem entrou com e-mail e senha
import { createFileRoute, Outlet, redirect } from "@tanstack/react-router";
import { Casca } from "@/components/brown/casca";
import { ProvedorConfirmar } from "@/components/brown/ui";
import { supabase } from "@/integrations/supabase/client";
import { ProvedorDados } from "@/lib/brown/dados";

export const Route = createFileRoute("/_authenticated")({
  ssr: false,
  beforeLoad: async () => {
    const { data } = await supabase.auth.getUser();
    if (!data.user) throw redirect({ to: "/auth" });
  },
  component: () => (
    <ProvedorDados>
      <ProvedorConfirmar>
        <Casca>
          <Outlet />
        </Casca>
      </ProvedorConfirmar>
    </ProvedorDados>
  ),
});
