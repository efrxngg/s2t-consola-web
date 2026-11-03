import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { AlertTriangleIcon, DownloadIcon, PlusIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import type { FilaTablero, Tablero } from "@/api/tipos";
import { Aviso, Cargando, EncabezadoPagina, Mono } from "@/components/comunes";
import { EstadoExpediente } from "@/components/estados";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { useSesion } from "@/hooks/sesion";
import { descargarTexto, tableroACsv } from "@/lib/exportar";
import { ESTADOS, fecha, hoyEcuador, SERVICIOS, usd } from "@/lib/formato";
import { cn } from "@/lib/utils";

const ESTADOS_LISTA = ["SOLICITADO", "COTIZADO", "APROBADO", "RECHAZADO"] as const;

export const Route = createFileRoute("/")({
  validateSearch: v.object({ q: v.optional(v.string()), estado: v.optional(v.picklist(ESTADOS_LISTA)) }),
  component: TableroPagina,
});

function TableroPagina() {
  const { q, estado } = Route.useSearch();
  const navigate = useNavigate({ from: "/" });
  const { sesion, puede } = useSesion();
  const [texto, setTexto] = useState(q ?? "");

  // La búsqueda se aplica al dejar de escribir.
  useEffect(() => {
    const t = setTimeout(() => {
      if ((q ?? "") !== texto) navigate({ search: (s) => ({ ...s, q: texto || undefined }), replace: true });
    }, 300);
    return () => clearTimeout(t);
  }, [texto, q, navigate]);

  const params = new URLSearchParams();
  if (q) params.set("q", q);
  if (estado) params.set("estado", estado);
  const tablero = useQuery({
    queryKey: ["tablero", q, estado],
    queryFn: () => api.get<Tablero>(`/tablero${params.size ? `?${params}` : ""}`),
    placeholderData: (previo) => previo,
  });

  if (!puede("tablero.ver_propio", "tablero.ver_todo") && sesion) {
    return <Aviso tono="info">Su rol no tiene acceso al tablero.</Aviso>;
  }

  const datos = tablero.data;
  return (
    <>
      <EncabezadoPagina
        antetitulo={`${sesion?.rol.nombre ?? ""} · ${fecha(hoyEcuador())}`}
        titulo="Tablero de viajes"
        acciones={
          <>
            <Button
              variant="outline"
              disabled={!datos?.expedientes.length}
              onClick={() =>
                datos && descargarTexto(tableroACsv(datos.expedientes, { q, estado }), `tablero-${hoyEcuador()}.csv`)
              }
            >
              <DownloadIcon aria-hidden /> Exportar a Excel
            </Button>
            {datos?.acciones.crearSolicitud && (
              <Button variant="accent" asChild>
                <Link to="/solicitudes/nueva">
                  <PlusIcon aria-hidden /> Nueva solicitud
                </Link>
              </Button>
            )}
          </>
        }
      >
        {datos?.alcance === "PROPIO" && "Se muestran solo las solicitudes que usted creó."}
      </EncabezadoPagina>

      <section aria-label="Solicitudes por estado" className="mb-6 grid grid-cols-2 gap-3 md:grid-cols-4">
        {ESTADOS_LISTA.map((e) => {
          const activo = estado === e;
          return (
            <button
              key={e}
              type="button"
              aria-pressed={activo}
              onClick={() => navigate({ search: (s) => ({ ...s, estado: activo ? undefined : e }) })}
              className={cn(
                "flex flex-col items-start gap-1 rounded-md border bg-card px-4 py-3 text-left transition-colors hover:border-primary",
                activo && "border-primary ring-2 ring-primary/15",
              )}
            >
              <span className="text-[13px] text-muted-foreground">{ESTADOS[e]}</span>
              <span className="text-3xl font-semibold tabular-nums">{datos?.conteos[e] ?? "—"}</span>
            </button>
          );
        })}
      </section>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="p-0">
          <div className="flex flex-wrap items-center justify-between gap-3 border-b p-4">
            <CardTitle>
              Expedientes
              {estado && (
                <Badge variant="info" className="ml-2 align-middle">
                  {ESTADOS[estado]}
                </Badge>
              )}
            </CardTitle>
            <label className="relative w-full max-w-sm">
              <span className="sr-only">Buscar expediente</span>
              <SearchIcon
                className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                aria-hidden
              />
              <Input
                type="search"
                className="pl-9"
                placeholder="Expediente, cliente o ruta…"
                value={texto}
                onChange={(e) => setTexto(e.target.value)}
              />
            </label>
          </div>
          {tablero.isLoading && <Cargando />}
          {tablero.error && (
            <div className="p-4">
              <Aviso tono="no">{mensajeDeError(tablero.error)}</Aviso>
            </div>
          )}
          {datos && datos.expedientes.length === 0 && (
            <p className="px-4 py-12 text-center text-sm text-muted-foreground">
              {q || estado ? "Ningún expediente coincide con la búsqueda." : "Todavía no hay solicitudes registradas."}
            </p>
          )}
          {datos && datos.expedientes.length > 0 && <TablaExpedientes filas={datos.expedientes} />}
        </Card>

        <aside className="flex flex-col gap-6">
          <RequiereAtencion datos={datos} />
          <DocumentosPorVencer datos={datos} />
        </aside>
      </div>
    </>
  );
}

function TablaExpedientes({ filas }: { filas: FilaTablero[] }) {
  return (
    <Table>
      <thead>
        <tr>
          <Th>Expediente</Th>
          <Th>Cliente</Th>
          <Th>Ruta</Th>
          <Th>Cotización</Th>
          <Th>Unidad</Th>
          <Th>Estado</Th>
        </tr>
      </thead>
      <tbody>
        {filas.map((f) => (
          <tr key={f.id} className="hover:bg-muted/60">
            <Td>
              <Link
                to="/expedientes/$id"
                params={{ id: String(f.id) }}
                className="font-medium text-[#1F5F8B] hover:underline"
              >
                <Mono>{f.numero}</Mono>
              </Link>
              <div className="text-xs text-muted-foreground">Cargue {fecha(f.fechaCargue)}</div>
            </Td>
            <Td>
              {f.cliente.razonSocial}
              {f.cliente.estado === "PROSPECTO" && <div className="text-xs text-muted-foreground">Prospecto</div>}
            </Td>
            <Td>
              {f.ruta}
              <div className="text-xs text-muted-foreground">
                {SERVICIOS[f.servicio]}
                {f.rutaEspecial && " · ruta especial"}
              </div>
            </Td>
            <Td>
              {f.cotizacion ? (
                <>
                  <Mono>{f.cotizacion.numero}</Mono>
                  <div className="text-xs text-muted-foreground">{usd(f.cotizacion.total)}</div>
                </>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </Td>
            <Td>
              {f.verificacion?.unidad ? (
                <Mono>{f.verificacion.unidad}</Mono>
              ) : (
                <span className="text-muted-foreground">—</span>
              )}
            </Td>
            <Td>
              <EstadoExpediente estado={f.estado} />
            </Td>
          </tr>
        ))}
      </tbody>
    </Table>
  );
}

function ItemAtencion({ fila, texto }: { fila: FilaTablero; texto: string }) {
  return (
    <li className="border-l-4 border-alerta-borde bg-alerta/60 px-3 py-2">
      <Link
        to="/expedientes/$id"
        params={{ id: String(fila.id) }}
        className="text-sm font-medium text-[#1F5F8B] hover:underline"
      >
        <Mono>{fila.numero}</Mono> · {fila.cliente.razonSocial}
      </Link>
      <p className="text-xs text-alerta-texto">{texto}</p>
    </li>
  );
}

function RequiereAtencion({ datos }: { datos: Tablero | undefined }) {
  const a = datos?.atencion;
  const vacio =
    a && !a.porVerificar.length && !a.porAprobar.length && !a.valoresManuales.length && !a.recorridosPorDefinir.length;
  return (
    <Card>
      <CardTitle className="mb-3 flex items-center gap-2">
        <AlertTriangleIcon className="size-[18px] text-[#B07A00]" aria-hidden /> Requiere atención
      </CardTitle>
      {vacio && <CardDescription>No hay solicitudes pendientes.</CardDescription>}
      <ul className="flex flex-col gap-2">
        {a?.recorridosPorDefinir.map((f) => (
          <ItemAtencion
            key={`r${f.id}`}
            fila={f}
            texto={
              f.cotizacion?.recorrido === "DEVUELTO"
                ? "Recorrido devuelto por Gerencia: Operaciones debe corregirlo."
                : "Ruta especial: Operaciones debe definir el recorrido."
            }
          />
        ))}
        {a?.valoresManuales.map((f) => (
          <ItemAtencion
            key={`m${f.id}`}
            fila={f}
            texto={
              f.cotizacion?.recorrido === "PROPUESTO"
                ? "Recorrido propuesto por Operaciones: pendiente de aprobación de Gerencia."
                : "Valor manual pendiente de aprobación de Gerencia."
            }
          />
        ))}
        {a?.porVerificar.map((f) => (
          <ItemAtencion
            key={`v${f.id}`}
            fila={f}
            texto={f.verificacion ? "Hay datos del transportista por confirmar." : "Falta verificar el transportista."}
          />
        ))}
        {a?.porAprobar.map((f) => (
          <ItemAtencion key={`a${f.id}`} fila={f} texto="Transportista verificado: lista para aprobar." />
        ))}
      </ul>
    </Card>
  );
}

function DocumentosPorVencer({ datos }: { datos: Tablero | undefined }) {
  const docs = datos?.atencion.documentosPorVencer ?? [];
  return (
    <Card>
      <CardTitle className="mb-3">Documentos por vencer</CardTitle>
      {datos && docs.length === 0 && <CardDescription>Ningún documento entra en su ventana de alerta.</CardDescription>}
      <ul className="flex flex-col divide-y divide-linea">
        {docs.map((d) => (
          <li key={d.documentoId} className="flex items-start justify-between gap-3 py-2 text-sm">
            <span>
              {d.tipo} · {d.titular.clase === "UNIDAD" ? <Mono>{d.titular.nombre}</Mono> : d.titular.nombre}
            </span>
            <Badge variant={d.estado === "VENCIDO" ? "no" : "alerta"}>
              {d.estado === "VENCIDO" ? "Venció" : "Vence"} {fecha(d.vence)}
            </Badge>
          </li>
        ))}
      </ul>
    </Card>
  );
}
