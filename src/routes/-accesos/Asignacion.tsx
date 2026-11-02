import { useMutation } from "@tanstack/react-query";
import { useEffect, useMemo, useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Cargando, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { agruparPorModulo, usePermisos, useRoles, useUsuarios } from "./tipos";

type Asignaciones = Record<number, number[]>;

export function PestanaAsignacion({ puedeEditar }: { puedeEditar: boolean }) {
  const usuarios = useUsuarios();
  const roles = useRoles();
  const catalogo = usePermisos();
  const [asignaciones, setAsignaciones] = useState<Asignaciones>({});
  const [seleccion, setSeleccion] = useState<number | null>(null);

  const guardadas = useMemo<Asignaciones>(
    () => Object.fromEntries((usuarios.data ?? []).map((u) => [u.id, u.roles.map((r) => r.id)])),
    [usuarios.data],
  );
  useEffect(() => setAsignaciones(guardadas), [guardadas]);

  const cambiados = (usuarios.data ?? []).filter((u) => {
    const antes = guardadas[u.id] ?? [];
    const ahora = asignaciones[u.id] ?? [];
    return antes.length !== ahora.length || antes.some((r) => !ahora.includes(r));
  });

  const guardar = useMutation({
    mutationFn: async () => {
      for (const u of cambiados) await api.put(`/accesos/usuarios/${u.id}/roles`, { roles: asignaciones[u.id] ?? [] });
    },
  });

  if (usuarios.isLoading || roles.isLoading || catalogo.isLoading) return <Cargando />;
  const error = usuarios.error ?? roles.error ?? catalogo.error;
  if (error) return <Aviso tono="no">{mensajeDeError(error)}</Aviso>;

  const listaUsuarios = usuarios.data ?? [];
  const listaRoles = roles.data ?? [];
  const usuario = listaUsuarios.find((u) => u.id === seleccion) ?? listaUsuarios[0];
  const susRoles = listaRoles.filter((r) => usuario && (asignaciones[usuario.id] ?? []).includes(r.id));

  // Permisos efectivos = suma de los permisos de sus roles, con el rol de origen.
  const efectivos = (catalogo.data ?? [])
    .map((p) => ({ ...p, origen: susRoles.filter((r) => r.permisos.includes(p.codigo)).map((r) => r.nombre) }))
    .filter((p) => p.origen.length > 0);
  const tiene = (codigo: string) => efectivos.some((p) => p.codigo === codigo);
  const conflicto = tiene("solicitud.crear") && tiene("solicitud.aprobar");

  const alternar = (usuarioId: number, rolId: number) =>
    setAsignaciones((actual) => {
      const roles = actual[usuarioId] ?? [];
      return {
        ...actual,
        [usuarioId]: roles.includes(rolId) ? roles.filter((r) => r !== rolId) : [...roles, rolId],
      };
    });

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="flex flex-col gap-6">
        <Card className="p-0">
          <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
            <div>
              <CardTitle>Usuario · rol</CardTitle>
              <CardDescription>Marque los roles de cada usuario y revise sus permisos efectivos.</CardDescription>
            </div>
            {puedeEditar && (
              <Button onClick={() => guardar.mutate()} disabled={!cambiados.length || guardar.isPending}>
                {guardar.isPending ? "Guardando…" : "Guardar asignaciones"}
              </Button>
            )}
          </div>
          {guardar.error && (
            <div className="p-4">
              <Aviso tono="no">{mensajeDeError(guardar.error)}</Aviso>
            </div>
          )}
          <Table>
            <thead>
              <tr>
                <Th>Usuario</Th>
                {listaRoles.map((r) => (
                  <Th key={r.id} className="text-center">
                    {r.nombre}
                  </Th>
                ))}
                <Th>Permisos efectivos</Th>
              </tr>
            </thead>
            <tbody>
              {listaUsuarios.map((u) => {
                const roles = asignaciones[u.id] ?? [];
                const total = new Set(listaRoles.filter((r) => roles.includes(r.id)).flatMap((r) => r.permisos)).size;
                const activo = u.id === usuario?.id;
                return (
                  <tr key={u.id} className={cn(activo && "bg-info/40")}>
                    <Td>
                      <span className="font-medium">{u.nombre}</span>
                      <div className="text-xs text-muted-foreground">
                        {u.cargo || "—"}
                        {!u.activo && " · desactivado"}
                      </div>
                    </Td>
                    {listaRoles.map((r) => (
                      <Td key={r.id} className="text-center">
                        <input
                          type="checkbox"
                          className="size-4"
                          checked={roles.includes(r.id)}
                          disabled={!puedeEditar}
                          onChange={() => alternar(u.id, r.id)}
                          aria-label={`${r.nombre} para ${u.nombre}`}
                        />
                      </Td>
                    ))}
                    <Td>
                      <Button
                        size="sm"
                        variant={activo ? "default" : "outline"}
                        aria-pressed={activo}
                        onClick={() => setSeleccion(u.id)}
                      >
                        Ver {total}
                      </Button>
                    </Td>
                  </tr>
                );
              })}
            </tbody>
          </Table>
        </Card>

        {usuario && (
          <Card>
            <CardHeader className="mb-3">
              <div>
                <CardTitle>Permisos efectivos de {usuario.nombre}</CardTitle>
                <CardDescription>
                  Roles: {susRoles.map((r) => r.nombre).join(" + ") || "ninguno"} · {efectivos.length} permisos en total
                </CardDescription>
              </div>
            </CardHeader>
            {efectivos.length === 0 && <CardDescription>Sin permisos.</CardDescription>}
            <div className="flex flex-col gap-4">
              {agruparPorModulo(efectivos).map((g) => (
                <div key={g.modulo}>
                  <h3 className="mb-1.5 text-sm font-semibold">{g.modulo}</h3>
                  <ul className="flex flex-col divide-y divide-linea rounded-md border">
                    {g.items.map((p) => (
                      <li key={p.codigo} className="flex flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 text-sm">
                        <span className="flex-1 font-medium">{p.accion}</span>
                        <Mono className="text-muted-foreground">{p.codigo}</Mono>
                        <span className="text-xs text-muted-foreground">
                          viene de <strong className="text-foreground">{p.origen.join(" · ")}</strong>
                        </span>
                      </li>
                    ))}
                  </ul>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>

      <aside aria-labelledby="validaciones-h" className="flex flex-col gap-4">
        <Card>
          <CardTitle id="validaciones-h" className="mb-3">
            Validaciones
          </CardTitle>
          {usuario && susRoles.length === 0 && (
            <Aviso titulo="Sin roles asignados">No podrá entrar al sistema hasta que tenga al menos un rol.</Aviso>
          )}
          {usuario && conflicto && (
            <Aviso titulo="Puede crear y aprobar solicitudes">
              Por la regla de separación de funciones, el sistema no le dejará aprobar una solicitud que él mismo creó.
            </Aviso>
          )}
          {usuario && susRoles.length > 0 && !conflicto && (
            <Aviso tono="ok" titulo="Sin conflictos">
              Sus roles no le permiten aprobar lo que él mismo elabora.
            </Aviso>
          )}
          {cambiados.length > 0 && (
            <p className="mt-3 text-xs text-muted-foreground">
              Hay {cambiados.length} {cambiados.length === 1 ? "usuario" : "usuarios"} con cambios sin guardar.
            </p>
          )}
        </Card>
        <Card>
          <CardTitle className="mb-2">Reglas fijas</CardTitle>
          <ul className="flex list-disc flex-col gap-1.5 pl-5 text-sm text-muted-foreground">
            <li>Nadie aprueba una solicitud que creó.</li>
            <li>Solo Gerencia cambia tarifas y administra usuarios.</li>
            <li>Cada cambio de rol queda en la auditoría con usuario y fecha.</li>
          </ul>
        </Card>
      </aside>
    </div>
  );
}
