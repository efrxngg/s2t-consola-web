import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo, Cargando, Mono } from "@/components/comunes";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { fechaHora } from "@/lib/formato";
import { type FilaAuditoria, useUsuarios } from "./tipos";

const TIPOS_DE_CAMBIO = [
  ["", "Todos"],
  ["tarifa", "Tarifas"],
  ["impuesto", "IVA"],
  ["rol", "Roles y permisos"],
  ["usuario", "Usuarios"],
  ["solicitud", "Solicitudes y aprobaciones"],
  ["cotizacion", "Cotizaciones"],
  ["verificacion", "Verificación de transportista"],
  ["ruta", "Rutas"],
  ["unidad", "Unidades"],
  ["chofer", "Choferes"],
  ["transportista", "Transportistas"],
  ["documento", "Documentos"],
] as const;

function compacto(valor: unknown): string {
  if (valor == null) return "—";
  return JSON.stringify(valor);
}

function Valor({ valor }: { valor: unknown }) {
  const texto = compacto(valor);
  if (texto.length <= 60) return <Mono className="break-all">{texto}</Mono>;
  return (
    <details>
      <summary className="cursor-pointer">
        <Mono>{texto.slice(0, 60)}…</Mono>
      </summary>
      <pre className="mt-2 max-w-md overflow-x-auto rounded bg-muted p-2 font-mono text-xs whitespace-pre-wrap">
        {JSON.stringify(valor, null, 2)}
      </pre>
    </details>
  );
}

export function PestanaAuditoria() {
  const usuarios = useUsuarios();
  const [usuarioId, setUsuarioId] = useState("");
  const [desde, setDesde] = useState("");
  const [hasta, setHasta] = useState("");
  const [accion, setAccion] = useState("");

  const params = new URLSearchParams();
  if (usuarioId) params.set("usuarioId", usuarioId);
  if (desde) params.set("desde", desde);
  if (hasta) params.set("hasta", hasta);
  if (accion) params.set("accion", accion);
  const consulta = useQuery({
    queryKey: ["auditoria", usuarioId, desde, hasta, accion],
    queryFn: () => api.get<FilaAuditoria[]>(`/auditoria${params.size ? `?${params}` : ""}`),
    placeholderData: (previo) => previo,
  });

  return (
    <Card className="p-0">
      <div className="border-b p-4">
        <CardTitle>Auditoría</CardTitle>
        <CardDescription>Quién y cuándo crea, aprueba, rechaza o cambia tarifas, roles y permisos.</CardDescription>
        <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <Campo etiqueta="Usuario">
            <Select value={usuarioId} onChange={(e) => setUsuarioId(e.target.value)}>
              <option value="">Todos</option>
              {usuarios.data?.map((u) => (
                <option key={u.id} value={u.id}>
                  {u.nombre}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo etiqueta="Tipo de cambio">
            <Select value={accion} onChange={(e) => setAccion(e.target.value)}>
              {TIPOS_DE_CAMBIO.map(([valor, texto]) => (
                <option key={valor} value={valor}>
                  {texto}
                </option>
              ))}
            </Select>
          </Campo>
          <Campo etiqueta="Desde">
            <Input type="date" value={desde} max={hasta || undefined} onChange={(e) => setDesde(e.target.value)} />
          </Campo>
          <Campo etiqueta="Hasta">
            <Input type="date" value={hasta} min={desde || undefined} onChange={(e) => setHasta(e.target.value)} />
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
              <Th>Acción</Th>
              <Th>Entidad</Th>
              <Th>Valor anterior</Th>
              <Th>Valor nuevo</Th>
            </tr>
          </thead>
          <tbody>
            {consulta.data.map((f) => (
              <tr key={f.id}>
                <Td className="whitespace-nowrap">{fechaHora(f.fecha)}</Td>
                <Td>
                  {f.usuario}
                  {f.rol && <div className="text-xs text-muted-foreground">{f.rol}</div>}
                </Td>
                <Td>
                  <Mono>{f.accion}</Mono>
                </Td>
                <Td>
                  <Mono>
                    {f.entidad}#{f.entidadId}
                  </Mono>
                </Td>
                <Td>
                  <Valor valor={f.valorAnterior} />
                </Td>
                <Td>
                  <Valor valor={f.valorNuevo} />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </Card>
  );
}
