import { valibotResolver } from "@hookform/resolvers/valibot";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { Aviso } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input, Label, Select } from "@/components/ui/input";
import { useIniciarSesion } from "@/hooks/sesion";
import { correoObligatorio } from "@/lib/esquemas";

export const Route = createFileRoute("/ingreso")({
  validateSearch: v.object({ volver: v.optional(v.string()) }),
  component: Ingreso,
});

const Esquema = v.object({
  correo: v.pipe(v.string(), v.trim(), v.minLength(1, "Ingrese su correo electrónico"), correoObligatorio),
  clave: v.pipe(v.string(), v.minLength(1, "Ingrese su contraseña")),
  rol: v.string(),
});
type Datos = v.InferOutput<typeof Esquema>;

type RolDelUsuario = { codigo: string; nombre: string };

const SECCIONES = [
  { titulo: "Solicitudes y clientes", detalle: "Organiza cada nueva operación." },
  { titulo: "Carga y flota", detalle: "Consulta vehículos y choferes." },
  { titulo: "Configuración y control", detalle: "Centraliza parámetros y auditoría." },
];

/**
 * Inicio de sesión con OAuth 2.0: correo y contraseña contra /oauth/token. Si el usuario tiene
 * varios roles, el servidor pide elegir uno y se muestra la lista debajo de la contraseña.
 */
