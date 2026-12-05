import { useMutation } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando, Dato, Mono } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { cn } from "@/lib/utils";
import { tieneLetras } from "@/lib/validaciones";
import { BotonEstado, DialogoFormulario, EstadoActivo, useAccion } from "../-parametrizacion/comun";
import { agruparPorModulo, type PermisoCatalogo, type RolAcceso, usePermisos, useRoles } from "./tipos";

const errorNombreRol = (nombre: string) =>
  nombre.trim() && !tieneLetras(nombre) ? "El nombre debe contener letras" : undefined;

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
          <Button onClick={() => guardar.mutate()} disabled={!cambiado || !tieneLetras(nombre) || guardar.isPending}>
            {guardar.isPending ? "Guardando…" : "Guardar rol"}
          </Button>
        )}
      </CardHeader>
      {puedeEditar && (
        <div className="mb-5 grid gap-3 md:grid-cols-[240px_1fr]">
          <Campo etiqueta="Nombre" error={errorNombreRol(nombre)}>
            <Input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} />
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
                <label
                  key={p.codigo}
                  className={cn("flex items-start gap-3 px-3 py-2.5 text-sm", !p.activo && "text-muted-foreground")}
                >
                  <input
                    type="checkbox"
                    className="mt-0.5 size-4"
                    checked={marcados.has(p.codigo)}
                    // Un permiso desactivado se puede quitar del rol, pero no marcar.
                    disabled={!puedeEditar || (!p.activo && !marcados.has(p.codigo))}
                    onChange={() => alternar(p.codigo)}
                  />
                  <span className="flex flex-1 flex-col">
                    <span className="font-medium">
                      {p.accion}
                      {!p.activo && (
                        <Badge variant="neutro" className="ml-2">
                          Desactivado: no cuenta
                        </Badge>
                      )}
                    </span>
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
      <Campo etiqueta="Nombre" error={errorNombreRol(nombre)}>
        <Input value={nombre} maxLength={80} onChange={(e) => setNombre(e.target.value)} required />
      </Campo>
      <Campo etiqueta="Descripción">
        <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} />
      </Campo>
      {crear.error && <Aviso tono="no">{mensajeDeError(crear.error)}</Aviso>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={() => alTerminar(null)}>
          Cancelar
        </Button>
        <Button type="submit" disabled={!tieneLetras(nombre) || crear.isPending}>
          Crear rol
        </Button>
      </div>
    </form>
  );
}

// Los dos permisos sin los que nadie podría administrar usuarios ni roles: no se desactivan.
const PROTEGIDOS = ["seguridad.usuarios", "seguridad.roles"];

