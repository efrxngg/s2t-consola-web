import { useQuery, useQueryClient } from "@tanstack/react-query";
import { api, cerrarSesion, haySesion, iniciarSesion } from "@/api/cliente";
import type { Sesion } from "@/api/tipos";

export function useSesion() {
  const consulta = useQuery({
    queryKey: ["sesion"],
    queryFn: () => api.get<Sesion>("/sesion"),
    enabled: haySesion(),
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

/** Inicia sesión con correo y contraseña (y el rol, si el usuario tiene varios). */
export function useIniciarSesion() {
  const qc = useQueryClient();
  return async (correo: string, clave: string, rol?: string) => {
    await iniciarSesion(correo, clave, rol);
    qc.clear();
  };
}

/** Cierra la sesión y descarta lo que había en memoria. */
export function useCerrarSesion() {
  const qc = useQueryClient();
  return async () => {
    await cerrarSesion();
    qc.clear();
  };
}
