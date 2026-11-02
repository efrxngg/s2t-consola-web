import { useMutation } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2Icon, CircleIcon } from "lucide-react";
import { api, mensajeDeError } from "@/api/cliente";
import type { Expediente } from "@/api/tipos";
import { Aviso, Dato, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardTitle } from "@/components/ui/card";
import { useSesion } from "@/hooks/sesion";
import { cantidad, fechaHora, usd } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { useExpedienteActual } from "./-expediente/datos";
import { Rechazar } from "./-expediente/Rechazar";

export const Route = createFileRoute("/expedientes/$id/aprobacion")({ component: PasoAprobacion });

function Resumen({ exp }: { exp: Expediente }) {
  const a = exp.asignacion?.detalle;
  return (
    <Card>
      <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
        <Dato etiqueta="Cliente">{exp.cliente.razonSocial}</Dato>
        <Dato etiqueta="Ruta">
          {exp.cotizacion?.ruta.nombre ?? `${exp.solicitud.origen} → ${exp.solicitud.destino}`}
        </Dato>
        <Dato etiqueta="Carga">
          {exp.solicitud.bultos ? `${exp.solicitud.bultos} · ` : ""}
          {cantidad(exp.solicitud.pesoKg, "kg")}
        </Dato>
        <Dato etiqueta="Transportista">
          {a ? (
            <>
              <Mono>{a.unidad.placaTracto}</Mono> · {a.chofer.nombre}
              {a.auxiliar && ` · auxiliar ${a.auxiliar.nombre}`}
            </>
          ) : (
            "—"
          )}
        </Dato>
        <Dato etiqueta="Cotización">{usd(exp.cotizacion?.total)}</Dato>
      </dl>
    </Card>
  );
}

function Condicion({ ok, children }: { ok: boolean; children: React.ReactNode }) {
  const Icono = ok ? CheckCircle2Icon : CircleIcon;
  return (
    <li className="flex items-start gap-2 text-sm">
      <Icono
        className={cn("mt-0.5 size-4 shrink-0", ok ? "text-ok-foreground" : "text-muted-foreground")}
        aria-hidden
      />
      <span className={cn(!ok && "text-muted-foreground")}>
        <span className="sr-only">{ok ? "Cumplido: " : "Pendiente: "}</span>
        {children}
      </span>
    </li>
  );
}

