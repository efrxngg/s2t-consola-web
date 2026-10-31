import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import * as v from "valibot";
import { mensajeDeError } from "@/api/cliente";
import { Aviso, Cargando } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { useCambiarIngreso, useUsuariosDeIngreso } from "@/hooks/sesion";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/ingreso")({
  validateSearch: v.object({ volver: v.optional(v.string()) }),
  component: Ingreso,
});

/**
 * Seguridad simulada del MVP: se elige un usuario y uno de sus roles. La consola los manda
 * en X-User y X-Role, y el BFF aplica los permisos de ese rol.
 */
function Ingreso() {
  const { volver } = Route.useSearch();
  const navigate = useNavigate();
  const usuarios = useUsuariosDeIngreso();
  const cambiar = useCambiarIngreso();
  const [elegido, setElegido] = useState<{ usuarioId: number; rol: string } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [entrando, setEntrando] = useState(false);

  async function entrar() {
    if (!elegido) return;
    setEntrando(true);
    setError(null);
    try {
      await cambiar(elegido);
      navigate({ to: volver?.startsWith("/") && !volver.startsWith("/ingreso") ? volver : "/" });
    } catch (e) {
      await cambiar(null);
      setError(mensajeDeError(e));
    } finally {
      setEntrando(false);
    }
  }

  return (
    <div className="mx-auto max-w-2xl py-8">
      <div className="mb-8 flex items-center gap-3">
        <span aria-hidden className="block h-7 w-2.5 bg-accent" />
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">SCRUM2TRANS · Transporte</h1>
          <p className="text-sm text-muted-foreground">Elija con qué usuario y rol quiere entrar.</p>
        </div>
      </div>

      <Aviso tono="info" titulo="Acceso de demostración" className="mb-6">
        No hay contraseñas: el usuario y el rol elegidos viajan en las cabeceras X-User y X-Role, y el sistema aplica
        los permisos de ese rol.
      </Aviso>

      {usuarios.isLoading && <Cargando />}
      {usuarios.error && <Aviso tono="no">{mensajeDeError(usuarios.error)}</Aviso>}

      <ul className="flex flex-col gap-3">
        {usuarios.data?.map((u) => (
          <li key={u.id} className="rounded-md border bg-card p-4">
            <div className="mb-3">
              <p className="font-medium">{u.nombre}</p>
              <p className="text-sm text-muted-foreground">{u.cargo}</p>
            </div>
            <fieldset className="flex flex-wrap gap-2">
              <legend className="sr-only">Roles de {u.nombre}</legend>
              {u.roles.map((r) => {
                const activo = elegido?.usuarioId === u.id && elegido.rol === r.codigo;
                return (
                  <button
                    key={r.codigo}
                    type="button"
                    aria-pressed={activo}
                    onClick={() => setElegido({ usuarioId: u.id, rol: r.codigo })}
                    onDoubleClick={entrar}
                    className={cn(
                      "rounded-md border px-3 py-1.5 text-sm",
                      activo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
                    )}
                  >
                    {r.nombre}
                  </button>
                );
              })}
            </fieldset>
          </li>
        ))}
      </ul>

      {error && (
        <Aviso tono="no" className="mt-4">
          {error}
        </Aviso>
      )}

      <div className="mt-6 flex justify-end">
        <Button variant="accent" size="lg" disabled={!elegido || entrando} onClick={entrar}>
          {entrando ? "Entrando…" : "Entrar"}
        </Button>
      </div>
    </div>
  );
}