/** Catálogo de permisos: los del sistema los exige el código; los propios se crean aquí. */
export function PestanaPermisos({ puedeEditar }: { puedeEditar: boolean }) {
  const catalogo = usePermisos();
  const [edicion, setEdicion] = useState<PermisoCatalogo | "nuevo" | null>(null);
  if (catalogo.isLoading) return <Cargando />;
  if (catalogo.error) return <Aviso tono="no">{mensajeDeError(catalogo.error)}</Aviso>;
  const modulos = [...new Set((catalogo.data ?? []).map((p) => p.modulo))];
  return (
    <Card className="p-0">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b p-4">
        <div className="flex flex-col gap-1">
          <CardTitle>Catálogo de permisos</CardTitle>
          <CardDescription>
            Los permisos del sistema son las acciones que la consola controla. Los propios se agregan para funciones
            nuevas. Se asignan a roles, nunca directo a una persona; uno desactivado deja de contar en todos los roles.
          </CardDescription>
        </div>
        {puedeEditar && (
          <Button size="sm" variant="outline" onClick={() => setEdicion("nuevo")}>
            Agregar permiso
          </Button>
        )}
      </div>
      <Table>
        <thead>
          <tr>
            <Th>Código</Th>
            <Th>Módulo</Th>
            <Th>Acción</Th>
            <Th>Descripción</Th>
            <Th>Origen</Th>
            <Th>Roles que lo tienen</Th>
            <Th>Estado</Th>
            {puedeEditar && <Th className="text-right">Acciones</Th>}
          </tr>
        </thead>
        <tbody>
          {catalogo.data?.map((p) => (
            <tr key={p.codigo} className={p.activo ? undefined : "text-muted-foreground"}>
              <Td>
                <Mono>{p.codigo}</Mono>
              </Td>
              <Td>{p.modulo}</Td>
              <Td>{p.accion}</Td>
              <Td className="text-muted-foreground">{p.descripcion}</Td>
              <Td>{p.sistema ? <Badge variant="neutro">Sistema</Badge> : <Badge variant="info">Propio</Badge>}</Td>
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
              <Td>
                <EstadoActivo activo={p.activo} motivo={p.motivoEstado} />
              </Td>
              {puedeEditar && (
                <Td className="text-right whitespace-nowrap">
                  <BotonIcono icono={PencilIcon} etiqueta={`Editar ${p.codigo}`} onClick={() => setEdicion(p)} />
                  {!PROTEGIDOS.includes(p.codigo) && (
                    <BotonEstado
                      ruta={`/accesos/permisos/${p.codigo}/estado`}
                      activo={p.activo}
                      nombre={`el permiso ${p.codigo}`}
                    />
                  )}
                </Td>
              )}
            </tr>
          ))}
        </tbody>
      </Table>
      {edicion && (
        <FormularioPermiso
          permiso={edicion === "nuevo" ? null : edicion}
          modulos={modulos}
          alCerrar={() => setEdicion(null)}
        />
      )}
    </Card>
  );
}

function FormularioPermiso({
  permiso,
  modulos,
  alCerrar,
}: {
  permiso: PermisoCatalogo | null;
  modulos: string[];
  alCerrar: () => void;
}) {
  const [codigo, setCodigo] = useState("");
  const [modulo, setModulo] = useState(permiso?.modulo ?? "");
  const [accion, setAccion] = useState(permiso?.accion ?? "");
  const [descripcion, setDescripcion] = useState(permiso?.descripcion ?? "");
  const guardar = useAccion(() => {
    const datos = { modulo, accion, descripcion };
    return permiso
      ? api.put(`/accesos/permisos/${permiso.codigo}`, datos)
      : api.post("/accesos/permisos", { codigo, ...datos });
  }, alCerrar);
  const completo = (permiso || codigo.trim()) && modulo.trim() && accion.trim() && descripcion.trim();

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={permiso ? `Editar ${permiso.codigo}` : "Agregar permiso"}
      descripcion={
        permiso?.sistema
          ? "Es un permiso del sistema: su código lo usa la consola y no cambia."
          : "El permiso queda disponible para marcarlo en los roles."
      }
      enviando={guardar.enviando}
      error={guardar.error}
      onSubmit={(e) => {
        e.preventDefault();
        if (completo) guardar.ejecutar(undefined);
      }}
    >
      {permiso ? (
        <dl>
          <Dato etiqueta="Código">
            <Mono>{permiso.codigo}</Mono>
          </Dato>
        </dl>
      ) : (
        <Campo etiqueta="Código" ayuda="Módulo y acción en minúsculas, separados por punto. Ej.: flota.exportar">
          <Input value={codigo} onChange={(e) => setCodigo(e.target.value)} className="font-mono" required />
        </Campo>
      )}
      <div className="grid gap-4 sm:grid-cols-2">
        <Campo etiqueta="Módulo">
          <Input value={modulo} onChange={(e) => setModulo(e.target.value)} list="modulos-permiso" required />
          <datalist id="modulos-permiso">
            {modulos.map((m) => (
              <option key={m} value={m} />
            ))}
          </datalist>
        </Campo>
        <Campo etiqueta="Acción">
          <Input value={accion} onChange={(e) => setAccion(e.target.value)} required />
        </Campo>
      </div>
      <Campo etiqueta="Descripción">
        <Textarea value={descripcion} onChange={(e) => setDescripcion(e.target.value)} required />
      </Campo>
    </DialogoFormulario>
  );
}
