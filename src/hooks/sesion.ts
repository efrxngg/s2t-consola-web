import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, guardarIngreso, type Ingreso, ingresoGuardado } from "@/api/cliente";
import type { Sesion, UsuarioIngreso } from "@/api/tipos";

export function useSesion() {
  const ingreso = ingresoGuardado();
  const consulta = useQuery({
    queryKey: ["sesion", ingreso?.usuarioId, ingreso?.rol],
    queryFn: () => api.get<Sesion>("/sesion"),
    enabled: ingreso != null,
    staleTime: 60_000,
  });
  const permisos = new Set(consulta.data?.permisos ?? []);
  return {
    sesion: consulta.data ?? null,
    cargando: consulta.isLoading,
    error: consulta.error,
    /** Basta con tener uno de los permisos. */
    puede: (...codigos: string[]) => codigos.some((c) => permisos.has(c)),
  };
}

export function useUsuariosDeIngreso() {
  return useQuery({ queryKey: ["ingreso", "usuarios"], queryFn: () => api.get<UsuarioIngreso[]>("/ingreso/usuarios") });
}

/** Entra como el usuario y rol elegidos (seguridad simulada) o sale si recibe null. */
export function useCambiarIngreso() {
  const qc = useQueryClient();
  return async (ingreso: Ingreso | null) => {
    guardarIngreso(ingreso);
    qc.clear();
    if (ingreso) await api.post<Sesion>("/ingreso");
  };
}
