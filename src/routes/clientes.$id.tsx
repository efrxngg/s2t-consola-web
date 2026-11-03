import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckCircle2Icon, DownloadIcon, PencilIcon, UploadIcon } from "lucide-react";
import { useState } from "react";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Cargando, Dato, EncabezadoPagina, Mono } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Table, Td, Th } from "@/components/ui/table";
import { useSesion } from "@/hooks/sesion";
import { fecha, fechaHora } from "@/lib/formato";
import { DialogoCliente, EstadoClienteBadge, EstadoDocumentoBadge } from "./-clientes/comun";
import { DialogoDocumento } from "./-clientes/DialogoDocumento";
import type { DocumentoCliente, FichaCliente } from "./-clientes/tipos";
import { useCondicionesPago } from "./-parametrizacion/condiciones";

export const Route = createFileRoute("/clientes/$id")({ component: FichaClientePagina });

function FichaClientePagina() {
  const { id } = Route.useParams();
  const { sesion, puede } = useSesion();
  const ficha = useQuery({ queryKey: ["cliente", id], queryFn: () => api.get<FichaCliente>(`/clientes/${id}`) });
  const [editando, setEditando] = useState(false);
  const [documento, setDocumento] = useState<DocumentoCliente | null>(null);
  const [error, setError] = useState<string | null>(null);

  const subir = useMutation({
    mutationFn: ({ tipoId, archivo }: { tipoId: number; archivo: File }) =>
      api.subir(`/clientes/${id}/documentos/${tipoId}/archivo`, archivo),
    onSuccess: () => setError(null),
    onError: (e) => setError(mensajeDeError(e)),
  });
  const registrar = useMutation({
    mutationFn: () => api.post<FichaCliente>(`/clientes/${id}/registro`),
    onSuccess: () => setError(null),
    onError: (e) => setError(mensajeDeError(e)),
  });

  if (sesion && !puede("solicitud.ver")) return <Aviso tono="info">Su rol no consulta clientes.</Aviso>;
  if (ficha.isLoading) return <Cargando />;
  if (ficha.error || !ficha.data) {
    return (
      <Aviso tono="no" titulo="No se pudo abrir el cliente">
        {mensajeDeError(ficha.error)} <Link to="/clientes">Volver a clientes</Link>
      </Aviso>
    );
  }

  const c = ficha.data;
  const mantener = puede("solicitud.crear", "solicitud.editar");
  const cargados = c.documentos.filter((d) => d.documento?.tieneArchivo).length;

  return (
    <>
      <EncabezadoPagina
        antetitulo={
          <>
            <Link to="/clientes" className="hover:underline">
              Clientes
            </Link>{" "}
            / Ficha
          </>
        }
        titulo={
          <span className="flex flex-wrap items-center gap-3">
            {c.razonSocial}
            <EstadoClienteBadge estado={c.estado} />
          </span>
        }
        acciones={
          mantener && (
            <Button variant="outline" onClick={() => setEditando(true)}>
              <PencilIcon aria-hidden /> Editar datos
            </Button>
          )
        }
      >
        {c.estado === "REGISTRADO"
          ? c.registradoEn
            ? `Registrado por ${c.registradoPorNombre ?? "—"} el ${fechaHora(c.registradoEn)}`
            : "Cliente registrado"
          : `Prospecto desde el ${fechaHora(c.creadoEn)}`}
      </EncabezadoPagina>

      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
        <div className="flex flex-col gap-6">
          <Card>
            <CardTitle className="mb-4">Datos del cliente</CardTitle>
            <dl className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Dato etiqueta="Razón social">{c.razonSocial}</Dato>
              <Dato etiqueta="RUC / Cédula / NIT">
                <Mono>{c.identificacion}</Mono>
              </Dato>
              <Dato etiqueta="Dirección">{c.direccion ?? "—"}</Dato>
              <Dato etiqueta="Contacto">{c.contacto ?? "—"}</Dato>
              <Dato etiqueta="Teléfono">{c.telefono ?? "—"}</Dato>
              <Dato etiqueta="Correo">{c.correo ?? "—"}</Dato>
            </dl>
          </Card>

          <Card className="p-0">
            <CardHeader className="mb-0 border-b p-4">
              <div>
                <CardTitle>Documentos asociados</CardTitle>
                <CardDescription>
                  {cargados} de {c.documentos.length} con archivo. PDF, JPG o PNG de hasta 10 MB.
                </CardDescription>
              </div>
            </CardHeader>
            {error && (
              <div className="p-4 pb-0">
                <Aviso tono="no">{error}</Aviso>
              </div>
            )}
            <Table>
              <thead>
                <tr>
                  <Th>Documento</Th>
                  <Th>Número</Th>
                  <Th>Vence</Th>
                  <Th>Estado</Th>
                  <Th>Archivo</Th>
                  {mantener && <Th className="text-right">Acciones</Th>}
                </tr>
              </thead>
              <tbody>
                {c.documentos.map((d) => (
                  <tr key={d.tipo.id}>
                    <Td>
                      {d.tipo.nombre}
                      <div className="text-xs text-muted-foreground">
                        {d.tipo.obligatorio ? "Obligatorio" : "Opcional"}
                      </div>
                    </Td>
                    <Td>{d.documento?.numero ? <Mono>{d.documento.numero}</Mono> : "—"}</Td>
                    <Td>{d.tipo.conVencimiento ? fecha(d.documento?.vence) : "No vence"}</Td>
                    <Td>
                      <EstadoDocumentoBadge estado={d.estado} />
                    </Td>
                    <Td>
                      <div className="flex flex-wrap items-center gap-1">
                        {d.documento?.tieneArchivo ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            aria-label={`Descargar ${d.tipo.nombre}`}
                            title={d.documento.archivoNombre ?? undefined}
                            onClick={() =>
                              api
                                .descargar(
                                  `/clientes/${c.id}/documentos/${d.tipo.id}/archivo`,
                                  d.documento?.archivoNombre ?? "documento",
                                )
                                .catch((e) => setError(mensajeDeError(e)))
                            }
                          >
                            <DownloadIcon aria-hidden /> Descargar
                          </Button>
                        ) : (
                          <span className="text-xs text-muted-foreground">Sin archivo</span>
                        )}
                        {mantener && (
                          <Button variant="ghost" size="sm" asChild>
                            <label className="cursor-pointer" aria-label={`Subir archivo de ${d.tipo.nombre}`}>
                              <UploadIcon aria-hidden />
                              {subir.isPending && subir.variables?.tipoId === d.tipo.id
                                ? "Subiendo…"
                                : d.documento?.tieneArchivo
                                  ? "Reemplazar"
                                  : "Subir"}
                              <input
                                type="file"
                                accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png"
                                className="sr-only"
                                onChange={(e) => {
                                  const archivo = e.target.files?.[0];
                                  if (archivo) subir.mutate({ tipoId: d.tipo.id, archivo });
                                  e.target.value = "";
                                }}
                              />
                            </label>
                          </Button>
                        )}
                      </div>
                    </Td>
                    {mantener && (
                      <Td>
                        <Button
                          variant="outline"
                          size="sm"
                          aria-label={`Registrar datos de ${d.tipo.nombre}`}
                          onClick={() => setDocumento(d)}
                        >
                          {d.documento ? "Actualizar" : "Registrar"}
                        </Button>
                      </Td>
                    )}
                  </tr>
                ))}
              </tbody>
            </Table>
          </Card>
        </div>

        <aside className="flex flex-col gap-4">
          {c.estado === "PROSPECTO" ? (
            <Card>
              <CardTitle className="mb-2">Pasar a Registrado</CardTitle>
              {c.faltantesParaRegistrar.length ? (
                <>
                  <CardDescription className="mb-3">
                    Faltan {c.faltantesParaRegistrar.length} documento(s) cargados y vigentes:
                  </CardDescription>
                  <ul className="mb-4 flex list-disc flex-col gap-1 pl-5 text-sm">
                    {c.faltantesParaRegistrar.map((f) => (
                      <li key={f}>{f}</li>
                    ))}
                  </ul>
                </>
              ) : (
                <CardDescription className="mb-4">
                  Todos los documentos obligatorios están cargados y vigentes.
                </CardDescription>
              )}
              {mantener && (
                <Button
                  variant="accent"
                  className="w-full"
                  disabled={c.faltantesParaRegistrar.length > 0 || registrar.isPending}
                  onClick={() => registrar.mutate()}
                >
                  {registrar.isPending ? "Registrando…" : "Pasar a Registrado"}
                </Button>
              )}
            </Card>
          ) : (
            <Aviso tono="ok" titulo="Cliente registrado">
              {c.faltantesParaRegistrar.length
                ? `Tiene ${c.faltantesParaRegistrar.length} documento(s) por completar o renovar.`
                : "Sus documentos obligatorios están al día."}
            </Aviso>
          )}
          <CreditoAutorizado cliente={c} editable={puede("param.tarifas.editar")} />
          <Card>
            <CardTitle className="mb-2 flex items-center gap-2">
              <CheckCircle2Icon className="size-4 text-ok-foreground" aria-hidden /> Formato 4 · Registro cliente
            </CardTitle>
            <CardDescription>
              Los documentos con vencimiento avisan en el tablero cuando entran en su ventana de alerta.
            </CardDescription>
          </Card>
        </aside>
      </div>

      <DialogoCliente
        abierto={editando}
        onOpenChange={setEditando}
        titulo="Editar cliente"
        descripcion="Los cambios quedan en la auditoría."
        inicial={c}
        onGuardar={(datos) => api.put(`/clientes/${c.id}`, datos)}
      />
      <DialogoDocumento
        fila={documento}
        onCerrar={() => setDocumento(null)}
        onGuardar={(datos) => api.put(`/clientes/${c.id}/documentos`, datos)}
      />
    </>
  );
}