function PasoAprobacion() {
  const exp = useExpedienteActual();
  const { sesion } = useSesion();
  const aprobar = useMutation({ mutationFn: () => api.post<Expediente>(`/expedientes/${exp.id}/aprobacion`) });

  if (exp.estado === "APROBADO") {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-md border border-ok-foreground/40 bg-ok p-5">
            <h2 className="text-xl font-semibold">Solicitud aprobada</h2>
            <p className="text-sm">
              Se cumple con lo que necesita la carga. Aprobó {exp.decididoPor?.nombre} el {fechaHora(exp.decididoEn)}.
            </p>
          </section>
          <Resumen exp={exp} />
          <Aviso tono="info" titulo="Generación de documentos">
            La orden de cargue, la guía de remisión, la CPIC, el MCI y la hoja de ruta se generan en la fase siguiente
            con los datos de este expediente.
          </Aviso>
        </div>
        <Card>
          <CardTitle className="mb-1">Datos que se reutilizan</CardTitle>
          <CardDescription className="mb-4">Se escriben una sola vez y pasan a todos los documentos.</CardDescription>
          <dl className="flex flex-col divide-y divide-linea text-sm">
            {[
              ["Cliente y exportador", "Solicitud"],
              ["Origen, destino y fechas", "Solicitud"],
              ["Carga, peso, volumen, valor", "Solicitud"],
              ["Flete y recargos", "Cotización"],
              ["Placas y habilitación", "Verificación"],
              ["Chofer y licencia", "Verificación"],
            ].map(([dato, origen]) => (
              <div key={dato} className="flex justify-between py-2">
                <dt>{dato}</dt>
                <dd className="text-muted-foreground">{origen}</dd>
              </div>
            ))}
          </dl>
        </Card>
      </div>
    );
  }

  if (exp.estado === "RECHAZADO") {
    return (
      <Aviso tono="no" titulo="Solicitud rechazada">
        {exp.motivoRechazo} — {exp.decididoPor?.nombre}, {fechaHora(exp.decididoEn)}
      </Aviso>
    );
  }

  const cotizada = exp.estado === "COTIZADO";
  const unidadOk = exp.asignacion?.resultadoUnidad === "CUMPLE";
  const choferOk = exp.asignacion?.resultadoChofer === "CUMPLE";
  const requiereAuxiliar = exp.asignacion?.detalle.requisitos.requiereAuxiliar ?? false;
  const auxiliarOk = exp.asignacion?.auxiliarId ? exp.asignacion.resultadoAuxiliar === "CUMPLE" : !requiereAuxiliar;
  const esCreador = exp.creadoPor?.id === sesion?.usuario.id;

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-6">
        <Resumen exp={exp} />
        <Card>
          <CardTitle className="mb-3">Antes de aprobar</CardTitle>
          <ul className="flex flex-col gap-2">
            <Condicion ok={cotizada}>
              Cotización enviada al cliente{" "}
              {!cotizada && (
                <Link
                  to="/expedientes/$id/cotizacion"
                  params={{ id: String(exp.id) }}
                  className="text-[#1F5F8B] underline"
                >
                  (ir a la cotización)
                </Link>
              )}
            </Condicion>
            <Condicion ok={unidadOk}>Unidad verificada: Cumple</Condicion>
            <Condicion ok={choferOk}>Chofer verificado: Apto</Condicion>
            {(requiereAuxiliar || exp.asignacion?.auxiliarId) && (
              <Condicion ok={auxiliarOk}>
                Conductor auxiliar verificado: Apto
                {requiereAuxiliar &&
                  ` (obligatorio desde ${exp.asignacion?.detalle.requisitos.auxiliarDesdeHoras} h de tránsito)`}
              </Condicion>
            )}
            <Condicion ok={!esCreador}>Quien aprueba no es quien creó la solicitud ({exp.creadoPor?.nombre})</Condicion>
          </ul>
          {!(unidadOk && choferOk && auxiliarOk) && (
            <p className="mt-3 text-sm">
              <Link
                to="/expedientes/$id/verificacion"
                params={{ id: String(exp.id) }}
                className="text-[#1F5F8B] underline"
              >
                Ir a verificar el transportista
              </Link>
            </p>
          )}
        </Card>
      </div>
      <aside className="flex flex-col gap-4">
        {exp.acciones.bloqueadoPorSeparacion && (
          <Aviso titulo="Separación de funciones">
            Usted creó esta solicitud: el sistema no le deja aprobarla aunque su rol tenga el permiso.
          </Aviso>
        )}
        {aprobar.error && <Aviso tono="no">{mensajeDeError(aprobar.error)}</Aviso>}
        {exp.acciones.aprobar || exp.acciones.rechazar ? (
          <Card className="flex flex-col gap-2">
            {exp.acciones.aprobar && (
              <Button variant="accent" size="lg" disabled={aprobar.isPending} onClick={() => aprobar.mutate()}>
                {aprobar.isPending ? "Aprobando…" : "Aprobar solicitud"}
              </Button>
            )}
            {exp.acciones.rechazar && <Rechazar expedienteId={exp.id} />}
            <p className="text-xs text-muted-foreground">La decisión queda registrada con su usuario y la fecha.</p>
          </Card>
        ) : (
          !exp.acciones.bloqueadoPorSeparacion && (
            <Aviso tono="info">
              La aprueba o rechaza Operaciones o Gerencia cuando el transportista esté verificado.
            </Aviso>
          )
        )}
      </aside>
    </div>
  );
}
