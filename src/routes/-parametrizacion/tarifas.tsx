import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, mensajeDeError } from "@/api/cliente";
import { BotonIcono } from "@/components/BotonIcono";
import { Aviso, Campo, Cargando } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { fechaOpcional } from "@/lib/esquemas";
import { aDecimal, fecha, fechaHora, hoyEcuador, monto, SERVICIOS, usd } from "@/lib/formato";
import { esFechaReal } from "@/lib/validaciones";
import { DialogoFormulario, Seccion, Subpestanas, useAccion } from "./comun";
import type { CambioTarifa, Impuesto, MatrizTarifas, Tarifa } from "./tipos";

type Celda = { ruta: { id: number; nombre: string }; tipo: { id: number; nombre: string }; tarifa: Tarifa | null };

/** Tarifas por ruta y tipo de vehículo (R14, R24) e IVA por tipo de servicio. Solo Gerencia las cambia. */
export function PestanaTarifas({ editable }: { editable: boolean }) {
  const matriz = useQuery({ queryKey: ["tarifas"], queryFn: () => api.get<MatrizTarifas>("/tarifas") });
  const [celda, setCelda] = useState<Celda | null>(null);

  return (
    <>
      <Subpestanas
        etiqueta="Tarifas e IVA"
        pestanas={[
          {
            id: "tarifas",
            etiqueta: "Tarifas",
            contenido: (
              <Seccion
                titulo="Tarifa de flete por ruta y tipo de vehículo (USD)"
                descripcion={
                  editable
                    ? "Es el valor que se propone en la cotización. Cada cambio guarda el valor anterior, el usuario y la fecha, y aplica solo a cotizaciones nuevas."
                    : "Es el valor que se propone en la cotización. Solo Gerencia lo cambia."
                }
              >
                {matriz.isLoading && <Cargando />}
                {matriz.error && (
                  <div className="p-4">
                    <Aviso tono="no">{mensajeDeError(matriz.error)}</Aviso>
                  </div>
                )}
                {matriz.data && (
                  <Table>
                    <thead>
                      <tr>
                        <Th>Ruta</Th>
                        {matriz.data.tipos.map((t) => (
                          <Th key={t.id} className="normal-case tracking-normal">
                            {t.nombre}
                          </Th>
                        ))}
                      </tr>
                    </thead>
                    <tbody>
                      {matriz.data.filas.map((f) => (
                        <tr key={f.ruta.id}>
                          <Td className="font-medium">
                            {f.ruta.nombre}
                            <div className="text-xs font-normal text-muted-foreground">
                              {SERVICIOS[f.ruta.servicio]}
                              {!f.ruta.activo && " · inactiva"}
                            </div>
                          </Td>
                          {f.celdas.map((c) => {
                            const tipo = matriz.data.tipos.find((t) => t.id === c.tipoVehiculoId) ?? {
                              id: c.tipoVehiculoId,
                              nombre: "",
                            };
                            return (
                              <Td key={c.tipoVehiculoId}>
                                <button
                                  type="button"
                                  onClick={() => setCelda({ ruta: f.ruta, tipo, tarifa: c.tarifa })}
                                  disabled={!editable && !c.tarifa}
                                  className="group flex w-full flex-col items-start rounded px-2 py-1 text-left hover:bg-muted disabled:hover:bg-transparent"
                                  aria-label={`Tarifa ${f.ruta.nombre} ${tipo.nombre}`}
                                >
                                  {c.tarifa ? (
                                    <>
                                      <span className="font-medium tabular-nums">{monto(c.tarifa.valor)}</span>
                                      <span className="text-xs text-muted-foreground">
                                        Desde {fecha(c.tarifa.vigenciaDesde)}
                                        {c.tarifa.vigenciaHasta && ` hasta ${fecha(c.tarifa.vigenciaHasta)}`}
                                      </span>
                                    </>
                                  ) : (
                                    <span className="text-muted-foreground">
                                      Sin tarifa
                                      {editable && (
                                        <span className="ml-1 text-[#1F5F8B] group-hover:underline">· definir</span>
                                      )}
                                    </span>
                                  )}
                                </button>
                              </Td>
                            );
                          })}
                        </tr>
                      ))}
                    </tbody>
                  </Table>
                )}
                <p className="border-t px-4 py-3 text-xs text-muted-foreground">
                  Sin tarifa vigente, la cotización pide un valor manual que Gerencia aprueba antes de enviarla.
                </p>
              </Seccion>
            ),
          },
          { id: "iva", etiqueta: "IVA", contenido: <TablaIva editable={editable} /> },
        ]}
      />
      {celda && <DialogoTarifa celda={celda} editable={editable} alCerrar={() => setCelda(null)} />}
    </>
  );
}

