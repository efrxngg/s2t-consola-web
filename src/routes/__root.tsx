import type { QueryClient } from "@tanstack/react-query";
import { createRootRouteWithContext, Outlet, redirect, useNavigate, useRouterState } from "@tanstack/react-router";
import { useEffect } from "react";
import { guardarIngreso, ingresoGuardado } from "@/api/cliente";
import { Encabezado } from "@/components/Encabezado";

export const Route = createRootRouteWithContext<{ queryClient: QueryClient }>()({
  beforeLoad: ({ location }) => {
    if (location.pathname !== "/ingreso" && !ingresoGuardado()) {
      throw redirect({ to: "/ingreso", search: { volver: location.href } });
    }
  },
  component: Raiz,
  notFoundComponent: () => <p className="py-16 text-center text-muted-foreground">Esta página no existe.</p>,
});

function Raiz() {
  const navigate = useNavigate();
  const enIngreso = useRouterState({ select: (s) => s.location.pathname === "/ingreso" });

  // Si el BFF ya no reconoce el usuario (desactivado o sin cabeceras), se vuelve a elegir.
  useEffect(() => {
    const salir = () => {
      guardarIngreso(null);
      navigate({ to: "/ingreso" });
    };
    window.addEventListener("s2t:sin-usuario", salir);
    return () => window.removeEventListener("s2t:sin-usuario", salir);
  }, [navigate]);

  return (
    <div className="min-h-screen">
      {!enIngreso && <Encabezado />}
      <main className="mx-auto max-w-[1400px] px-6 py-8">
        <Outlet />
      </main>
    </div>
  );
}
