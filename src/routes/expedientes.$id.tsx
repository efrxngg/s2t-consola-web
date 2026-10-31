import { createFileRoute, Link, Outlet, useRouterState } from "@tanstack/react-router";
import { mensajeDeError } from "@/api/cliente";
import { Aviso, Cargando, EncabezadoPagina, Mono } from "@/components/comunes";
import { EstadoExpediente } from "@/components/estados";
import { fecha, fechaHora, SERVICIOS } from "@/lib/formato";
import { useExpediente } from "./-expediente/datos";
import { type Paso, Pasos } from "./-expediente/Pasos";

export const Route = createFileRoute("/expedientes/$id")({ component: ExpedienteLayout });

function ExpedienteLayout() {
  const { id } = Route.useParams();
  const consulta = useExpediente(id);
  const ruta = useRouterState({ select: (s) => s.location.pathname });
  const actual: Paso = ruta.endsWith("/cotizacion")
    ? "cotizacion"
    : ruta.endsWith("/verificacion")
      ? "verificacion"
      : ruta.endsWith("/aprobacion")
        ? "aprobacion"
        : "solicitud";

  if (consulta.isLoading) return <Cargando />;
  if (consulta.error || !consulta.data) {
    return (
      <Aviso tono="no" titulo="No se pudo abrir el expediente">
        {mensajeDeError(consulta.error)} <Link to="/">Volver al tablero</Link>
      </Aviso>
    );
  }
  const exp = consulta.data;

  return (
    <>
      <EncabezadoPagina
        antetitulo={
          <>
            <Link to="/" className="hover:underline">
              Tablero
            </Link>{" "}
            / Expediente
          </>
        }
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            <Mono className="text-2xl">{exp.numero}</Mono>
            <EstadoExpediente estado={exp.estado} />
          </span>
        }
      >
        {exp.cliente.razonSocial} · {exp.solicitud.origen} → {exp.solicitud.destino} ·{" "}
        {SERVICIOS[exp.solicitud.servicio]} · cargue {fecha(exp.solicitud.fechaCargue)}
      </EncabezadoPagina>

      {exp.estado === "RECHAZADO" && (
        <Aviso tono="no" titulo="Solicitud rechazada" className="mb-6">
          {exp.motivoRechazo} — {exp.decididoPor?.nombre}, {fechaHora(exp.decididoEn)}
        </Aviso>
      )}

      <Pasos actual={actual} expediente={exp} />
      <Outlet />
    </>
  );
}
