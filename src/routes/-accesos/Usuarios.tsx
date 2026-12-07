import { valibotResolver } from "@hookform/resolvers/valibot";
import { useMutation } from "@tanstack/react-query";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo, Cargando } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Textarea } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { correoObligatorio, errorMotivo } from "@/lib/esquemas";
import { fechaHora } from "@/lib/formato";
import { esCedulaEcuatoriana, esClaveValida, esNombrePersona, MENSAJE_CLAVE } from "@/lib/validaciones";
import { type RolAcceso, type UsuarioAcceso, useRoles, useUsuarios } from "./tipos";

const EsquemaUsuario = v.object({
  nombre: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Ingrese el nombre completo"),
    v.maxLength(160, "Máximo 160 caracteres"),
    v.check(esNombrePersona, "Ingrese un nombre válido, sin números"),
  ),
  cedula: v.pipe(
    v.string(),
    v.trim(),
    v.minLength(1, "Ingrese la cédula"),
    v.check(esCedulaEcuatoriana, "Cédula ecuatoriana inválida"),
  ),
  correo: correoObligatorio,
  cargo: v.pipe(v.string(), v.trim()),
  roles: v.array(v.string()),
  clave: v.pipe(v.string(), v.check(esClaveValida, MENSAJE_CLAVE)),
});
type DatosUsuario = v.InferOutput<typeof EsquemaUsuario>;

