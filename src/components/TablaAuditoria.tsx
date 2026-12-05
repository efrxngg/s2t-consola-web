import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { fechaHora } from "@/lib/formato";
import { cn } from "@/lib/utils";

export type Dominio = "PARAMETROS" | "EXPEDIENTES";

/** Un cambio auditado: el registro antes y después, en JSON (antes es null en un alta). */
export type FilaAuditoria = {
  id: number;
  dominio: Dominio;
  usuarioId: number;
  usuario: string;
  rol: string | null;
  accion: string;
  entidad: string;
  entidadId: string;
  antes: unknown;
  despues: unknown;
  fecha: string;
};

export const ENTIDADES: Record<string, string> = {
  localidad: "Localidad",
  ruta: "Ruta",
  tarifa: "Tarifa",
  impuesto: "IVA",
  clase_carga: "Clase de carga",
  tipo_vehiculo: "Tipo de vehículo",
  transportista: "Transportista",
  unidad: "Unidad",
  chofer: "Chofer",
  tipo_documento: "Tipo de documento",
  regla_chofer: "Regla de chofer",
  documento: "Documento",
  usuario: "Usuario",
  rol: "Rol",
  permiso: "Permiso",
  cliente: "Cliente",
  expediente: "Expediente",
};

const DOMINIOS: Record<Dominio, string> = { PARAMETROS: "Parámetros", EXPEDIENTES: "Expedientes" };

/** «tipoVehiculoId» → «Tipo vehiculo id»: el nombre del campo tal como se guardó, legible. */
const nombreCampo = (campo: string) => {
  const texto = campo
    .replace(/([a-z0-9])([A-Z])/g, "$1 $2")
    .replace(/_/g, " ")
    .toLowerCase();
  return texto.charAt(0).toUpperCase() + texto.slice(1);
};

/** «ruta.editar» → «Editar»; la entidad ya va en su propia columna. */
const nombreAccion = (accion: string) => {
  const verbo = accion.split(".").at(-1) ?? accion;
  return (verbo.charAt(0).toUpperCase() + verbo.slice(1)).replace(/_/g, " ");
};

const texto = (v: unknown) => (v == null || v === "" ? "—" : typeof v === "object" ? JSON.stringify(v) : String(v));

type Diferencia = { campo: string; antes: unknown; despues: unknown; cambio: boolean };

/** Campo por campo, con lo que cambió primero. Si antes o después no son objetos, una sola fila. */
export function diferencias(antes: unknown, despues: unknown): Diferencia[] {
  const esObjeto = (x: unknown): x is Record<string, unknown> =>
    x != null && typeof x === "object" && !Array.isArray(x);
  if (!esObjeto(antes) && !esObjeto(despues)) {
    return [{ campo: "valor", antes, despues, cambio: texto(antes) !== texto(despues) }];
  }
  const a = esObjeto(antes) ? antes : {};
  const d = esObjeto(despues) ? despues : {};
  const campos = [...new Set([...Object.keys(a), ...Object.keys(d)])];
  const filas = campos.map((campo) => ({
    campo,
    antes: a[campo],
    despues: d[campo],
    cambio: texto(a[campo]) !== texto(d[campo]),
  }));
  return [...filas.filter((f) => f.cambio), ...filas.filter((f) => !f.cambio)];
}

/**
 * Historial de cambios de un dominio. ruta es la consulta del BFF; entidades, las que se
 * ofrecen para filtrar. Con conDominio se muestra y filtra el dominio de cada cambio.
 */
