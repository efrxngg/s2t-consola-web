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
                  {mantener && (
                    <Th>
                      <span className="sr-only">Acciones</span>
                    </Th>
                  )}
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