const EsquemaTarifa = v.pipe(
  v.object({
    valor: v.pipe(
      v.string(),
      v.check((s) => {
        const n = aDecimal(s);
        return n != null && /^\d+(\.\d{1,2})?$/.test(n) && Number(n) > 0;
      }, "Valor mayor que cero, con hasta dos decimales"),
      v.check((s) => Number(aDecimal(s)) <= 1000000, "El valor no puede superar 1.000.000"),
    ),
    vigenciaDesde: v.pipe(v.string(), v.minLength(1, "Fecha obligatoria"), v.check(esFechaReal, "Fecha inválida")),
    vigenciaHasta: fechaOpcional,
  }),
  v.forward(
    v.partialCheck(
      [["vigenciaHasta"], ["vigenciaDesde"]],
      (d) => !d.vigenciaHasta || d.vigenciaHasta >= d.vigenciaDesde,
      "Termina antes de empezar",
    ),
    ["vigenciaHasta"],
  ),
);
type DatosTarifa = v.InferOutput<typeof EsquemaTarifa>;

function DialogoTarifa({ celda, editable, alCerrar }: { celda: Celda; editable: boolean; alCerrar: () => void }) {
  const form = useForm<DatosTarifa>({
    resolver: valibotResolver(EsquemaTarifa),
    criteriaMode: "all",
    defaultValues: {
      valor: celda.tarifa ? monto(celda.tarifa.valor) : "",
      vigenciaDesde: celda.tarifa?.vigenciaDesde ?? hoyEcuador(),
      vigenciaHasta: celda.tarifa?.vigenciaHasta ?? "",
    },
  });
  const accion = useAccion(
    (d: DatosTarifa) =>
      api.put("/tarifas", {
        rutaId: celda.ruta.id,
        tipoVehiculoId: celda.tipo.id,
        valor: aDecimal(d.valor),
        vigenciaDesde: d.vigenciaDesde,
        vigenciaHasta: d.vigenciaHasta || null,
      }),
    alCerrar,
  );
  const historial = useQuery({
    queryKey: ["tarifas", "historial", celda.tarifa?.id],
    queryFn: () => api.get<CambioTarifa[]>(`/tarifas/${celda.tarifa?.id}/historial`),
    enabled: celda.tarifa != null,
  });
  const e = form.formState.errors;

  const tablaHistorial = celda.tarifa && (
    <div className="flex flex-col gap-2">
      <h3 className="text-sm font-semibold">Historial de cambios</h3>
      {historial.isLoading && <Cargando />}
      {historial.data && (
        <Table>
          <thead>
            <tr>
              <Th>Fecha</Th>
              <Th>Usuario</Th>
              <Th>Anterior</Th>
              <Th>Nuevo</Th>
              <Th>Vigencia</Th>
            </tr>
          </thead>
          <tbody>
            {historial.data.map((h) => (
              <tr key={h.id}>
                <Td>{fechaHora(h.fecha)}</Td>
                <Td>{h.usuario}</Td>
                <Td className="tabular-nums">{h.valorAnterior ? monto(h.valorAnterior) : "—"}</Td>
                <Td className="tabular-nums">{monto(h.valorNuevo)}</Td>
                <Td>
                  {fecha(h.vigenciaDesde)}
                  {h.vigenciaHasta && ` – ${fecha(h.vigenciaHasta)}`}
                </Td>
              </tr>
            ))}
          </tbody>
        </Table>
      )}
    </div>
  );

  const titulo = `${celda.ruta.nombre} · ${celda.tipo.nombre}`;
  if (!editable) {
    return (
      <DialogoFormulario
        abierto
        onOpenChange={(a) => !a && alCerrar()}
        titulo={titulo}
        descripcion={celda.tarifa ? `Tarifa vigente: ${usd(celda.tarifa.valor)}` : undefined}
        enviando={false}
        error={null}
        textoGuardar="Cerrar"
        onSubmit={(ev) => {
          ev.preventDefault();
          alCerrar();
        }}
      >
        {tablaHistorial}
      </DialogoFormulario>
    );
  }

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={titulo}
      descripcion="El cambio aplica a cotizaciones nuevas; las existentes conservan la tarifa con que se cotizaron."
      enviando={accion.enviando}
      error={accion.error}
      textoGuardar="Guardar tarifa"
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <div className="grid gap-4 sm:grid-cols-3">
        <Campo etiqueta="Valor por viaje (USD)" error={e.valor?.message}>
          <Input inputMode="decimal" placeholder="1.830,00" {...form.register("valor")} aria-invalid={!!e.valor} />
        </Campo>
        <Campo etiqueta="Vigente desde" error={e.vigenciaDesde?.message}>
          <Input type="date" {...form.register("vigenciaDesde")} aria-invalid={!!e.vigenciaDesde} />
        </Campo>
        <Campo etiqueta="Vigente hasta" ayuda="Vacío = sin fecha de fin" error={e.vigenciaHasta?.message}>
          <Input type="date" {...form.register("vigenciaHasta")} aria-invalid={!!e.vigenciaHasta} />
        </Campo>
      </div>
      {tablaHistorial}
    </DialogoFormulario>
  );
}

