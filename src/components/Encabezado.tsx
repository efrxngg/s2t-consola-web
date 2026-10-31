import { Link, useNavigate } from "@tanstack/react-router";
import { LogOutIcon } from "lucide-react";
import { useCambiarIngreso, useSesion } from "@/hooks/sesion";

const enlace =
  "rounded px-3 py-2 text-sm text-white/75 hover:bg-white/10 hover:text-white data-[status=active]:bg-white/10 data-[status=active]:text-white";

export function Encabezado() {
  const { sesion, puede } = useSesion();
  const cambiar = useCambiarIngreso();
  const navigate = useNavigate();

  return (
    <header className="bg-primary text-primary-foreground">
      <div className="mx-auto flex max-w-[1400px] flex-wrap items-center gap-x-6 gap-y-2 px-6 py-3">
        <Link to="/" className="flex items-center gap-2.5 text-white">
          <span aria-hidden className="block h-5 w-2 bg-accent" />
          <span className="font-semibold tracking-wide">SCRUM2TRANS</span>
          <span className="text-sm text-white/60">Transporte</span>
        </Link>
        <nav aria-label="Principal" className="flex flex-1 flex-wrap gap-1">
          {puede("tablero.ver_propio", "tablero.ver_todo") && (
            <Link to="/" className={enlace} activeOptions={{ exact: true }}>
              Tablero
            </Link>
          )}
          {puede("solicitud.crear") && (
            <Link to="/solicitudes/nueva" className={enlace}>
              Nueva solicitud
            </Link>
          )}
          {puede("solicitud.ver") && (
            <Link to="/clientes" className={enlace}>
              Clientes
            </Link>
          )}
          {puede("param.rutas.ver", "param.tarifas.ver", "param.operacion.ver") && (
            <Link to="/parametrizacion" className={enlace}>
              Parametrización
            </Link>
          )}
          {puede("seguridad.usuarios", "seguridad.roles") && (
            <Link to="/accesos" className={enlace}>
              Usuarios y roles
            </Link>
          )}
        </nav>
        {sesion && (
          <div className="flex items-center gap-3 text-sm">
            <div className="flex flex-col items-end leading-tight">
              <span className="font-medium">{sesion.usuario.nombre}</span>
              <span className="text-xs text-white/60">{sesion.rol.nombre}</span>
            </div>
            <button
              type="button"
              className="flex items-center gap-1.5 rounded px-2 py-1.5 text-white/75 hover:bg-white/10 hover:text-white"
              onClick={async () => {
                await cambiar(null);
                navigate({ to: "/ingreso" });
              }}
            >
              <LogOutIcon className="size-4" aria-hidden />
              Cambiar usuario
            </button>
          </div>
        )}
      </div>
    </header>
  );
}
