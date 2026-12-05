import { useMutation, useQueryClient } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { ArrowRightIcon, DownloadIcon, PaperclipIcon, PencilIcon } from "lucide-react";
import { useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import type { Expediente } from "@/api/tipos";
import { Aviso, Dato, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { CANALES, cantidad, fecha, fechaHora, SERVICIOS, usd } from "@/lib/formato";
import { useExpedienteActual } from "./-expediente/datos";
import { FormularioSolicitud } from "./-solicitud/FormularioSolicitud";

export const Route = createFileRoute("/expedientes/$id/")({ component: PasoSolicitud });

function PasoSolicitud() {
  const exp = useExpedienteActual();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [editando, setEditando] = useState(false);

  if (editando) {
    return (
      <FormularioSolicitud
        expediente={exp}
        onCancelar={() => setEditando(false)}
        onGuardado={(e, siguiente) => {
          setEditando(false);
          // El formulario guarda sin useMutation: se refrescan los datos para ver lo corregido.
          void queryClient.invalidateQueries();
          if (siguiente === "cotizar") navigate({ to: "/expedientes/$id/cotizacion", params: { id: String(e.id) } });
        }}
      />
    );
  }

  const s = exp.solicitud;
  const c = exp.cliente;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle>Solicitud de cotización</CardTitle>
              <CardDescription>
                Registrada por {exp.creadoPor?.nombre} el {fechaHora(exp.abiertoEn)} · canal {CANALES[s.canal]}
              </CardDescription>
            </div>
            {exp.acciones.editarSolicitud && (
              <Button variant="outline" size="sm" onClick={() => setEditando(true)}>
                <PencilIcon aria-hidden /> Editar solicitud
              </Button>
            )}
          </CardHeader>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Dato etiqueta="Servicio">{SERVICIOS[s.servicio]}</Dato>
            <Dato etiqueta="Origen">{s.origen}</Dato>
            <Dato etiqueta="Destino">{s.destino}</Dato>
            <Dato etiqueta="Exportador / remitente">{s.exportador ?? "—"}</Dato>
            <Dato etiqueta="Fecha estimada de cargue">{fecha(s.fechaCargue)}</Dato>
            <Dato etiqueta="Dirección de cargue">{s.direccionCargue ?? "—"}</Dato>
            <Dato etiqueta="Dirección de entrega">{s.direccionEntrega ?? "—"}</Dato>
            <Dato etiqueta="Tipo de carga">{s.tipoCarga}</Dato>
            <Dato etiqueta="Clase de carga">{s.claseCarga.charAt(0) + s.claseCarga.slice(1).toLowerCase()}</Dato>
            <Dato etiqueta="Tonelaje (peso bruto)">{cantidad(s.pesoKg, "kg")}</Dato>
            <Dato etiqueta="Volumen">{cantidad(s.volumenM3, "m³")}</Dato>
            <Dato etiqueta="Bultos">{s.bultos ?? "—"}</Dato>
            <Dato etiqueta="Valor de la mercancía">{usd(s.valorMercancia)}</Dato>
            <Dato etiqueta="Custodia">{s.requiereCustodia ? "Requiere custodia" : "No requiere"}</Dato>
            <Dato etiqueta="Condiciones especiales" className="sm:col-span-2">
              {s.condiciones ?? "—"}
            </Dato>
          </dl>
        </Card>

        <Card>
          <CardTitle className="mb-4">Cliente</CardTitle>
          <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            <Dato etiqueta="Razón social">
              {c.razonSocial}
              {c.estado === "PROSPECTO" && <span className="ml-2 text-xs text-muted-foreground">Prospecto</span>}
            </Dato>
            <Dato etiqueta="RUC / Cédula / NIT">
              <Mono>{c.identificacion}</Mono>
            </Dato>
            <Dato etiqueta="Contacto">{c.contacto ?? "—"}</Dato>
            <Dato etiqueta="Teléfono">{c.telefono ?? "—"}</Dato>
            <Dato etiqueta="Correo">{c.correo ?? "—"}</Dato>
            <Dato etiqueta="Dirección">{c.direccion ?? "—"}</Dato>
          </dl>
        </Card>

        <Adjuntos exp={exp} />
      </div>

      <aside className="flex flex-col gap-4">
        {exp.cotizacion ? (
          <Card>
            <CardTitle className="mb-2">Cotización</CardTitle>
            <p className="mb-4 text-sm">
              <Mono>{exp.cotizacion.numero}</Mono> · {usd(exp.cotizacion.total)}
            </p>
            <Button asChild variant="outline" className="w-full">
              <Link to="/expedientes/$id/cotizacion" params={{ id: String(exp.id) }}>
                Ver cotización <ArrowRightIcon aria-hidden />
              </Link>
            </Button>
          </Card>
        ) : (
          exp.acciones.cotizar && (
            <Card>
              <CardTitle className="mb-2">Siguiente paso</CardTitle>
              <CardDescription className="mb-4">
                Arme la cotización: hereda cliente, carga, peso, volumen y fecha sin volver a escribirlos.
              </CardDescription>
              <Button asChild variant="accent" className="w-full">
                <Link to="/expedientes/$id/cotizacion" params={{ id: String(exp.id) }}>
                  Armar cotización <ArrowRightIcon aria-hidden />
                </Link>
              </Button>
            </Card>
          )
        )}
        {exp.estado === "APROBADO" && (
          <Aviso tono="ok" titulo="Solicitud aprobada">
            {exp.decididoPor?.nombre} · {fechaHora(exp.decididoEn)}
          </Aviso>
        )}
      </aside>
    </div>
  );
}

function Adjuntos({ exp }: { exp: Expediente }) {
  const [error, setError] = useState<string | null>(null);
  const subir = useMutation({
    mutationFn: (archivo: File) => api.subir(`/expedientes/${exp.id}/adjuntos`, archivo),
    onError: (e) => setError(mensajeDeError(e)),
    onSuccess: () => setError(null),
  });

  return (
    <Card>
      <CardHeader>
        <div>
          <CardTitle>Respaldos del expediente</CardTitle>
          <CardDescription>Correos y documentos del cliente en PDF o .eml.</CardDescription>
        </div>
        {exp.acciones.adjuntar && (
          <Button variant="outline" size="sm" asChild>
            <label className="cursor-pointer">
              <PaperclipIcon aria-hidden /> {subir.isPending ? "Subiendo…" : "Adjuntar"}
              <input
                type="file"
                accept=".pdf,.eml,application/pdf,message/rfc822"
                className="sr-only"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) subir.mutate(f);
                  e.target.value = "";
                }}
              />
            </label>
          </Button>
        )}
      </CardHeader>
      {error && (
        <Aviso tono="no" className="mb-3">
          {error}
        </Aviso>
      )}
      {exp.adjuntos.length === 0 ? (
        <CardDescription>Sin adjuntos.</CardDescription>
      ) : (
        <ul className="divide-y divide-linea">
          {exp.adjuntos.map((a) => (
            <li key={a.id} className="flex flex-wrap items-center justify-between gap-3 py-2.5 text-sm">
              <div>
                <p className="font-medium">{a.nombreArchivo}</p>
                <p className="text-xs text-muted-foreground">
                  {a.tipo === "ACEPTACION" ? "Aceptación del cliente" : "Respaldo de la solicitud"} ·{" "}
                  {a.subidoPor?.nombre} · {fechaHora(a.subidoEn)} · {Math.max(1, Math.round(a.tamano / 1024))} KB
                </p>
              </div>
              <Button
                variant="ghost"
                size="sm"
                onClick={() =>
                  api
                    .descargar(`/expedientes/${exp.id}/adjuntos/${a.id}`, a.nombreArchivo)
                    .catch((e) => setError(mensajeDeError(e)))
                }
              >
                <DownloadIcon aria-hidden /> Descargar
              </Button>
            </li>
          ))}
        </ul>
      )}
    </Card>
  );
}