export function PestanaUsuarios({ puedeEditar }: { puedeEditar: boolean }) {
  const usuarios = useUsuarios();
  const roles = useRoles();
  const [editando, setEditando] = useState<UsuarioAcceso | null>(null);
  const [cambiandoEstado, setCambiandoEstado] = useState<UsuarioAcceso | null>(null);
  const [restableciendo, setRestableciendo] = useState<UsuarioAcceso | null>(null);

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
      <Card className="p-0">
        <div className="border-b p-4">
          <CardTitle>Usuarios</CardTitle>
          <CardDescription>Un usuario desactivado no se borra: queda en la auditoría.</CardDescription>
        </div>
        {usuarios.isLoading && <Cargando />}
        {usuarios.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(usuarios.error)}</Aviso>
          </div>
        )}
        {usuarios.data && (
          <Table>
            <thead>
              <tr>
                <Th>Usuario</Th>
                <Th>Correo</Th>
                <Th>Roles</Th>
                <Th>Estado</Th>
                <Th>Último acceso</Th>
                {puedeEditar && <Th className="text-right">Acciones</Th>}
              </tr>
            </thead>
            <tbody>
              {usuarios.data.map((u) => (
                <tr key={u.id}>
                  <Td>
                    <span className="font-medium">{u.nombre}</span>
                    <div className="text-xs text-muted-foreground">{u.cargo || "—"}</div>
                  </Td>
                  <Td>{u.correo}</Td>
                  <Td>
                    <div className="flex flex-wrap gap-1">
                      {u.roles.length ? (
                        u.roles.map((r) => (
                          <Badge key={r.id} variant="info">
                            {r.nombre}
                          </Badge>
                        ))
                      ) : (
                        <span className="text-xs text-muted-foreground">Sin roles</span>
                      )}
                    </div>
                  </Td>
                  <Td>
                    <Badge variant={u.activo ? "ok" : "neutro"}>{u.activo ? "Activo" : "Desactivado"}</Badge>
                    {!u.activo && u.motivoEstado && (
                      <div className="mt-1 text-xs text-muted-foreground">{u.motivoEstado}</div>
                    )}
                  </Td>
                  <Td className="whitespace-nowrap">{fechaHora(u.ultimoAcceso)}</Td>
                  {puedeEditar && (
                    <Td>
                      <div className="flex gap-1">
                        <Button size="sm" variant="outline" onClick={() => setEditando(u)}>
                          Editar
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setRestableciendo(u)}>
                          Restablecer contraseña
                        </Button>
                        <Button size="sm" variant="ghost" onClick={() => setCambiandoEstado(u)}>
                          {u.activo ? "Desactivar" : "Activar"}
                        </Button>
                      </div>
                    </Td>
                  )}
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      {puedeEditar && <NuevoUsuario roles={roles.data ?? []} />}

      <Dialog open={editando != null} onOpenChange={(abierto) => !abierto && setEditando(null)}>
        <DialogContent>
          <DialogTitle>Editar usuario</DialogTitle>
          <DialogDescription>Los roles se cambian en la pestaña Asignación.</DialogDescription>
          {editando && <EditarUsuario usuario={editando} alTerminar={() => setEditando(null)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={restableciendo != null} onOpenChange={(abierto) => !abierto && setRestableciendo(null)}>
        <DialogContent>
          <DialogTitle>Restablecer la contraseña de {restableciendo?.nombre}</DialogTitle>
          <DialogDescription>
            Escriba una contraseña temporal y entréguela a la persona. Sus sesiones abiertas se cierran.
          </DialogDescription>
          {restableciendo && <RestablecerClave usuario={restableciendo} alTerminar={() => setRestableciendo(null)} />}
        </DialogContent>
      </Dialog>

      <Dialog open={cambiandoEstado != null} onOpenChange={(abierto) => !abierto && setCambiandoEstado(null)}>
        <DialogContent>
          <DialogTitle>
            {cambiandoEstado?.activo ? "Desactivar" : "Activar"} a {cambiandoEstado?.nombre}
          </DialogTitle>
          <DialogDescription>
            {cambiandoEstado?.activo
              ? "No podrá entrar al sistema. No se borra: queda en la auditoría."
              : "Volverá a poder entrar con sus roles."}
          </DialogDescription>
          {cambiandoEstado && <CambiarEstado usuario={cambiandoEstado} alTerminar={() => setCambiandoEstado(null)} />}
        </DialogContent>
      </Dialog>
    </div>
  );
}

function NuevoUsuario({ roles }: { roles: RolAcceso[] }) {
  const [creado, setCreado] = useState<string | null>(null);
  const form = useForm<DatosUsuario>({
    resolver: valibotResolver(EsquemaUsuario),
    criteriaMode: "all",
    defaultValues: { nombre: "", cedula: "", correo: "", cargo: "", roles: [], clave: "" },
  });
  const crear = useMutation({
    mutationFn: (d: DatosUsuario) => api.post<UsuarioAcceso>("/accesos/usuarios", { ...d, roles: d.roles.map(Number) }),
    onSuccess: (u) => {
      setCreado(u.nombre);
      form.reset();
    },
  });
  const e = form.formState.errors;

  return (
    <Card>
      <CardHeader className="mb-3">
        <CardTitle>Nuevo usuario</CardTitle>
      </CardHeader>
      <form className="flex flex-col gap-3" onSubmit={form.handleSubmit((d) => crear.mutate(d))} noValidate>
        <Campo etiqueta="Nombre completo" error={e.nombre?.message}>
          <Input {...form.register("nombre")} aria-invalid={!!e.nombre} />
        </Campo>
        <Campo etiqueta="Cédula" error={e.cedula?.message}>
          <Input {...form.register("cedula")} aria-invalid={!!e.cedula} inputMode="numeric" maxLength={10} />
        </Campo>
        <Campo etiqueta="Correo" error={e.correo?.message}>
          <Input
            type="email"
            placeholder="usuario@transbolivariana.ec"
            {...form.register("correo")}
            aria-invalid={!!e.correo}
          />
        </Campo>
        <Campo etiqueta="Cargo">
          <Input {...form.register("cargo")} />
        </Campo>
        <fieldset className="flex flex-col gap-1.5">
          <legend className="mb-1 text-[13px] font-medium text-muted-foreground">Roles</legend>
          {roles.map((r) => (
            <label key={r.id} className="flex items-center gap-2 text-sm">
              <input type="checkbox" value={String(r.id)} {...form.register("roles")} className="size-4" />
              {r.nombre}
            </label>
          ))}
        </fieldset>
        <Campo etiqueta="Contraseña temporal" error={e.clave?.message} ayuda="Se la entrega a la persona.">
          <Input type="password" autoComplete="new-password" {...form.register("clave")} aria-invalid={!!e.clave} />
        </Campo>
        {crear.error && <Aviso tono="no">{mensajeDeError(crear.error)}</Aviso>}
        {creado && !crear.error && <Aviso tono="ok">Se creó el usuario {creado}.</Aviso>}
        <Button type="submit" disabled={crear.isPending}>
          {crear.isPending ? "Creando…" : "Crear usuario"}
        </Button>
      </form>
    </Card>
  );
}

const EsquemaEdicion = v.omit(EsquemaUsuario, ["roles", "clave"]);
type DatosEdicion = v.InferOutput<typeof EsquemaEdicion>;

function EditarUsuario({ usuario, alTerminar }: { usuario: UsuarioAcceso; alTerminar: () => void }) {
  const form = useForm<DatosEdicion>({
    resolver: valibotResolver(EsquemaEdicion),
    criteriaMode: "all",
    defaultValues: { nombre: usuario.nombre, cedula: usuario.cedula, correo: usuario.correo, cargo: usuario.cargo },
  });
  const guardar = useMutation({
    mutationFn: (d: DatosEdicion) => api.put<UsuarioAcceso>(`/accesos/usuarios/${usuario.id}`, d),
    onSuccess: alTerminar,
  });
  const e = form.formState.errors;
  return (
    <form className="mt-4 flex flex-col gap-3" onSubmit={form.handleSubmit((d) => guardar.mutate(d))} noValidate>
      <Campo etiqueta="Nombre completo" error={e.nombre?.message}>
        <Input {...form.register("nombre")} aria-invalid={!!e.nombre} />
      </Campo>
      <Campo etiqueta="Cédula" error={e.cedula?.message}>
        <Input {...form.register("cedula")} aria-invalid={!!e.cedula} inputMode="numeric" maxLength={10} />
      </Campo>
      <Campo etiqueta="Correo" error={e.correo?.message}>
        <Input type="email" {...form.register("correo")} aria-invalid={!!e.correo} />
      </Campo>
      <Campo etiqueta="Cargo">
        <Input {...form.register("cargo")} />
      </Campo>
      {guardar.error && <Aviso tono="no">{mensajeDeError(guardar.error)}</Aviso>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={alTerminar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={guardar.isPending}>
          Guardar cambios
        </Button>
      </div>
    </form>
  );
}

function CambiarEstado({ usuario, alTerminar }: { usuario: UsuarioAcceso; alTerminar: () => void }) {
  const [motivo, setMotivo] = useState("");
  const cambiar = useMutation({
    mutationFn: () =>
      api.post(`/accesos/usuarios/${usuario.id}/estado`, { activo: !usuario.activo, motivo: motivo.trim() }),
    onSuccess: alTerminar,
  });
  return (
    <form
      className="mt-4 flex flex-col gap-3"
      onSubmit={(ev) => {
        ev.preventDefault();
        cambiar.mutate();
      }}
    >
      <Campo etiqueta="Motivo" error={errorMotivo(motivo)}>
        <Textarea value={motivo} onChange={(ev) => setMotivo(ev.target.value)} required />
      </Campo>
      {cambiar.error && <Aviso tono="no">{mensajeDeError(cambiar.error)}</Aviso>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={alTerminar}>
          Cancelar
        </Button>
        <Button
          type="submit"
          variant={usuario.activo ? "destructive" : "default"}
          disabled={!!errorMotivo(motivo) || cambiar.isPending}
        >
          {usuario.activo ? "Desactivar" : "Activar"}
        </Button>
      </div>
    </form>
  );
}

const EsquemaClave = v.object({ clave: v.pipe(v.string(), v.check(esClaveValida, MENSAJE_CLAVE)) });

function RestablecerClave({ usuario, alTerminar }: { usuario: UsuarioAcceso; alTerminar: () => void }) {
  const form = useForm<v.InferOutput<typeof EsquemaClave>>({
    resolver: valibotResolver(EsquemaClave),
    criteriaMode: "all",
    defaultValues: { clave: "" },
  });
  const restablecer = useMutation({
    mutationFn: (d: v.InferOutput<typeof EsquemaClave>) => api.put(`/accesos/usuarios/${usuario.id}/clave`, d),
    onSuccess: alTerminar,
  });
  const e = form.formState.errors;
  return (
    <form className="mt-4 flex flex-col gap-3" onSubmit={form.handleSubmit((d) => restablecer.mutate(d))} noValidate>
      <Campo etiqueta="Contraseña temporal" error={e.clave?.message}>
        <Input type="password" autoComplete="new-password" {...form.register("clave")} aria-invalid={!!e.clave} />
      </Campo>
      {restablecer.error && <Aviso tono="no">{mensajeDeError(restablecer.error)}</Aviso>}
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={alTerminar}>
          Cancelar
        </Button>
        <Button type="submit" disabled={restablecer.isPending}>
          Restablecer
        </Button>
      </div>
    </form>
  );
}
