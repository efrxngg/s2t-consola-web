import { useQuery } from "@tanstack/react-query";
import { api } from "@/api/cliente";

export type RolRef = { id: number; codigo: string; nombre: string };

export type UsuarioAcceso = {
  id: number;
  nombre: string;
  cedula: string;
  correo: string;
  cargo: string;
  ultimoAcceso: string | null;
  creadoEn: string;
  activo: boolean;
  motivoEstado: string | null;
  roles: RolRef[];
  permisosEfectivos: { codigo: string; modulo: string; accion: string; origen: string[] }[];
  conflictoFunciones: boolean;
};

export type RolAcceso = {
  id: number;
  codigo: string;
  nombre: string;
  descripcion: string;
  permisos: string[];
  usuarios: { id: number; nombre: string }[];
};

export type PermisoCatalogo = {
  codigo: string;
  modulo: string;
  accion: string;
  descripcion: string;
  orden: number;
  // true = lo exige el código; false = creado desde la consola
  sistema: boolean;
  activo: boolean;
  motivoEstado: string | null;
  roles: string[];
};

export type FilaAuditoria = {
  id: number;
  usuarioId: number;
  usuario: string;
  rol: string | null;
  accion: string;
  entidad: string;
  entidadId: string;
  valorAnterior: unknown;
  valorNuevo: unknown;
  fecha: string;
};

export const useUsuarios = () =>
  useQuery({ queryKey: ["accesos", "usuarios"], queryFn: () => api.get<UsuarioAcceso[]>("/accesos/usuarios") });

export const useRoles = () =>
  useQuery({ queryKey: ["accesos", "roles"], queryFn: () => api.get<RolAcceso[]>("/accesos/roles") });

export const usePermisos = () =>
  useQuery({ queryKey: ["accesos", "permisos"], queryFn: () => api.get<PermisoCatalogo[]>("/accesos/permisos") });

/** Agrupa por módulo respetando el orden en que aparecen. */
export function agruparPorModulo<T extends { modulo: string }>(items: T[]): { modulo: string; items: T[] }[] {
  const grupos: { modulo: string; items: T[] }[] = [];
  for (const item of items) {
    const grupo = grupos.find((g) => g.modulo === item.modulo);
    if (grupo) grupo.items.push(item);
    else grupos.push({ modulo: item.modulo, items: [item] });
  }
  return grupos;
}
