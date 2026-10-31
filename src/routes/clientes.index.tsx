import { useQuery } from "@tanstack/react-query";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { PlusIcon, SearchIcon } from "lucide-react";
import { useEffect, useState } from "react";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { Aviso, Cargando, EncabezadoPagina, Mono } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input, Select } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { useSesion } from "@/hooks/sesion";
import { DialogoCliente, EstadoClienteBadge } from "./-clientes/comun";
import type { ClienteResumen, FichaCliente } from "./-clientes/tipos";

export const Route = createFileRoute("/clientes/")({
  validateSearch: v.object({ q: v.optional(v.string()), estado: v.optional(v.picklist(["PROSPECTO", "REGISTRADO"])) }),
  component: Clientes,
});

function Clientes() {
  const { q, estado } = Route.useSearch();
  const navigate = useNavigate({ from: "/clientes/" });
  const { sesion, puede } = useSesion();
  const [texto, setTexto] = useState(q ?? "");
  const [nuevo, setNuevo] = useState(false);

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
  const clientes = useQuery({
    queryKey: ["clientes", "registro", q, estado],
    queryFn: () => api.get<ClienteResumen[]>(`/clientes${params.size ? `?${params}` : ""}`),
    placeholderData: (previo) => previo,
    enabled: puede("solicitud.ver"),
  });

  if (sesion && !puede("solicitud.ver")) return <Aviso tono="info">Su rol no consulta clientes.</Aviso>;
  const mantener = puede("solicitud.crear", "solicitud.editar");

  return (
    <>
      <EncabezadoPagina
        antetitulo="Registro de clientes"
        titulo="Clientes"
        acciones={
          mantener && (
            <Button variant="accent" onClick={() => setNuevo(true)}>
              <PlusIcon aria-hidden /> Nuevo cliente
            </Button>
          )
        }
      >
        Un cliente nuevo entra como prospecto y pasa a Registrado cuando sus 9 documentos están cargados y vigentes.
      </EncabezadoPagina>

      <Card className="p-0">
        <div className="flex flex-wrap items-center gap-3 border-b p-4">
          <label className="relative w-full max-w-sm">
            <span className="sr-only">Buscar cliente</span>
            <SearchIcon
              className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
              aria-hidden
            />
            <Input
              type="search"
              className="pl-9"
              placeholder="Razón social o identificación…"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
            />
          </label>
          <label className="flex items-center gap-2 text-sm text-muted-foreground">
            Estado
            <Select
              className="w-44"
              value={estado ?? ""}
              onChange={(e) =>
                navigate({
                  search: (s) => ({
                    ...s,
                    estado: (e.target.value || undefined) as "PROSPECTO" | "REGISTRADO" | undefined,
                  }),
                })
              }
            >
              <option value="">Todos</option>
              <option value="PROSPECTO">Prospecto</option>
              <option value="REGISTRADO">Registrado</option>
            </Select>
          </label>
        </div>

        {clientes.isLoading && <Cargando />}
        {clientes.error && (
          <div className="p-4">
            <Aviso tono="no">{mensajeDeError(clientes.error)}</Aviso>
          </div>
        )}
        {clientes.data && clientes.data.length === 0 && (
          <p className="px-4 py-12 text-center text-sm text-muted-foreground">
            {q || estado ? "Ningún cliente coincide con la búsqueda." : "Todavía no hay clientes registrados."}
          </p>
        )}
        {clientes.data && clientes.data.length > 0 && (
          <Table>
            <thead>
              <tr>
                <Th>Cliente</Th>
                <Th>RUC / Cédula / NIT</Th>
                <Th>Contacto</Th>
                <Th>Estado</Th>
                <Th>Documentos</Th>
              </tr>
            </thead>
            <tbody>
              {clientes.data.map((c) => (
                <tr key={c.id} className="hover:bg-muted/60">
                  <Td>
                    <Link
                      to="/clientes/$id"
                      params={{ id: String(c.id) }}
                      className="font-medium text-[#1F5F8B] hover:underline"
                    >
                      {c.razonSocial}
                    </Link>
                    {c.direccion && <div className="text-xs text-muted-foreground">{c.direccion}</div>}
                  </Td>
                  <Td>
                    <Mono>{c.identificacion}</Mono>
                  </Td>
                  <Td>
                    {c.contacto ?? "—"}
                    <div className="text-xs text-muted-foreground">
                      {[c.telefono, c.correo].filter(Boolean).join(" · ") || "Sin teléfono ni correo"}
                    </div>
                  </Td>
                  <Td>
                    <EstadoClienteBadge estado={c.estado} />
                  </Td>
                  <Td>
                    <span className="text-sm">
                      {c.documentos.vigentes} de {c.documentos.total} vigentes
                    </span>
                    {c.documentos.vencidos > 0 && (
                      <Badge variant="no" className="ml-2">
                        {c.documentos.vencidos} vencido{c.documentos.vencidos === 1 ? "" : "s"}
                      </Badge>
                    )}
                  </Td>
                </tr>
              ))}
            </tbody>
          </Table>
        )}
      </Card>

      <DialogoCliente
        abierto={nuevo}
        onOpenChange={setNuevo}
        titulo="Nuevo cliente"
        descripcion="Entra como prospecto. Después se cargan sus 9 documentos en la ficha."
        onGuardar={async (datos) => {
          const ficha = await api.post<FichaCliente>("/clientes", datos);
          navigate({ to: "/clientes/$id", params: { id: String(ficha.id) } });
        }}
      />
    </>
  );
}
