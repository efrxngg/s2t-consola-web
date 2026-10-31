import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2Icon, CircleHelpIcon, MinusCircleIcon, XCircleIcon } from "lucide-react";
import { useEffect, useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import type { ChoferEvaluado, Criterio, UnidadEvaluada, Verificacion } from "@/api/tipos";
import { Aviso, Cargando, Dato, Mono } from "@/components/comunes";
import { ResultadoVerificacion, textoResultado } from "@/components/estados";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { cantidad, fecha, fechaHora, toneladas } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { useExpedienteActual } from "./-expediente/datos";
import { Rechazar } from "./-expediente/Rechazar";

export const Route = createFileRoute("/expedientes/$id/verificacion")({ component: PasoVerificacion });

const ICONOS = {
  CUMPLE: { Icono: CheckCircle2Icon, clase: "text-ok-foreground" },
  POR_CONFIRMAR: { Icono: CircleHelpIcon, clase: "text-[#B07A00]" },
  NO_CUMPLE: { Icono: XCircleIcon, clase: "text-no-foreground" },
  NO_APLICA: { Icono: MinusCircleIcon, clase: "text-muted-foreground" },
};

/** Celda de un criterio: ícono y texto con el dato que cumple o el que falta. */
function CeldaCriterio({ c }: { c: Criterio }) {
  const { Icono, clase } = ICONOS[c.resultado];
  return (
    <Td>
      <span className="flex items-start gap-1.5">
        <Icono className={cn("mt-0.5 size-4 shrink-0", clase)} aria-label={textoResultado(c.resultado)} />
        <span className={cn("text-[13px]", c.resultado === "NO_APLICA" && "text-muted-foreground")}>{c.detalle}</span>
      </span>
    </Td>
  );
}

function Flota({ f }: { f: UnidadEvaluada["flota"] }) {
  if (!f) return <span className="text-muted-foreground">—</span>;
  return f.tipo === "PROPIO" ? <>Propia</> : <>Tercero · {f.razonSocial}</>;
}

function Seleccion({
  activo,
  posible,
  editable,
  onClick,
  nombre,
}: {
  activo: boolean;
  posible: boolean;
  editable: boolean;
  onClick: () => void;
  nombre: string;
}) {
  if (!posible) return <span className="text-xs text-muted-foreground">No disponible</span>;
  if (!editable) return activo ? <span className="text-xs font-medium">Seleccionado</span> : null;
  return (
    <Button
      size="sm"
      variant={activo ? "default" : "outline"}
      aria-pressed={activo}
      aria-label={`${activo ? "Seleccionado" : "Seleccionar"} ${nombre}`}
      onClick={onClick}
    >
      {activo ? "Seleccionado" : "Seleccionar"}
    </Button>
  );
}

function PasoVerificacion() {
  const exp = useExpedienteActual();
  const ev = useQuery({
    queryKey: ["verificacion", exp.id, exp.actualizadoEn],
    queryFn: () => api.get<Verificacion>(`/expedientes/${exp.id}/verificacion`),
    enabled: exp.acciones.verVerificacion,
  });
  const [unidadId, setUnidadId] = useState<number | null>(null);
  const [choferId, setChoferId] = useState<number | null>(null);
  const [auxiliarId, setAuxiliarId] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (ev.data?.asignacion) {
      setUnidadId((x) => x ?? ev.data.asignacion?.unidadId ?? null);
      setChoferId((x) => x ?? ev.data.asignacion?.choferId ?? null);
      setAuxiliarId((x) => x ?? ev.data.asignacion?.auxiliarId ?? null);
    }
  }, [ev.data]);

  const asignar = useMutation({
    mutationFn: () => api.put(`/expedientes/${exp.id}/asignacion`, { unidadId, choferId, auxiliarId }),
    onSuccess: () => setError(null),
    onError: (e) => setError(mensajeDeError(e)),
  });

  if (!exp.cotizacion) {
    return (
      <Aviso tono="info" titulo="Primero arme la cotización">
        La verificación usa la ruta y el tipo de vehículo de la cotización.{" "}
        <Link to="/expedientes/$id/cotizacion" params={{ id: String(exp.id) }} className="underline">
          Ir a la cotización
        </Link>
      </Aviso>
    );
  }
  if (!exp.acciones.verVerificacion) return <Aviso tono="info">Su rol no consulta la verificación.</Aviso>;
  if (ev.isLoading) return <Cargando texto="Evaluando unidades y choferes…" />;
  if (ev.error || !ev.data) return <Aviso tono="no">{mensajeDeError(ev.error)}</Aviso>;

  const { requisitos: req, unidades, choferes } = ev.data;
  const editable = exp.acciones.verificar;
  const unidad = unidades.find((u) => u.unidadId === unidadId);
  const chofer = choferes.find((c) => c.choferId === choferId);
  const guardada = ev.data.asignacion;
  const auxiliar = choferes.find((c) => c.choferId === auxiliarId);
  const seleccionGuardada =
    guardada?.unidadId === unidadId && guardada?.choferId === choferId && (guardada?.auxiliarId ?? null) === auxiliarId;
  // R28: si la regla exige auxiliar, también debe estar Apto; uno elegido sin exigencia también cuenta.
  const auxiliarOk = auxiliar ? auxiliar.resultado === "CUMPLE" : !req.requiereAuxiliar;
  const ok = unidad?.resultado === "CUMPLE" && chofer?.resultado === "CUMPLE" && auxiliarOk;

  return (
    <div className="flex flex-col gap-6">
      <h2 className="text-xl font-semibold">¿Se tiene transportista para esta carga?</h2>
      <section aria-label="Requisitos de la carga" className="rounded-md border bg-card p-4">
        <dl className="grid gap-4 sm:grid-cols-3 lg:grid-cols-7">
          <Dato etiqueta="Tonelaje">{toneladas(req.pesoKg)}</Dato>
          <Dato etiqueta="Volumen">{cantidad(req.volumenM3, "m³")}</Dato>
          <Dato etiqueta="Tipo de carga">
            {exp.solicitud.tipoCarga} · {req.claseCarga.toLowerCase()}
          </Dato>
          <Dato etiqueta="Carrocería">{req.carroceria ?? "—"}</Dato>
          <Dato etiqueta="Ruta">{req.internacional ? "Internacional · habilitación CAN" : "Nacional"}</Dato>
          <Dato etiqueta="Fecha de cargue">{fecha(req.fechaCargue)}</Dato>
          <Dato etiqueta="Licencia mínima">{req.licenciaMinima ?? "Sin regla"}</Dato>
          <Dato etiqueta="Conductor auxiliar">
            {req.requiereAuxiliar ? `Obligatorio (más de ${req.auxiliarDesdeHoras} h de tránsito)` : "No se exige"}
          </Dato>
        </dl>
      </section>

      <Card className="p-0">
        <CardHeader className="mb-0 border-b p-4">
          <div>
            <CardTitle>Vehículos</CardTitle>
            <CardDescription>Características de cada unidad frente a lo que pide la carga</CardDescription>
          </div>
        </CardHeader>
        <Table>
          <thead>
            <tr>
              <Th>Unidad</Th>
              <Th>Flota</Th>
              <Th>Capacidad</Th>
              <Th>Volumen</Th>
              <Th>Carrocería y clase</Th>
              <Th>Habilitación CAN</Th>
              <Th>Documentos</Th>
              <Th>Disponible</Th>
              <Th>Resultado</Th>
              <Th>
                <span className="sr-only">Selección</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {unidades.map((u) => (
              <tr key={u.unidadId} className={cn(u.unidadId === unidadId && "bg-info/40")}>
                <Td>
                  <Mono className="font-medium">
                    {u.placaTracto}
                    {u.placaRemolque && ` + ${u.placaRemolque}`}
                  </Mono>
                  <div className="text-xs text-muted-foreground">{u.descripcion || "[marca y tipo]"}</div>
                </Td>
                <Td>
                  <Flota f={u.flota} />
                  {u.criterios.transportista.resultado === "NO_CUMPLE" && (
                    <div className="text-xs text-no-foreground">{u.criterios.transportista.detalle}</div>
                  )}
                </Td>
                <CeldaCriterio c={u.criterios.capacidad} />
                <CeldaCriterio c={u.criterios.volumen} />
                <CeldaCriterio
                  c={{
                    resultado:
                      u.criterios.carroceria.resultado === "CUMPLE"
                        ? u.criterios.claseCarga.resultado
                        : u.criterios.carroceria.resultado,
                    detalle:
                      u.criterios.carroceria.resultado === "CUMPLE"
                        ? `${u.criterios.carroceria.detalle} · ${u.criterios.claseCarga.detalle}`
                        : u.criterios.carroceria.detalle,
                  }}
                />
                <CeldaCriterio c={u.criterios.habilitacion} />
                <CeldaCriterio c={u.criterios.documentos} />
                <CeldaCriterio c={u.criterios.disponibilidad} />
                <Td>
                  <ResultadoVerificacion resultado={u.resultado} />
                </Td>
                <Td>
                  <Seleccion
                    activo={u.unidadId === unidadId}
                    posible={u.seleccionable}
                    editable={editable}
                    nombre={u.placaTracto}
                    onClick={() => setUnidadId(u.unidadId)}
                  />
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      <Card className="p-0">
        <CardHeader className="mb-0 border-b p-4">
          <div>
            <CardTitle>Choferes</CardTitle>
            <CardDescription>Licencia, capacitación y disponibilidad para la fecha de cargue</CardDescription>
          </div>
        </CardHeader>
        <Table>
          <thead>
            <tr>
              <Th>Chofer</Th>
              <Th>Flota</Th>
              <Th>Licencia</Th>
              <Th>Vigencia</Th>
              <Th>Capacitación BASC</Th>
              <Th>Documentos</Th>
              <Th>Disponible</Th>
              <Th>Resultado</Th>
              <Th>
                <span className="sr-only">Selección</span>
              </Th>
            </tr>
          </thead>
          <tbody>
            {choferes.map((c: ChoferEvaluado) => (
              <tr
                key={c.choferId}
                className={cn((c.choferId === choferId || c.choferId === auxiliarId) && "bg-info/40")}
              >
                <Td>
                  <span className="font-medium">{c.nombre}</span>
                  <div className="font-mono text-xs text-muted-foreground">{c.documento}</div>
                </Td>
                <Td>
                  <Flota f={c.flota} />
                  {c.criterios.transportista.resultado === "NO_CUMPLE" && (
                    <div className="text-xs text-no-foreground">{c.criterios.transportista.detalle}</div>
                  )}
                </Td>
                <CeldaCriterio c={c.criterios.licencia} />
                <CeldaCriterio c={c.criterios.vigencia} />
                <CeldaCriterio c={c.criterios.basc} />
                <CeldaCriterio c={c.criterios.documentos} />
                <CeldaCriterio c={c.criterios.disponibilidad} />
                <Td>
                  <ResultadoVerificacion resultado={c.resultado} chofer />
                </Td>
                <Td>
                  <div className="flex flex-col items-start gap-1.5">
                    <Seleccion
                      activo={c.choferId === choferId}
                      posible={c.seleccionable}
                      editable={editable}
                      nombre={c.nombre}
                      onClick={() => {
                        setChoferId(c.choferId);
                        if (auxiliarId === c.choferId) setAuxiliarId(null);
                      }}
                    />
                    {c.seleccionable && c.choferId !== choferId && (editable || c.choferId === auxiliarId) && (
                      <Button
                        size="sm"
                        variant={c.choferId === auxiliarId ? "default" : "ghost"}
                        aria-pressed={c.choferId === auxiliarId}
                        aria-label={`${c.choferId === auxiliarId ? "Quitar como auxiliar" : "Elegir como auxiliar"} a ${c.nombre}`}
                        disabled={!editable}
                        onClick={() => setAuxiliarId(c.choferId === auxiliarId ? null : c.choferId)}
                      >
                        {c.choferId === auxiliarId ? "Auxiliar" : "Como auxiliar"}
                      </Button>
                    )}
                  </div>
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      </Card>

      {error && <Aviso tono="no">{error}</Aviso>}

      {unidad && chofer ? (
        <section
          aria-live="polite"
          className={cn(
            "flex flex-wrap items-center justify-between gap-4 rounded-md border p-5",
            ok ? "border-ok-foreground/40 bg-ok" : "border-alerta-borde bg-alerta",
          )}
        >
          <div>
            <h3 className="text-lg font-semibold">
              {ok ? "Sí se tiene transportista" : "Falta confirmar el transportista"}
            </h3>
            <p className="text-sm">
              <Mono>{unidad.placaTracto}</Mono> con {chofer.nombre}
              {auxiliar && ` y ${auxiliar.nombre} como auxiliar`}
              {req.requiereAuxiliar && !auxiliar && " (falta el conductor auxiliar que exige la regla)"}
              {ok
                ? " cumplen lo que necesita la carga."
                : ": hay datos sin confirmar. La solicitud no se puede aprobar todavía; complete los datos en Parametrización."}
            </p>
            {guardada && seleccionGuardada && (
              <p className="mt-1 text-xs">
                Verificación guardada el {fechaHora(guardada ? exp.asignacion?.verificadoEn : null)} por{" "}
                {exp.asignacion?.verificadoPor?.nombre}
              </p>
            )}
          </div>
          <div className="flex flex-wrap gap-2">
            {exp.acciones.rechazar && !ok && <Rechazar expedienteId={exp.id} texto="No se puede atender" />}
            {editable && !seleccionGuardada && (
              <Button
                variant={ok ? "default" : "outline"}
                disabled={asignar.isPending}
                onClick={() => asignar.mutate()}
              >
                {asignar.isPending ? "Guardando…" : "Guardar verificación"}
              </Button>
            )}
            {ok && seleccionGuardada && (
              <Button asChild variant="accent">
                <Link to="/expedientes/$id/aprobacion" params={{ id: String(exp.id) }}>
                  Ir a la aprobación
                </Link>
              </Button>
            )}
          </div>
        </section>
      ) : (
        editable && <Aviso tono="info">Seleccione una unidad y un chofer para guardar la verificación.</Aviso>
      )}
    </div>
  );
}