/**
 * Formas de pago a crédito que Gerencia le autoriza al cliente (su límite de crédito). Las de
 * contado o anticipo valen siempre; otra forma de pago en una cotización pasa por Gerencia.
 */
function CreditoAutorizado({ cliente, editable }: { cliente: FichaCliente; editable: boolean }) {
  const condiciones = useCondicionesPago();
  const [marcadas, setMarcadas] = useState<number[]>(cliente.condicionesPagoIds);
  const [aviso, setAviso] = useState<string | null>(null);
  const guardar = useMutation({
    mutationFn: () => api.put(`/clientes/${cliente.id}/condiciones-pago`, { condicionesPagoIds: marcadas }),
    onSuccess: () => setAviso("Crédito guardado."),
    onError: (e) => setAviso(mensajeDeError(e)),
  });
  const credito = (condiciones.data ?? []).filter(
    (x) => x.dias > 0 && (x.activo || cliente.condicionesPagoIds.includes(x.id)),
  );
  const cambiado = [...marcadas].sort().join() !== [...cliente.condicionesPagoIds].sort().join();
  return (
    <Card>
      <CardTitle className="mb-2">Crédito autorizado</CardTitle>
      <CardDescription className="mb-3">
        Formas de pago a crédito que se le pueden ofrecer sin aprobación. Contado y anticipo valen siempre.
      </CardDescription>
      {credito.length === 0 && <p className="text-sm text-muted-foreground">No hay formas de pago a crédito.</p>}
      <div className="flex flex-col gap-2">
        {credito.map((x) => (
          <label key={x.id} className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              disabled={!editable}
              checked={marcadas.includes(x.id)}
              onChange={(e) => setMarcadas((xs) => (e.target.checked ? [...xs, x.id] : xs.filter((y) => y !== x.id)))}
            />
            {x.nombre}
            {x.recargoPorcentaje && (
              <span className="text-xs text-muted-foreground">· recargo {x.recargoPorcentaje.replace(".", ",")} %</span>
            )}
          </label>
        ))}
      </div>
      {editable ? (
        <Button
          size="sm"
          className="mt-3"
          disabled={!cambiado || guardar.isPending}
          onClick={() => {
            setAviso(null);
            guardar.mutate();
          }}
        >
          Guardar crédito
        </Button>
      ) : (
        <p className="mt-3 text-xs text-muted-foreground">Lo autoriza Gerencia (permiso param.tarifas.editar).</p>
      )}
      {aviso && <p className="mt-2 text-xs text-muted-foreground">{aviso}</p>}
    </Card>
  );
}
