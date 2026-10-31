import { useQuery } from "@tanstack/react-query";
import { getRouteApi } from "@tanstack/react-router";
import { api } from "@/api/cliente";
import type { Expediente } from "@/api/tipos";

export const rutaExpediente = getRouteApi("/expedientes/$id");

export function useExpediente(id: string) {
  return useQuery({ queryKey: ["expediente", id], queryFn: () => api.get<Expediente>(`/expedientes/${id}`) });
}

/** Expediente del layout /expedientes/$id; las pantallas hijas lo leen sin volver a pedirlo. */
export function useExpedienteActual() {
  const { id } = rutaExpediente.useParams();
  const consulta = useExpediente(id);
  return consulta.data as Expediente;
}