function Ingreso() {
  const { volver } = Route.useSearch();
  const navigate = useNavigate();
  const iniciar = useIniciarSesion();
  const [mostrar, setMostrar] = useState(false);
  const [olvido, setOlvido] = useState(false);
  const [roles, setRoles] = useState<RolDelUsuario[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const form = useForm<Datos>({
    resolver: valibotResolver(Esquema),
    criteriaMode: "all",
    defaultValues: { correo: "", clave: "", rol: "" },
  });
  const e = form.formState.errors;

  async function entrar(d: Datos) {
    setError(null);
    if (roles && !d.rol) {
      form.setError("rol", { message: "Elija el rol con el que entra" });
      return;
    }
    try {
      await iniciar(d.correo, d.clave, roles ? d.rol : undefined);
      navigate({ to: volver?.startsWith("/") && !volver.startsWith("/ingreso") ? volver : "/" });
    } catch (err) {
      if (err instanceof ErrorApi && err.codigo === "ROL_REQUERIDO") {
        setRoles((err.detalle as { roles: RolDelUsuario[] }).roles);
        return;
      }
      setError(mensajeDeError(err));
    }
  }

  return (
    <div className="flex min-h-screen flex-col bg-background">
      <header className="flex h-[50px] shrink-0 items-center justify-between bg-primary px-8 text-primary-foreground">
        <div className="flex items-center gap-3">
          <span aria-hidden className="block h-[18px] w-[5px] bg-accent" />
          <span className="font-semibold tracking-wide">SCRUM2TRANS</span>
          <span className="text-sm text-white/60">Transporte</span>
        </div>
        <span className="hidden text-sm text-white/60 sm:block">Sistema de gestión de transporte</span>
      </header>

      <div className="grid flex-1 md:grid-cols-[2fr_3fr]">
        <aside className="hidden flex-col justify-between bg-primary px-12 py-14 text-primary-foreground md:flex">
          <div>
            <span aria-hidden className="mb-6 block h-0.5 w-16 bg-accent" />
            <p className="mb-5 text-[11px] font-semibold uppercase tracking-wider text-accent">Gestión de transporte</p>
            <h2 className="text-[32px] font-bold leading-tight tracking-tight">
              Tu operación,
              <br />
              en un solo lugar.
            </h2>
            <p className="mt-6 max-w-sm text-[15px] leading-relaxed text-white/75">
              Gestiona solicitudes, clientes y flota desde un mismo espacio de trabajo.
            </p>
            <ol className="mt-12 flex flex-col gap-6">
              {SECCIONES.map((s, i) => (
                <li key={s.titulo} className="flex gap-6">
                  <span aria-hidden className="w-5 pt-0.5 text-xs font-semibold text-accent">
                    {String(i + 1).padStart(2, "0")}
                  </span>
                  <div>
                    <p className="text-[15px] font-semibold">{s.titulo}</p>
                    <p className="mt-0.5 text-[13px] text-white/60">{s.detalle}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
          <p className="text-xs text-white/60">SCRUM2TRANS · Transporte</p>
        </aside>

        <main className="flex flex-col items-center justify-center gap-6 px-6 py-12">
          <div className="w-full max-w-[345px] rounded-lg border bg-card p-6 shadow-sm">
            <h1 className="text-2xl font-bold tracking-tight">Iniciar sesión</h1>
            <p className="mt-1 text-sm text-muted-foreground">Ingresa tus credenciales para continuar.</p>

            <form className="mt-6 flex flex-col gap-4" onSubmit={form.handleSubmit(entrar)} noValidate>
              <div className="flex flex-col gap-1.5">
                <Label htmlFor="correo" className="font-semibold text-foreground">
                  Correo electrónico
                </Label>
                <Input
                  id="correo"
                  type="email"
                  autoComplete="username"
                  placeholder="nombre@empresa.com"
                  aria-invalid={!!e.correo}
                  {...form.register("correo", {
                    onChange: () => {
                      setRoles(null);
                      setError(null);
                    },
                  })}
                />
                {e.correo && (
                  <span role="alert" className="text-xs text-destructive">
                    {e.correo.message}
                  </span>
                )}
              </div>

              <div className="flex flex-col gap-1.5">
                <Label htmlFor="clave" className="font-semibold text-foreground">
                  Contraseña
                </Label>
                <div className="relative">
                  <Input
                    id="clave"
                    type={mostrar ? "text" : "password"}
                    autoComplete="current-password"
                    placeholder="Ingresa tu contraseña"
                    className="pr-20"
                    aria-invalid={!!e.clave}
                    {...form.register("clave", { onChange: () => setError(null) })}
                  />
                  <button
                    type="button"
                    aria-pressed={mostrar}
                    aria-controls="clave"
                    onClick={() => setMostrar((m) => !m)}
                    className="absolute inset-y-0 right-3 text-xs font-semibold text-[#1f4e73] hover:underline"
                  >
                    {mostrar ? "Ocultar" : "Mostrar"}
                  </button>
                </div>
                {e.clave && (
                  <span role="alert" className="text-xs text-destructive">
                    {e.clave.message}
                  </span>
                )}
              </div>

              {roles && (
                <div className="flex flex-col gap-1.5">
                  <Label htmlFor="rol" className="font-semibold text-foreground">
                    Rol con el que entra
                  </Label>
                  <Select id="rol" aria-invalid={!!e.rol} {...form.register("rol")}>
                    <option value="">Elija un rol</option>
                    {roles.map((r) => (
                      <option key={r.codigo} value={r.codigo}>
                        {r.nombre}
                      </option>
                    ))}
                  </Select>
                  {e.rol ? (
                    <span role="alert" className="text-xs text-destructive">
                      {e.rol.message}
                    </span>
                  ) : (
                    <span className="text-xs text-muted-foreground">Su usuario tiene varios roles.</span>
                  )}
                </div>
              )}

              <div className="flex justify-end">
                <button
                  type="button"
                  aria-expanded={olvido}
                  onClick={() => setOlvido((o) => !o)}
                  className="text-[13px] font-semibold text-[#1f4e73] hover:underline"
                >
                  ¿Olvidaste tu contraseña?
                </button>
              </div>
              {olvido && (
                <Aviso tono="info">
                  La contraseña la restablece un administrador del sistema. Pídele que la cambie y vuelve a ingresar.
                </Aviso>
              )}

              {error && <Aviso tono="no">{error}</Aviso>}

              <Button type="submit" size="lg" disabled={form.formState.isSubmitting} className="w-full">
                {form.formState.isSubmitting ? "Ingresando…" : "Iniciar sesión"}
              </Button>
            </form>

            <p className="mt-5 border-t pt-5 text-center text-[13px] text-muted-foreground">
              ¿Necesitas acceso? Contacta al administrador.
            </p>
          </div>
          <p className="text-[13px] text-muted-foreground">Acceso exclusivo para usuarios autorizados.</p>
        </main>
      </div>
    </div>
  );
}