export function TablaAuditoria({
  ruta,
  titulo,
  descripcion,
  entidades,
  usuarios,
  conDominio = false,
}: {
  ruta: string;
  titulo: string;
  descripcion: string;
  entidades: string[];
  usuarios?: { id: number; nombre: string }[];
  conDominio?: boolean;
}) {
  const [dominio, setDominio] = useState("");
  const [entidad, setEntidad] = useState("");
  const [usuarioId, setUsuarioId] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [detalle, setDetalle] = useState<FilaAuditoria | null>(null);

  const params = new URLSearchParams();
  for (const [k, v] of Object.entries({ dominio, entidad, usuarioId, desde, hasta })) if (v) params.set(k, v);
  const errorRango = desde && hasta && desde > hasta ? "«Desde» no puede ser posterior a «Hasta»" : undefined;
  const consulta = useQuery({
    queryKey: ["auditoria", ruta, params.toString()],
    enabled: !errorRango,
    queryFn: () => api.get<FilaAuditoria[]>(`${ruta}${params.size ? `?${params}` : ""}`),
    placeholderData: (previo) => previo,
  });

  return (
    <Card className="p-0">
      <div className="border-b p-4">
        <CardTitle>{titulo}</CardTitle>
        <CardDescription>{descripcion}</CardDescription>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {conDominio && (
            <Campo etiqueta="Dominio">
              <Select value={dominio} onChange={(e) => setDominio(e.target.value)}>
                <option value="">Todos</option>
                {Object.entries(DOMINIOS).map(([k, t]) => (
                  <option key={k} value={k}>
                    {t}
                  </option>
                ))}
              </Select>
            </Campo>
          )}
          <Campo etiqueta="Registro">
            <Select value={entidad} onChange={(e) => setEntidad(e.target.value)}>
              <option value="">Todos</option>
              {entidades.map((e) => (
                <option key={e} value={e}>
                  {ENTIDADES[e] ?? e}
                </option>
              ))}
            </Select>
          </Campo>
          {usuarios && (
            <Campo etiqueta="Usuario">
              <Select value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)}>
                <option value="">Todos</option>
                {usuarios.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.nombre}
                  </option>
                ))}
              </Select>
            </Campo>
          )}
          <Campo etiqueta="Desde">
            <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
          </Campo>
          <Campo etiqueta="Hasta" error={errorRango}>
            <Input
              type="date"
              value={hasta}
              min={desde || undefined}
              onChange={(e) => setHasta(e.target.value)}
              aria-invalid={!!errorRango}
            />
          </Campo>
        </div>
      </div>
      {consulta.isLoading && <Cargando />}
      {consulta.error && (
        <div className="p-4">
          <Aviso tono="no">{mensajeDeError(consulta.error)}</Aviso>
        </div>
      )}
      {consulta.data && consulta.data.length === 0 && (
        <p className="px-4 py-12 text-center text-sm text-muted-foreground">Ningún cambio coincide con los filtros.</p>
      )}
      {consulta.data && consulta.data.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Fecha</Th>
              <Th>Usuario</Th>
              {conDominio && <Th>Dominio</Th>}
              <Th>Registro</Th>
              <Th>Acción</Th>
              <Th>Cambios</Th>
            </tr>
          </thead>
          <tbody>
            {consulta.data.map((f) => {
              const cambios = f.antes == null ? null : diferencias(f.antes, f.despues).filter((x) => x.cambio);
              return (
                <tr key={`${f.dominio}-${f.id}`}>
                  <Td className="whitespace-nowrap">{fechaHora(f.fecha)}</Td>
                  <Td>
                    {f.usuario}
                    {f.rol && <div className="text-xs text-muted-foreground">{f.rol}</div>}
                  </Td>
                  {conDominio && (
                    <Td>
                      <Badge variant={f.dominio === "PARAMETROS" ? "info" : "neutro"}>{DOMINIOS[f.dominio]}</Badge>
                    </Td>
                  )}
                  <Td>
                    {ENTIDADES[f.entidad] ?? f.entidad} <Mono className="text-muted-foreground">#{f.entidadId}</Mono>
                  </Td>
                  <Td>{nombreAccion(f.accion)}</Td>
                  <Td>
                    <Button size="sm" variant="ghost" onClick={() => setDetalle(f)}>
                      {cambios == null
                        ? "Ver alta"
                        : cambios.length
                          ? `${cambios.length} ${cambios.length === 1 ? "campo" : "campos"} · ver`
                          : "Ver"}
                    </Button>
                  </Td>
                </tr>
              );
            })}
          </tbody>
        </Table>
      )}
      {detalle && <DialogoCambio fila={detalle} alCerrar={() => setDetalle(null)} />}
    </Card>
  );
}

/** El registro antes y después, campo por campo; lo que cambió va resaltado y primero. */
function DialogoCambio({ fila, alCerrar }: { fila: FilaAuditoria; alCerrar: () => void }) {
  const [todos, setTodos] = useState(fila.antes == null);
  const filas = diferencias(fila.antes, fila.despues);
  const visibles = todos ? filas : filas.filter((f) => f.cambio);
  return (
    <Dialog open onOpenChange={(a) => !a && alCerrar()}>
      <DialogContent className="w-[min(900px,calc(100vw-2rem))]">
        <DialogTitle>
          {ENTIDADES[fila.entidad] ?? fila.entidad} #{fila.entidadId} · {nombreAccion(fila.accion)}
        </DialogTitle>
        <DialogDescription>
          {fila.usuario}
          {fila.rol && ` (${fila.rol})`} · {fechaHora(fila.fecha)}
          {fila.antes == null && " · alta: no hay registro anterior"}
        </DialogDescription>
        <div className="mt-4 flex flex-col gap-3">
          {fila.antes != null && (
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4" checked={todos} onChange={(e) => setTodos(e.target.checked)} />
              Mostrar también los campos que no cambiaron
            </label>
          )}
          {visibles.length === 0 ? (
            <p className="text-sm text-muted-foreground">Ningún campo cambió.</p>
          ) : (
            <Table>
              <thead>
                <tr>
                  <Th>Campo</Th>
                  <Th>Antes</Th>
                  <Th>Después</Th>
                </tr>
              </thead>
              <tbody>
                {visibles.map((d) => (
                  <tr key={d.campo} className={cn(d.cambio && fila.antes != null && "bg-alerta/40")}>
                    <Td className="font-medium whitespace-nowrap">{nombreCampo(d.campo)}</Td>
                    <Td
                      className={cn(
                        "break-all",
                        d.cambio && fila.antes != null && "text-muted-foreground line-through",
                      )}
                    >
                      <Mono>{texto(d.antes)}</Mono>
                    </Td>
                    <Td className="break-all">
                      <Mono>{texto(d.despues)}</Mono>
                    </Td>
                  </tr>
                ))}
              </tbody>
            </Table>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
