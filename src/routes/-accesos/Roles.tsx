import { useMutation } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { agruparPorModulo, type PermisoCatalogo, type RolAcceso, usePermisos, useRoles } from "./tipos";

export function PestanaRoles({ puedeEditar }: { puedeEditar: boolean }) {
  const roles = useRoles();
  const catalogo = usePermisos();
  const [seleccion, setSeleccion] = useState<number | null>(null);
  const [nuevo, setNuevo] = useState(false);
  const rol = roles.data?.find((r) => r.id === seleccion) ?? roles.data?.[0];

  if (roles.isLoading || catalogo.isLoading) return <Cargando />;
  if (roles.error) return <Aviso tono="no">{mensajeDeError(roles.error)}</Aviso>;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[320px_minmax(0,1fr)]">
      <section aria-labelledby="roles-h" className="flex flex-col gap-2">
        <h2 id="roles-h" className="text-base font-semibold">
          Roles
        </h2>
        {roles.data?.map((r) => {
          const activo = r.id === rol?.id;
          return (
            <button
              key={r.id}
              type="button"
              aria-pressed={activo}
              onClick={() => setSeleccion(r.id)}
              className={cn(
                "flex flex-col items-start gap-1 rounded-md border bg-card p-3 text-left hover:border-primary",
                activo && "border-primary ring-2 ring-primary/15",
              )}
            >
              <span className="font-medium">{r.nombre}</span>
              <span className="text-xs text-muted-foreground">{r.descripcion}</span>
              <span className="text-xs text-muted-foreground">
                {r.usuarios.length} usuarios · {r.permisos.length} permisos
              </span>
            </button>
          );
        })}
        {puedeEditar && (
          <Button variant="outline" onClick={() => setNuevo(true)}>
            Nuevo rol
          </Button>
        )}
      </section>

      {rol && catalogo.data && <EditorRol key={rol.id} rol={rol} catalogo={catalogo.data} puedeEditar={puedeEditar} />}

      <Dialog open={nuevo} onOpenChange={setNuevo}>
        <DialogContent>
          <DialogTitle>Nuevo rol</DialogTitle>
          <DialogDescription>Los permisos se marcan después de crearlo.</DialogDescription>
          <NuevoRol
            alTerminar={(id) => {
              setNuevo(false);
              if (id) setSeleccion(id);
            }}
          />
        </DialogContent>
      </Dialog>
    </div>
  );
}