function TablaIva({ editable }: { editable: boolean }) {
  const impuestos = useQuery({ queryKey: ["impuestos"], queryFn: () => api.get<Impuesto[]>("/impuestos") });
  const [editando, setEditando] = useState<Impuesto | null>(null);
  const orden = ["INTERNACIONAL", "NACIONAL"] as const;
  const lista = orden.map((s) => impuestos.data?.find((i) => i.servicio === s) ?? null);

  return (
    <Seccion
      titulo="IVA por tipo de servicio"
      descripcion="El transporte internacional se cotiza con IVA 0 %. El de rutas nacionales lo fija Contabilidad; mientras no esté definido, no se envían cotizaciones nacionales."
    >
      {impuestos.isLoading && <Cargando />}
      {impuestos.data && (
        <Table>
          <thead>
            <tr>
              <Th>Servicio</Th>
              <Th>IVA</Th>
              <Th>Vigente desde</Th>
              {editable && <Th className="text-right">Acciones</Th>}
            </tr>
          </thead>
          <tbody>
            {lista.map(
              (i) =>
                i && (
                  <tr key={i.servicio}>
                    <Td className="font-medium">{SERVICIOS[i.servicio]}</Td>
                    <Td>
                      {i.porcentaje == null ? <Badge variant="alerta">Sin definir</Badge> : `${monto(i.porcentaje)} %`}
                    </Td>
                    <Td>{fecha(i.vigenteDesde)}</Td>
                    {editable && (
                      <Td className="text-right">
                        <BotonIcono
                          icono={PencilIcon}
                          etiqueta={`Editar IVA ${SERVICIOS[i.servicio].toLowerCase()}`}
                          onClick={() => setEditando(i)}
                        />
                      </Td>
                    )}
                  </tr>
                ),
            )}
          </tbody>
        </Table>
      )}
      {editando && <DialogoIva impuesto={editando} alCerrar={() => setEditando(null)} />}
    </Seccion>
  );
}

function DialogoIva({ impuesto, alCerrar }: { impuesto: Impuesto; alCerrar: () => void }) {
  const [valor, setValor] = useState(impuesto.porcentaje == null ? "" : monto(impuesto.porcentaje));
  const normal = aDecimal(valor);
  const invalido = normal != null && !(/^\d+(\.\d{1,2})?$/.test(normal) && Number(normal) <= 100);
  const accion = useAccion(() => api.put(`/impuestos/${impuesto.servicio}`, { porcentaje: normal }), alCerrar);

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={`IVA del servicio ${SERVICIOS[impuesto.servicio].toLowerCase()}`}
      descripcion="Déjelo vacío si todavía no está definido. Aplica a cotizaciones nuevas."
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={(ev) => {
        ev.preventDefault();
        if (!invalido) accion.ejecutar(undefined);
      }}
    >
      <Campo
        etiqueta="Porcentaje de IVA"
        error={invalido ? "Entre 0 y 100, con hasta dos decimales" : undefined}
        className="max-w-xs"
      >
        <Input
          inputMode="decimal"
          value={valor}
          onChange={(ev) => setValor(ev.target.value)}
          aria-invalid={invalido}
          autoFocus
        />
      </Campo>
    </DialogoFormulario>
  );
}