function EditorRol({
  rol,
  catalogo,
  puedeEditar,
}: {
  rol: RolAcceso;
  catalogo: PermisoCatalogo[];
  puedeEditar: boolean;
}) {
  const [marcados, setMarcados] = useState(new Set(rol.permisos));
  const [nombre, setNombre] = useState(rol.nombre);
  const [descripcion, setDescripcion] = useState(rol.descripcion);
  useEffect(() => {
    setMarcados(new Set(rol.permisos));
    setNombre(rol.nombre);
    setDescripcion(rol.descripcion);
  }, [rol]);

  const guardar = useMutation({
    mutationFn: () =>
      api.put(`/accesos/roles/${rol.id}`, {
        nombre,
        descripcion,
        permisos: catalogo.filter((p) => marcados.has(p.codigo)).map((p) => p.codigo),
      }),
  });
  const cambiado =
    nombre !== rol.nombre ||
    descripcion !== rol.descripcion ||
    marcados.size !== rol.permisos.length ||
    rol.permisos.some((p) => !marcados.has(p));

  const alternar = (codigo: string) =>
    setMarcados((actual) => {
      const siguiente = new Set(actual);
      if (siguiente.has(codigo)) siguiente.delete(codigo);
      else siguiente.add(codigo);
      return siguiente;
    });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Permisos del rol {rol.nombre}</CardTitle>
          <CardDescription>
            Usuarios con este rol: {rol.usuarios.map((u) => u.nombre).join(", ") || "ninguno"}
          </CardDescription>
        </div>
        {puedeEditar && (
          <Button onClick={() => guardar.mutate()} disabled={!cambiado || !nombre.trim() || guardar.isPending}>
            {guardar.isPending ? "Guardando…" : "Guardar rol"}
          </Button>
        )}
      </CardHeader>
      {puedeEditar && (
        <div className="mb-5 grid gap-3 md:grid-cols-[240px_1fr]">
          <Campo etiqueta="Nombre">
            <Input value={nombre} onChange={(e) => setNombre(e.target.value)} />
          </Campo>
          <Campo etiqueta="Descripción">
            <Input value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
          </Campo>
        </div>
      )}
      {guardar.error && (
        <Aviso tono="no" className="mb-4">
          {mensajeDeError(guardar.error)}
        </Aviso>
      )}
      {guardar.isSuccess && !cambiado && (
        <Aviso tono="ok" className="mb-4">
          Rol guardado. El cambio queda en la auditoría.
        </Aviso>
      )}
      <div className="flex flex-col gap-5">
        {agruparPorModulo(catalogo).map((g) => (
          <fieldset key={g.modulo}>
            <legend className="mb-2 text-sm font-semibold">{g.modulo}</legend>
            <div className="flex flex-col divide-y divide-linea rounded-md border">
              {g.items.map((p) => (
                <label key={p.codigo} className="flex items-start gap-3 px-3 py-2.5 text-sm">
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4"
                    checked={marcados.has(p.codigo)}
                    disabled={!puedeEditar}
                    onChange={() => alternar(p.codigo)}
                  />
                  <span className="flex flex-1 flex-col">
                    <span className="font-medium">{p.accion}</span>
                    <span className="text-xs text-muted-foreground">{p.descripcion}</span>
                  </span>
                  <Mono className="text-muted-foreground">{p.codigo}</Mono>
                </label>
              ))}
            </div>
          </fieldset>
        ))}
      </div>
    </Card>
  );
}

function NuevoRol({ alTerminar }: { alTerminar: (id: number | null) => void }) {
  const [nombre, setNombre] = useState("");
  const [descripcion, setDescripcion] = useState("");
  const crear = useMutation({
    mutationFn: () => api.post<RolAcceso>("/accesos/roles", { nombre, descripcion, permisos: [] }),
    onSuccess: (r) => alTerminar(r.id),
  });
  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        crear.mutate();
      }}
    >
      <Campo etiqueta="Nombre">
        <Input value={nombre} onChange={(e) => setNombre(e.target.value)} required />
      </Campo>
      <Campo etiqueta="Descripción">
        <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      </Campo>
      {crear.error && <Aviso tono="no">{mensajeDeError(crear.error)}</Aviso>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => alTerminar(null)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!nombre.trim() || crear.isPending}>
          Crear rol
        </Button>
      </div>
    </form>
  );
}

export function PestanaPermisos() {
  const catalogo = usePermisos();
  if (catalogo.isLoading) return <Cargando />;
  if (catalogo.error) return <Aviso tono="no">{mensajeDeError(catalogo.error)}</Aviso>;
  return (
    <Card className="p-0">
      <div className="border-b p-4">
        <CardTitle>Catálogo de permisos</CardTitle>
        <CardDescription>
          Los permisos los define el sistema, uno por acción en cada pantalla. Se asignan a roles, nunca directo a una
          persona.
        </CardDescription>
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Código</Th>
            <Th>Módulo</Th>
            <Th>Acción</Th>
            <Th>Descripción</Th>
            <Th>Roles que lo tienen</Th>
          </tr>
        </thead>
        <tbody>
          {catalogo.data?.map((p) => (
            <tr key={p.codigo}>
              <Td>
                <Mono>{p.codigo}</Mono>
              </Td>
              <Td>{p.modulo}</Td>
              <Td>{p.accion}</Td>
              <Td className="text-muted-foreground">{p.descripcion}</Td>
              <Td>
                <div className="flex flex-wrap gap-1">
                  {p.roles.length ? (
                    p.roles.map((r) => (
                      <Badge key={r} variant="info">
                        {r}
                      </Badge>
                    ))
                  ) : (
                    <span className="text-xs text-muted-foreground">Ninguno</span>
                  )}
                </div>
              </Td>
            </tr>
          ))}
        </tbody>
      </Table>
    </Card>
  );
}
