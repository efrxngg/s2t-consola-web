import { useMutation, useQuery } from "@tanstack/react-query";
import { createFileRoute, Link } from "@tanstack/react-router";
import { CheckIcon, MapIcon, PlusIcon, PrinterIcon, SendIcon, Trash2Icon, UploadIcon, XIcon } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { api, ErrorApi, mensajeDeError } from "@/api/cliente";
import type {
  CalculoCotizacion,
  Expediente,
  PuntoRuta,
  Ruta,
  RutaAlternativa,
  RutaCotizada,
  TipoVehiculo,
  UltimasCondiciones,
} from "@/api/tipos";
import { Aviso, Campo, Cargando, Dato, Mono } from "@/components/comunes";
import { DialogoMapaRuta } from "@/components/mapa/DialogoMapaRuta";
import { nombreLocalidad, SelectorLocalidad, useLocalidades } from "@/components/SelectorLocalidad";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input, Select, Textarea } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { errorMotivo, errorNumero, MENSAJE_MOTIVO } from "@/lib/esquemas";
import { aDecimal, cantidad, fecha, fechaHora, hoyEcuador, monto, SERVICIOS, toneladas, usd } from "@/lib/formato";
import { cn } from "@/lib/utils";
import { esFechaReal, normalizarTexto, tieneLetras } from "@/lib/validaciones";
import { useExpedienteActual } from "./-expediente/datos";
import { VistaImprimible } from "./-expediente/VistaImprimible";
import { FormularioRuta } from "./-parametrizacion/rutas";

export const Route = createFileRoute("/expedientes/$id/cotizacion")({ component: PasoCotizacion });

type Linea = { clave: number; descripcion: string; cantidad: string; valorUnitario: string };
type Borrador = {
  rutaId: number | null;
  especial: boolean;
  especialOrigen: string;
  especialDestino: string;
  // Punto elegido en el mapa para un extremo de la ruta especial que no está en el catálogo.
  especialOrigenPunto: Punto | null;
  especialDestinoPunto: Punto | null;
  especialFrontera: string;
  tipoVehiculoId: number | null;
  valorAjustado: string;
  lineas: Linea[];
  vigenciaDias: string;
  /** Forma de pago del catálogo; las que no están autorizadas pasan por Gerencia. */
  condicionPagoId: number | null;
};

type Punto = { latitud: number; longitud: number };
const punto = (p?: { latitud?: number | null; longitud?: number | null } | null): Punto | null =>
  p?.latitud != null && p.longitud != null ? { latitud: p.latitud, longitud: p.longitud } : null;

let secuencia = 0;

/**
 * Rubros del formato «2. Modelo cotización» además del servicio de transporte. Sin valor no se
 * guardan ni suman: quedan como guía para quien cotiza.
 */
function rubrosSugeridos(custodia: boolean): Linea[] {
  return ["Cargue y descargue", ...(custodia ? ["Custodia"] : []), "Otros servicios"].map((descripcion) => ({
    clave: ++secuencia,
    descripcion,
    cantidad: "1",
    valorUnitario: "",
  }));
}
const local = (x: string | null | undefined) => (x ? x.replace(".", ",") : "");

function borradorInicial(exp: Expediente): Borrador {
  const c = exp.cotizacion;
  return {
    rutaId: c ? c.ruta.rutaId : (exp.rutaSugerida?.id ?? null),
    especial: c ? c.ruta.especial : !exp.rutaSugerida,
    especialOrigen: c?.ruta.especial ? (c.ruta.tramos[0] ?? "") : exp.solicitud.origen,
    especialDestino: c?.ruta.especial ? (c.ruta.tramos.at(-1) ?? "") : exp.solicitud.destino,
    // Sin punto, la API toma el del catálogo o el que se guardó con la solicitud.
    especialOrigenPunto: c?.ruta.especial ? punto(c.ruta.puntos?.[0]) : null,
    especialDestinoPunto: c?.ruta.especial ? punto(c.ruta.puntos?.at(-1)) : null,
    especialFrontera: c?.ruta.frontera ?? "",
    tipoVehiculoId: c?.tipoVehiculoId ?? null,
    valorAjustado: c?.valorManual || c?.valorAjustado ? local(c?.valorAjustado) : "",
    lineas: c
      ? c.lineas.map((l) => ({
          clave: ++secuencia,
          descripcion: l.descripcion,
          cantidad: local(l.cantidad),
          valorUnitario: local(l.valorUnitario),
        }))
      : rubrosSugeridos(exp.solicitud.requiereCustodia),
    vigenciaDias: c?.vigenciaDias != null ? String(c.vigenciaDias) : "",
    condicionPagoId: c?.condicionPagoId ?? null,
  };
}

/** Valores habituales para lo que el formato «2. Modelo cotización» deja en blanco. */
const VIGENCIAS_HABITUALES = [8, 15, 30];

type Sugerencia = { valor: string; etiqueta: string; titulo?: string };

/** Sin repetir valores: queda la primera sugerencia de cada uno (la del cliente va antes). */
function sinRepetir(lista: Sugerencia[]) {
  const vistos = new Set<string>();
  return lista.filter((s) => {
    const clave = s.valor.trim().toLowerCase();
    if (!clave || vistos.has(clave)) return false;
    vistos.add(clave);
    return true;
  });
}

/** Valores para llenar un campo de un clic; el que ya está escrito se ve marcado. */
function Sugerencias({
  campo,
  actual,
  opciones,
  alElegir,
}: {
  campo: string;
  actual: string;
  opciones: Sugerencia[];
  alElegir: (valor: string) => void;
}) {
  if (!opciones.length) return null;
  return (
    <fieldset aria-label={`Sugerencias para ${campo}`} className="mt-2 flex flex-wrap gap-1.5">
      {opciones.map((o) => {
        const elegida = actual.trim().toLowerCase() === o.valor.toLowerCase();
        return (
          <button
            key={o.valor}
            type="button"
            title={o.titulo}
            aria-pressed={elegida}
            onClick={() => alElegir(o.valor)}
            className={cn(
              "rounded-full border px-2.5 py-0.5 text-xs transition-colors",
              elegida
                ? "border-primary bg-primary text-primary-foreground"
                : "bg-background text-muted-foreground hover:border-primary hover:text-foreground",
            )}
          >
            {o.etiqueta}
          </button>
        );
      })}
    </fieldset>
  );
}

const entero = (x: string) => (/^\d+$/.test(x.trim()) ? Number(x.trim()) : null);

function aCuerpo(b: Borrador, servicio: Expediente["solicitud"]["servicio"]) {
  return {
    rutaId: b.especial ? null : b.rutaId,
    rutaEspecial: b.especial
      ? {
          origen: b.especialOrigen,
          destino: b.especialDestino,
          tramos: [],
          servicio,
          frontera: b.especialFrontera || null,
          distanciaKm: null,
          origenLatitud: b.especialOrigenPunto?.latitud ?? null,
          origenLongitud: b.especialOrigenPunto?.longitud ?? null,
          destinoLatitud: b.especialDestinoPunto?.latitud ?? null,
          destinoLongitud: b.especialDestinoPunto?.longitud ?? null,
        }
      : null,
    tipoVehiculoId: b.tipoVehiculoId as number,
    valorAjustado: aDecimal(b.valorAjustado),
    lineas: b.lineas
      .filter((l) => l.descripcion.trim() && aDecimal(l.cantidad) && aDecimal(l.valorUnitario))
      .map((l) => ({
        descripcion: l.descripcion.trim(),
        cantidad: aDecimal(l.cantidad) as string,
        valorUnitario: aDecimal(l.valorUnitario) as string,
      })),
    vigenciaDias: entero(b.vigenciaDias),
    condicionPagoId: b.condicionPagoId,
    formaPago: null,
  };
}

type ErroresBorrador = {
  valorAjustado?: string;
  vigenciaDias?: string;
  destinoEspecial?: string;
  lineas: Record<number, { descripcion?: string; cantidad?: string; valorUnitario?: string }>;
  hay: boolean;
};

/** Un rubro sin valor unitario es solo una guía y no se valida; con valor, todo el rubro debe ser coherente. */
function validarBorrador(b: Borrador): ErroresBorrador {
  const errores: ErroresBorrador = { lineas: {}, hay: false };
  if (b.valorAjustado.trim()) errores.valorAjustado = errorNumero(b.valorAjustado, { mayorQue: 0 }, "El valor");
  if (b.vigenciaDias.trim() && !(/^[0-9]+$/.test(b.vigenciaDias.trim()) && Number(b.vigenciaDias) >= 1)) {
    errores.vigenciaDias = "Indique un número entero de días, 1 o más";
  }
  if (
    b.especial &&
    b.especialOrigen.trim() &&
    normalizarTexto(b.especialOrigen) === normalizarTexto(b.especialDestino)
  ) {
    errores.destinoEspecial = "El origen y el destino no pueden ser el mismo";
  }
  for (const l of b.lineas) {
    if (!l.valorUnitario.trim()) continue;
    const e: ErroresBorrador["lineas"][number] = {
      descripcion: tieneLetras(l.descripcion) ? undefined : "Describa el rubro",
      cantidad: l.cantidad.trim() ? errorNumero(l.cantidad, { mayorQue: 0 }, "La cantidad") : "Indique la cantidad",
      valorUnitario: errorNumero(l.valorUnitario, { min: 0 }, "El valor"),
    };
    if (e.descripcion || e.cantidad || e.valorUnitario) errores.lineas[l.clave] = e;
  }
  errores.hay = !!(
    errores.valorAjustado ||
    errores.vigenciaDias ||
    errores.destinoEspecial ||
    Object.keys(errores.lineas).length
  );
  return errores;
}

function useDiferido<T>(valor: T, ms = 350) {
  const [diferido, setDiferido] = useState(valor);
  useEffect(() => {
    const t = setTimeout(() => setDiferido(valor), ms);
    return () => clearTimeout(t);
  }, [valor, ms]);
  return diferido;
}

function ErrorCampo({ texto }: { texto?: string }) {
  return texto ? (
    <p role="alert" className="mt-1 text-left text-xs text-destructive">
      {texto}
    </p>
  ) : null;
}

function PasoCotizacion() {
  const exp = useExpedienteActual();
  const editable = exp.acciones.cotizar;
  const [b, setB] = useState<Borrador>(() => borradorInicial(exp));
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [imprimir, setImprimir] = useState(false);
  const [verMapa, setVerMapa] = useState(false);
  // Con la ruta de la solicitud a la vista, las demás se muestran solo al pedir «Cambiar ruta».
  const [otraRuta, setOtraRuta] = useState(false);
  const cambiar = (parcial: Partial<Borrador>) => setB((x) => ({ ...x, ...parcial }));
  const errores = validarBorrador(b);
  const hayErrores = editable && errores.hay;

  // Las que se cotizan hoy, más el recorrido de un solo uso de este expediente si lo tiene.
  const rutas = useQuery({
    queryKey: ["rutas", "activas", exp.id],
    queryFn: () => api.get<Ruta[]>(`/rutas?activas=true&expedienteId=${exp.id}`),
  });
  const tipos = useQuery({ queryKey: ["tipos-vehiculo"], queryFn: () => api.get<TipoVehiculo[]>("/tipos-vehiculo") });
  const localidades = useLocalidades();
  const listaLocalidades = localidades.data ?? [];
  const fronteras = listaLocalidades.filter((l) => l.tipo === "FRONTERA");
  // La ruta especial guarda solo el nombre; si coincide con el catálogo se muestra como elegida.
  const idLocalidad = (texto: string) => listaLocalidades.find((l) => nombreLocalidad(l) === texto)?.id ?? null;

  // Solo rutas activas del mismo servicio; la ruta inactiva ya cotizada sigue visible.
  const rutasDelServicio = useMemo(() => {
    const lista = (rutas.data ?? []).filter((r) => r.servicio === exp.solicitud.servicio);
    const c = exp.cotizacion;
    if (c?.ruta.rutaId && !c.ruta.especial && !lista.some((r) => r.id === c.ruta.rutaId)) {
      lista.push({ id: c.ruta.rutaId, nombre: `${c.ruta.nombre} (inactiva)`, tramos: c.ruta.tramos } as Ruta);
    }
    return lista;
  }, [rutas.data, exp]);

  useEffect(() => {
    if (!editable) return;
    setB((x) => ({
      ...x,
      rutaId: x.rutaId ?? (x.especial ? null : (exp.rutaSugerida?.id ?? rutasDelServicio[0]?.id ?? null)),
      tipoVehiculoId: x.tipoVehiculoId ?? tipos.data?.find((t) => t.activo)?.id ?? null,
    }));
  }, [editable, rutasDelServicio, tipos.data, exp.rutaSugerida]);

  // Cuando Operaciones propone el recorrido (con equipo y flete) o Gerencia lo aprueba, el borrador
  // toma lo guardado: así guardar de nuevo no pisa esos valores ni vuelve a abrir la ruta.
  const propuestoEn = exp.cotizacion?.recorridoPropuestoEn;
  const rutaGuardadaId = exp.cotizacion?.ruta.rutaId;
  useEffect(() => {
    if (exp.cotizacion) setB(borradorInicial(exp));
  }, [propuestoEn, rutaGuardadaId]);

  const cuerpo = useDiferido(JSON.stringify(aCuerpo(b, exp.solicitud.servicio)));
  const listo = (b.especial ? b.especialOrigen && b.especialDestino : b.rutaId) && b.tipoVehiculoId;
  // El cálculo usa la copia diferida: solo sale cuando esa copia ya tiene ruta y tipo.
  const diferido = JSON.parse(cuerpo) as ReturnType<typeof aCuerpo>;
  const diferidoListo =
    (diferido.rutaId != null || (diferido.rutaEspecial?.origen && diferido.rutaEspecial.destino)) &&
    diferido.tipoVehiculoId != null;
  const calculo = useQuery({
    queryKey: ["calculo", exp.id, cuerpo],
    queryFn: () => api.post<CalculoCotizacion>(`/expedientes/${exp.id}/cotizacion/calculo`, diferido),
    enabled: editable && !!diferidoListo && !errores.hay,
    placeholderData: (previo) => previo,
  });

  const guardar = useMutation({
    mutationFn: () => api.put<Expediente>(`/expedientes/${exp.id}/cotizacion`, aCuerpo(b, exp.solicitud.servicio)),
    onSuccess: () => {
      setError(null);
      setAviso("Cotización guardada.");
    },
    onError: (e) => setError(mensajeDeError(e)),
  });
  const enviar = useMutation({
    mutationFn: async () => {
      if (editable) await api.put(`/expedientes/${exp.id}/cotizacion`, aCuerpo(b, exp.solicitud.servicio));
      return api.post<Expediente>(`/expedientes/${exp.id}/cotizacion/envio`);
    },
    onSuccess: () => {
      setError(null);
      setAviso("Cotización enviada al cliente. El expediente pasó a Cotizado.");
    },
    onError: (e) => setError(mensajeDeError(e)),
  });

  // Varias rutas autorizadas entre el origen y el destino de la solicitud: se comparan lado a lado.
  const { origenId, destinoId } = exp.solicitud;
  const alternativas = useQuery({
    queryKey: ["rutas-alternativas", origenId, destinoId, b.tipoVehiculoId],
    queryFn: () =>
      api.get<RutaAlternativa[]>(
        `/rutas/alternativas?origenId=${origenId}&destinoId=${destinoId}` +
          (b.tipoVehiculoId ? `&tipoVehiculoId=${b.tipoVehiculoId}` : ""),
      ),
    enabled: editable && origenId != null && destinoId != null,
    placeholderData: (previo) => previo,
  });
  const listaAlternativas = (alternativas.data ?? []).filter((x) => x.servicio === exp.solicitud.servicio);
  const comparar = listaAlternativas.length > 1;
  const esAlternativa = (id: number) => listaAlternativas.some((x) => x.id === id);

  // Lo que se le dio al cliente la última vez es la mejor pista para vigencia y forma de pago.
  const ultimas = useQuery({
    queryKey: ["ultimas-condiciones", exp.cliente.id, exp.id],
    queryFn: () =>
      api.get<UltimasCondiciones | null>(`/clientes/${exp.cliente.id}/ultimas-condiciones?excluir=${exp.id}`),
    enabled: editable,
  });

  const c = exp.cotizacion;
  const r = editable ? calculo.data : undefined;
  const u = ultimas.data;
  const deLaUltima = u ? `De la última cotización al cliente (${u.numero}, ${fecha(u.fecha)})` : undefined;
  // La vigencia se sugiere dentro del tope: el máximo de Gerencia o lo que les queda a la ruta y la tarifa.
  const tope = r?.vigencia.maxima;
  const dentroDelTope = (d: number) => tope == null || d <= tope;
  const sugerirVigencia = sinRepetir([
    ...(u?.vigenciaDias != null && dentroDelTope(u.vigenciaDias)
      ? [{ valor: String(u.vigenciaDias), etiqueta: `${u.vigenciaDias} días · la última`, titulo: deLaUltima }]
      : []),
    ...(r ? [{ valor: String(r.vigencia.porDefecto), etiqueta: `${r.vigencia.porDefecto} días · sugerida` }] : []),
    ...VIGENCIAS_HABITUALES.filter(dentroDelTope).map((d) => ({ valor: String(d), etiqueta: `${d} días` })),
    ...(tope != null ? [{ valor: String(tope), etiqueta: `${tope} días · máximo` }] : []),
  ]);
  // El tránsito es de Operaciones: el de la ruta o el del recorrido propuesto.
  const transito = r?.transitoDias ?? c?.transitoDias ?? null;
  const opcionesPago = r?.opcionesPago ?? [];
  const ultimaPermitida = u?.condicionPagoId != null && opcionesPago.some((o) => o.id === u.condicionPagoId);
  // El aviso se va cuando lo que tenía la última cotización ya está elegido.
  const usarUltimas =
    u &&
    ((u.vigenciaDias != null && dentroDelTope(u.vigenciaDias) && String(u.vigenciaDias) !== b.vigenciaDias.trim()) ||
      (ultimaPermitida && u.condicionPagoId !== b.condicionPagoId));
  const porDefecto = r?.vigencia.porDefecto;
  useEffect(() => {
    if (!c && porDefecto != null) setB((x) => (x.vigenciaDias ? x : { ...x, vigenciaDias: String(porDefecto) }));
  }, [c, porDefecto]);
  const ruta = r?.ruta ?? c?.ruta;
  const total = r?.calculo ?? (c ? { ...c, flete: c.valorAjustado ?? c.valorPropuesto, lineas: c.lineas } : null);
  const tipoNombre = r?.tipoVehiculo.nombre ?? c?.tipoVehiculoNombre;
  const sinCambiosGuardados = !c || JSON.stringify(aCuerpo(borradorInicial(exp), exp.solicitud.servicio)) !== cuerpo;

  if (!editable && !c) {
    return <Aviso tono="info">Todavía no hay cotización para este expediente.</Aviso>;
  }

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] gap-6 xl:grid-cols-[minmax(0,1fr)_340px]">
      <div className="flex flex-col gap-6">
        <Card>
          <CardHeader>
            <div>
              <CardTitle className="flex flex-wrap items-center gap-2">
                Cotización {c ? <Mono>{c.numero}</Mono> : <span className="text-muted-foreground">(nueva)</span>}
                {c && (
                  <Badge variant={c.estado === "BORRADOR" ? "neutro" : c.estado === "ENVIADA" ? "info" : "ok"}>
                    {c.estado === "BORRADOR" ? "Borrador" : c.estado === "ENVIADA" ? "Enviada" : "Aceptada"}
                  </Badge>
                )}
              </CardTitle>
              <CardDescription>Los datos vienen de la solicitud; no se vuelven a escribir.</CardDescription>
            </div>
            {c && (
              <Button variant="outline" size="sm" onClick={() => setImprimir(true)}>
                <PrinterIcon aria-hidden /> Vista previa PDF
              </Button>
            )}
          </CardHeader>
          <dl className="grid gap-4 sm:grid-cols-3 lg:grid-cols-5">
            <Dato etiqueta="Cliente">{exp.cliente.razonSocial}</Dato>
            <Dato etiqueta="Tipo de carga">{exp.solicitud.tipoCarga}</Dato>
            <Dato etiqueta="Peso estimado">{cantidad(exp.solicitud.pesoKg, "kg")}</Dato>
            <Dato etiqueta="Volumen">{cantidad(exp.solicitud.volumenM3, "m³")}</Dato>
            <Dato etiqueta="Fecha estimada">{fecha(exp.solicitud.fechaCargue)}</Dato>
          </dl>
        </Card>

        <Card aria-labelledby="rut-h">
          <CardHeader>
            <div>
              <CardTitle id="rut-h">Ruta autorizada</CardTitle>
              <CardDescription>
                {exp.rutaSugerida
                  ? `La solicitud va de ${exp.solicitud.origen} a ${exp.solicitud.destino}: se cotiza con su ruta autorizada.`
                  : `Solo se cotiza sobre rutas activas de servicio ${SERVICIOS[exp.solicitud.servicio].toLowerCase()}.`}
              </CardDescription>
            </div>
          </CardHeader>
          {editable ? (
            <div className="flex flex-col gap-4">
              {!exp.rutaSugerida && (
                <Aviso>
                  No hay ruta autorizada de {exp.solicitud.origen} a {exp.solicitud.destino}: se cotiza como ruta
                  especial con aprobación de Gerencia, o elija otra ruta autorizada.
                </Aviso>
              )}
              {comparar && (
                <fieldset className="flex flex-col gap-2">
                  <legend className="mb-2 text-sm">
                    Hay {listaAlternativas.length} rutas autorizadas de {exp.solicitud.origen} a {exp.solicitud.destino}
                    . Se sugiere la preferida; compare y elija.
                  </legend>
                  <div className="grid gap-2 sm:grid-cols-2">
                    {listaAlternativas.map((x) => (
                      <OpcionAlternativa
                        key={x.id}
                        ruta={x}
                        conTipo={b.tipoVehiculoId != null}
                        activa={!b.especial && b.rutaId === x.id}
                        onClick={() => cambiar({ rutaId: x.id, especial: false })}
                      />
                    ))}
                  </div>
                </fieldset>
              )}
              <fieldset aria-label="Rutas autorizadas" className="flex flex-wrap items-center gap-2">
                {rutasDelServicio
                  .filter((x) =>
                    comparar
                      ? !esAlternativa(x.id) && (otraRuta || x.id === b.rutaId)
                      : !exp.rutaSugerida || otraRuta || x.id === exp.rutaSugerida.id || x.id === b.rutaId,
                  )
                  .map((x) => (
                    <Opcion
                      key={x.id}
                      activa={!b.especial && b.rutaId === x.id}
                      onClick={() => cambiar({ rutaId: x.id, especial: false })}
                      titulo={x.nombre}
                      detalle={x.tramos.join(" · ")}
                    />
                  ))}
                {(!exp.rutaSugerida || otraRuta || b.especial) && (
                  <Opcion
                    activa={b.especial}
                    onClick={() => cambiar({ especial: true })}
                    titulo="Ruta especial"
                    detalle="Fuera del catálogo · requiere Gerencia"
                  />
                )}
                {exp.rutaSugerida && !otraRuta && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setOtraRuta(true)}>
                    {comparar ? "Otras rutas del servicio" : "Cambiar ruta"}
                  </Button>
                )}
              </fieldset>
              {rutas.data && rutasDelServicio.length === 0 && (
                <Aviso>No hay rutas activas para este servicio: cotice como ruta especial.</Aviso>
              )}
              {b.especial && (
                <div className="grid gap-4 sm:grid-cols-3">
                  <SelectorLocalidad
                    etiqueta="Origen"
                    valor={{ id: idLocalidad(b.especialOrigen), texto: b.especialOrigen, ...b.especialOrigenPunto }}
                    onCambio={(x) =>
                      cambiar({ especialOrigen: x.texto, especialOrigenPunto: x.id == null ? punto(x) : null })
                    }
                    localidades={listaLocalidades}
                    permitirTexto
                    elegirEnMapa
                  />
                  <SelectorLocalidad
                    etiqueta="Destino"
                    valor={{ id: idLocalidad(b.especialDestino), texto: b.especialDestino, ...b.especialDestinoPunto }}
                    onCambio={(x) =>
                      cambiar({ especialDestino: x.texto, especialDestinoPunto: x.id == null ? punto(x) : null })
                    }
                    localidades={listaLocalidades}
                    permitirTexto
                    elegirEnMapa
                    error={errores.destinoEspecial}
                  />
                  {exp.solicitud.servicio === "INTERNACIONAL" && (
                    <SelectorLocalidad
                      etiqueta="Paso de frontera"
                      // La frontera se guarda con el nombre del paso, sin el país.
                      valor={{
                        id: fronteras.find((l) => l.ciudad === b.especialFrontera)?.id ?? null,
                        texto: b.especialFrontera,
                      }}
                      onCambio={(x) =>
                        cambiar({
                          especialFrontera: fronteras.find((l) => l.id === x.id)?.ciudad ?? x.texto,
                        })
                      }
                      localidades={fronteras}
                      permitirTexto
                      placeholder="Ej.: Rumichaca"
                    />
                  )}
                </div>
              )}
            </div>
          ) : null}
          {ruta && (
            <div className="mt-4 rounded-md bg-muted p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-sm font-medium">{ruta.tramos.join(" → ")}</p>
                {ruta.puntos?.some((p) => p.latitud != null) && (
                  <Button type="button" variant="ghost" size="sm" onClick={() => setVerMapa(true)}>
                    <MapIcon aria-hidden /> Ver en el mapa
                  </Button>
                )}
              </div>
              {ruta.puntos && ruta.puntos.length >= 2 && (
                <DialogoMapaRuta
                  abierto={verMapa}
                  alCerrar={() => setVerMapa(false)}
                  // Los puntos que se cotizaron: no cambian si después se mueve una localidad.
                  origen={ruta.puntos[0] as PuntoRuta}
                  destino={ruta.puntos.at(-1) as PuntoRuta}
                  paradas={ruta.puntos.slice(1, -1).map((p) => ({
                    ...p,
                    frontera: !!ruta.frontera?.split(" · ").includes(p.nombre),
                  }))}
                  ruta={ruta.especial ? null : ruta.nombre}
                />
              )}
              <dl className="grid gap-3 sm:grid-cols-4">
                <Dato etiqueta="Servicio">{SERVICIOS[ruta.servicio]}</Dato>
                <Dato etiqueta="Frontera">{ruta.frontera ?? "—"}</Dato>
                <Dato etiqueta="Distancia">{ruta.distanciaKm ? `${ruta.distanciaKm} km` : "—"}</Dato>
                <Dato etiqueta="Tránsito">
                  {(r?.transitoDias ?? c?.transitoDias) != null ? `${r?.transitoDias ?? c?.transitoDias} días` : "—"}
                </Dato>
              </dl>
            </div>
          )}
        </Card>

        <Card aria-labelledby="veh-h">
          <CardTitle id="veh-h" className="mb-1">
            Tipo de vehículo
          </CardTitle>
          <CardDescription className="mb-4">
            {b.especial
              ? "En la ruta especial, el equipo lo define Operaciones con el recorrido."
              : "La tarifa se llena según la ruta y el tipo elegido."}
          </CardDescription>
          {editable && b.especial ? (
            <p className="text-sm font-medium">
              {c?.recorridoPropuesto ? c.recorridoPropuesto.tipoVehiculoNombre : "Pendiente de Operaciones"}
            </p>
          ) : editable ? (
            <fieldset aria-label="Tipos de vehículo" className="grid gap-2 sm:grid-cols-3">
              {tipos.data
                ?.filter((t) => t.activo || t.id === c?.tipoVehiculoId)
                .map((t) => (
                  <Opcion
                    key={t.id}
                    activa={b.tipoVehiculoId === t.id}
                    onClick={() => cambiar({ tipoVehiculoId: t.id })}
                    titulo={t.nombre}
                    detalle={`Carrocería: ${t.carroceria} · ${t.capacidadKg ? toneladas(t.capacidadKg) : "[t]"} · ${t.volumenM3 ? `${monto(t.volumenM3)} m³` : "[m³]"}`}
                    nota={
                      t.clasesPermitidas.includes(exp.solicitud.claseCarga)
                        ? undefined
                        : `No admite carga ${exp.solicitud.claseCarga.toLowerCase()}`
                    }
                  />
                ))}
            </fieldset>
          ) : (
            <p className="text-sm font-medium">{tipoNombre}</p>
          )}
        </Card>

        <Card aria-labelledby="eco-h">
          <CardHeader>
            <CardTitle id="eco-h">Detalle económico</CardTitle>
            {editable && (
              <Button
                variant="outline"
                size="sm"
                onClick={() =>
                  cambiar({
                    lineas: [...b.lineas, { clave: ++secuencia, descripcion: "", cantidad: "1", valorUnitario: "" }],
                  })
                }
              >
                <PlusIcon aria-hidden /> Agregar rubro
              </Button>
            )}
          </CardHeader>
          {editable && calculo.isFetching && !calculo.data && <Cargando texto="Calculando…" />}
          <Table>
            <thead>
              <tr>
                <Th>Descripción</Th>
                <Th className="w-24">Cantidad</Th>
                <Th className="w-40 text-right">Valor unitario USD</Th>
                <Th className="w-40 text-right">Valor total USD</Th>
                {editable && <Th className="w-10" />}
              </tr>
            </thead>
            <tbody>
              <tr>
                <Td>
                  Servicio de transporte {ruta?.nombre.replace(" → ", " – ")} · {tipoNombre?.toLowerCase()}
                  <div className="text-xs text-muted-foreground">
                    {(r?.valorPropuesto ?? c?.valorPropuesto)
                      ? `Tarifa autorizada ${usd(r?.valorPropuesto ?? c?.valorPropuesto)}`
                      : (ruta?.especial ?? b.especial)
                        ? c?.recorridoPropuesto
                          ? `Flete propuesto por Operaciones (${c.recorridoPropuestoPor?.nombre})`
                          : "Ruta especial: el flete lo propone Operaciones con el recorrido"
                        : c?.aprobacionManual === "APROBADO"
                          ? `Valor aprobado por Gerencia (${c.aprobacionManualPor?.nombre})`
                          : "Sin tarifa vigente para esta ruta y tipo: valor manual"}
                  </div>
                </Td>
                <Td>1</Td>
                <Td className="text-right">
                  {editable && !b.especial && (exp.acciones.ajustarValor || r?.valorManual) ? (
                    <Input
                      aria-label={r?.valorManual ? "Valor manual del flete" : "Valor ajustado del flete"}
                      inputMode="decimal"
                      className="h-9 text-right"
                      placeholder={r?.valorPropuesto ? local(r.valorPropuesto) : "[valor]"}
                      value={b.valorAjustado}
                      onChange={(e) => cambiar({ valorAjustado: e.target.value })}
                      aria-invalid={!!errores.valorAjustado}
                    />
                  ) : (
                    monto(total?.flete)
                  )}
                  <ErrorCampo texto={errores.valorAjustado} />
                </Td>
                <Td className="text-right font-medium">{monto(total?.flete)}</Td>
                {editable && <Td />}
              </tr>
              {editable
                ? b.lineas.map((l, i) => (
                    <tr key={l.clave}>
                      <Td>
                        <Input
                          aria-label="Descripción del rubro"
                          className="h-9"
                          placeholder="Seguro de mercancías"
                          value={l.descripcion}
                          onChange={(e) =>
                            cambiar({
                              lineas: b.lineas.map((x) => (x === l ? { ...x, descripcion: e.target.value } : x)),
                            })
                          }
                          aria-invalid={!!errores.lineas[l.clave]?.descripcion}
                        />
                        <ErrorCampo texto={errores.lineas[l.clave]?.descripcion} />
                      </Td>
                      <Td>
                        <Input
                          aria-label="Cantidad"
                          inputMode="decimal"
                          className="h-9"
                          value={l.cantidad}
                          onChange={(e) =>
                            cambiar({ lineas: b.lineas.map((x) => (x === l ? { ...x, cantidad: e.target.value } : x)) })
                          }
                          aria-invalid={!!errores.lineas[l.clave]?.cantidad}
                        />
                        <ErrorCampo texto={errores.lineas[l.clave]?.cantidad} />
                      </Td>
                      <Td>
                        <Input
                          aria-label="Valor unitario"
                          inputMode="decimal"
                          className="h-9 text-right"
                          value={l.valorUnitario}
                          onChange={(e) =>
                            cambiar({
                              lineas: b.lineas.map((x) => (x === l ? { ...x, valorUnitario: e.target.value } : x)),
                            })
                          }
                          aria-invalid={!!errores.lineas[l.clave]?.valorUnitario}
                        />
                        <ErrorCampo texto={errores.lineas[l.clave]?.valorUnitario} />
                      </Td>
                      <Td className="text-right">{monto(r?.calculo.lineas[i]?.total)}</Td>
                      <Td>
                        <Button
                          variant="ghost"
                          size="icon"
                          aria-label="Quitar rubro"
                          onClick={() => cambiar({ lineas: b.lineas.filter((x) => x !== l) })}
                        >
                          <Trash2Icon aria-hidden />
                        </Button>
                      </Td>
                    </tr>
                  ))
                : c?.lineas.map((l) => (
                    <tr key={`${l.descripcion}${l.total}`}>
                      <Td>{l.descripcion}</Td>
                      <Td>{l.cantidad}</Td>
                      <Td className="text-right">{monto(l.valorUnitario)}</Td>
                      <Td className="text-right">{monto(l.total)}</Td>
                    </tr>
                  ))}
            </tbody>
          </Table>
          <dl className="mt-4 ml-auto flex max-w-xs flex-col gap-1.5 text-sm">
            {total?.recargo && (
              <div className="flex justify-between gap-3">
                <dt className="text-muted-foreground">
                  Recargo financiero ({r?.condicionPago?.nombre ?? c?.formaPago},{" "}
                  {(r?.condicionPago?.recargoPorcentaje ?? c?.recargoPorcentaje ?? "").replace(".", ",")} %)
                </dt>
                <dd>{monto(total.recargo)}</dd>
              </div>
            )}
            <div className="flex justify-between">
              <dt className="text-muted-foreground">Subtotal</dt>
              <dd>{monto(total?.subtotal)}</dd>
            </div>
            <div className="flex justify-between">
              <dt className="text-muted-foreground">
                {total?.ivaPorcentaje != null
                  ? `IVA ${monto(total.ivaPorcentaje)} %${ruta?.servicio === "INTERNACIONAL" ? " · transporte internacional" : ""}`
                  : "IVA sin definir"}
              </dt>
              <dd>{monto(total?.iva)}</dd>
            </div>
            <div className="flex justify-between border-t pt-2 text-base font-semibold">
              <dt>Total</dt>
              <dd>{usd(total?.total)}</dd>
            </div>
          </dl>
          {r?.valorAjustado && r.valorPropuesto && (
            <p className="mt-2 text-xs text-muted-foreground">
              Valor ajustado para esta cotización; la tarifa autorizada sigue en {usd(r.valorPropuesto)}.
            </p>
          )}
        </Card>

        <Card aria-labelledby="cond-h">
          <CardTitle id="cond-h" className="mb-4">
            Condiciones comerciales
          </CardTitle>
          {editable && u && usarUltimas && (
            <div className="mb-4 flex flex-wrap items-center gap-x-3 gap-y-2 rounded-md border bg-muted px-3 py-2 text-sm">
              <span>
                A este cliente se le cotizó por última vez con{" "}
                {[
                  u.vigenciaDias != null && `vigencia de ${u.vigenciaDias} días`,
                  u.formaPago && `pago ${u.formaPago.toLowerCase()}`,
                ]
                  .filter(Boolean)
                  .join(" y ")}{" "}
                <span className="text-muted-foreground">
                  (<Mono>{u.numero}</Mono>, {fecha(u.fecha)})
                </span>
                .
              </span>
              <Button
                type="button"
                size="sm"
                variant="outline"
                onClick={() =>
                  cambiar({
                    ...(u.vigenciaDias != null && dentroDelTope(u.vigenciaDias)
                      ? { vigenciaDias: String(u.vigenciaDias) }
                      : {}),
                    ...(ultimaPermitida ? { condicionPagoId: u.condicionPagoId } : {}),
                  })
                }
              >
                Usar las mismas condiciones
              </Button>
            </div>
          )}
          <div className="grid gap-4 sm:grid-cols-3">
            <div>
              <Campo
                etiqueta="Vigencia (días calendario)"
                ayuda={editable && r ? `Hasta ${r.vigencia.maxima} días (${r.vigencia.motivo})` : undefined}
                error={editable ? errores.vigenciaDias : undefined}
              >
                <Input
                  inputMode="numeric"
                  disabled={!editable}
                  aria-invalid={editable && !!errores.vigenciaDias}
                  value={editable ? b.vigenciaDias : (c?.vigenciaDias ?? "")}
                  onChange={(e) => cambiar({ vigenciaDias: e.target.value })}
                />
              </Campo>
              {editable && (
                <Sugerencias
                  campo="vigencia"
                  actual={b.vigenciaDias}
                  opciones={sugerirVigencia}
                  alElegir={(vigenciaDias) => cambiar({ vigenciaDias })}
                />
              )}
            </div>
            <div>
              {editable ? (
                <Campo
                  etiqueta="Forma de pago (obligatoria)"
                  error={b.condicionPagoId == null ? "Elija la forma de pago: sin ella no se envía" : undefined}
                  ayuda={
                    r?.excepcionPago ? `Fuera de lo autorizado (${r.excepcionPago}): la aprueba Gerencia` : undefined
                  }
                >
                  <Select
                    value={b.condicionPagoId ?? ""}
                    onChange={(e) => cambiar({ condicionPagoId: e.target.value ? Number(e.target.value) : null })}
                  >
                    <option value="">Elija…</option>
                    {opcionesPago.map((o) => (
                      <option key={o.id} value={o.id}>
                        {o.nombre}
                        {o.recargoPorcentaje ? ` (+${o.recargoPorcentaje.replace(".", ",")} %)` : ""}
                        {o.permitida ? "" : " · requiere aprobación"}
                      </option>
                    ))}
                  </Select>
                </Campo>
              ) : (
                <Campo etiqueta="Forma de pago">
                  <Input disabled value={c?.formaPago ?? ""} />
                </Campo>
              )}
            </div>
            <div>
              <Campo
                etiqueta="Tiempo estimado de tránsito (días)"
                ayuda={
                  b.especial
                    ? "Lo define Operaciones con el recorrido"
                    : "Sale de la ruta; si no es correcto, se corrige en la ruta"
                }
              >
                <Input disabled value={transito ?? ""} placeholder={b.especial ? "Pendiente de Operaciones" : "—"} />
              </Campo>
            </div>
          </div>
          <p className="mt-3 text-xs text-muted-foreground">
            Valores en dólares. Servicios adicionales se facturan por separado. El cliente entrega la documentación para
            movilizar la carga.
          </p>
        </Card>
      </div>

      <aside className="flex flex-col gap-4">
        {editable && calculo.error && (
          <Aviso tono="no">
            {mensajeDeError(calculo.error)}
            {calculo.error instanceof ErrorApi && calculo.error.codigo === "SERVICIO_DISTINTO" && (
              <>
                {" "}
                <Link to="/expedientes/$id" params={{ id: String(exp.id) }} className="underline">
                  Ir a la solicitud
                </Link>
              </>
            )}
          </Aviso>
        )}
        {r?.faltantes.map((f) => (
          <Aviso key={f}>{f}</Aviso>
        ))}
        <RecorridoEspecial exp={exp} />
        <AprobacionManual exp={exp} requiere={r?.requiereAprobacion ?? false} />
        {error && <Aviso tono="no">{error}</Aviso>}
        {aviso && !error && <Aviso tono="ok">{aviso}</Aviso>}

        {editable && (
          <Card className="flex flex-col gap-2">
            <Button disabled={!listo || hayErrores || guardar.isPending} onClick={() => guardar.mutate()}>
              {guardar.isPending ? "Guardando…" : c ? "Guardar cambios" : "Guardar cotización"}
            </Button>
            {exp.acciones.enviarCotizacion || (!c && exp.acciones.cotizar) ? (
              <Button
                variant="accent"
                disabled={
                  hayErrores ||
                  b.condicionPagoId == null ||
                  (!c || sinCambiosGuardados ? !listo || enviar.isPending : enviar.isPending)
                }
                onClick={() => enviar.mutate()}
              >
                <SendIcon aria-hidden /> Enviar al cliente
              </Button>
            ) : null}
            <p className="text-xs text-muted-foreground">
              Al enviar, el expediente pasa a Cotizado y queda registrada la fecha de envío.
            </p>
          </Card>
        )}

        <Card>
          <CardTitle className="mb-2">
            {exp.asignacion?.resultadoUnidad === "CUMPLE" && exp.asignacion.resultadoChofer === "CUMPLE"
              ? "Transportista verificado"
              : "Falta verificar el transportista"}
          </CardTitle>
          <ul className="mb-4 flex flex-col gap-1 text-sm text-muted-foreground">
            <li>· {toneladas(exp.solicitud.pesoKg)} de tonelaje</li>
            <li>· {cantidad(exp.solicitud.volumenM3, "m³")} de volumen</li>
            <li>
              · {exp.solicitud.tipoCarga} en {tipoNombre?.toLowerCase() ?? "[tipo]"}
            </li>
            <li>
              · {exp.solicitud.servicio === "INTERNACIONAL" ? "Ruta internacional (habilitación CAN)" : "Ruta nacional"}
            </li>
          </ul>
          {exp.acciones.verVerificacion && (
            <Button asChild variant="outline" className="w-full">
              <Link to="/expedientes/$id/verificacion" params={{ id: String(exp.id) }}>
                Verificar transportista
              </Link>
            </Button>
          )}
        </Card>

        <Aceptacion exp={exp} />
      </aside>

      {c && (
        <Dialog open={imprimir} onOpenChange={setImprimir}>
          <DialogContent className="w-[min(860px,calc(100vw-2rem))]">
            <DialogTitle>Vista previa de la cotización</DialogTitle>
            <DialogDescription>Use «Imprimir» y elija «Guardar como PDF» para adjuntarla al correo.</DialogDescription>
            <VistaImprimible exp={exp} />
            <div className="mt-4 flex justify-end">
              <Button onClick={() => window.print()}>
                <PrinterIcon aria-hidden /> Imprimir
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}
    </div>
  );
}

function Opcion({
  activa,
  onClick,
  titulo,
  detalle,
  nota,
}: {
  activa: boolean;
  onClick: () => void;
  titulo: string;
  detalle: string;
  nota?: string;
}) {
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        "flex flex-col items-start gap-0.5 rounded-md border px-3 py-2 text-left text-sm transition-colors",
        activa ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary",
      )}
    >
      <span className="font-medium">{titulo}</span>
      <span className={cn("text-xs", activa ? "text-white/70" : "text-muted-foreground")}>{detalle}</span>
      {nota && <span className={cn("text-xs", activa ? "text-accent" : "text-alerta-texto")}>{nota}</span>}
    </button>
  );
}

/** Una de las rutas entre el mismo origen y destino, con lo que sirve para compararla. */
function OpcionAlternativa({
  ruta,
  conTipo,
  activa,
  onClick,
}: {
  ruta: RutaAlternativa;
  conTipo: boolean;
  activa: boolean;
  onClick: () => void;
}) {
  const tenue = activa ? "text-white/70" : "text-muted-foreground";
  return (
    <button
      type="button"
      aria-pressed={activa}
      onClick={onClick}
      className={cn(
        "flex flex-col items-start gap-1.5 rounded-md border px-3 py-2.5 text-left text-sm transition-colors",
        activa ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:border-primary",
      )}
    >
      <span className="flex flex-wrap items-center gap-2 font-medium">
        {ruta.nombre}
        {ruta.preferida && <Badge variant={activa ? "neutro" : "info"}>Preferida</Badge>}
      </span>
      <span className={cn("text-xs", tenue)}>{ruta.tramos.join(" · ")}</span>
      <span className="grid w-full grid-cols-3 gap-2 text-xs">
        <span>
          <span className={cn("block", tenue)}>Tránsito</span>
          {ruta.transitoDias != null ? `${ruta.transitoDias} días` : "—"}
        </span>
        <span>
          <span className={cn("block", tenue)}>Distancia</span>
          {ruta.distanciaKm != null ? `${ruta.distanciaKm} km` : "—"}
        </span>
        <span>
          <span className={cn("block", tenue)}>Tarifa</span>
          {!conTipo ? "Elija el tipo" : ruta.tarifa ? usd(ruta.tarifa.valor) : "Sin tarifa vigente"}
        </span>
      </span>
    </button>
  );
}

/**
 * Recorrido de la ruta especial: Operaciones lo propone (paradas, frontera, tránsito) y Gerencia
 * lo aprueba o lo devuelve. Mientras no haya uno propuesto, la ruta no se puede aprobar.
 */
function RecorridoEspecial({ exp }: { exp: Expediente }) {
  const c = exp.cotizacion;
  const [editando, setEditando] = useState(false);
  const [mapa, setMapa] = useState(false);
  if (!c?.ruta.especial) return null;
  const p = c.recorridoPropuesto;
  const pendiente = c.aprobacionManual === "PENDIENTE";
  return (
    <Card>
      <CardTitle className="mb-2">Recorrido de la ruta especial</CardTitle>
      {!p && (
        <CardDescription className="mb-3">
          {pendiente
            ? "Operaciones debe definir el recorrido real antes de que Gerencia apruebe la ruta."
            : "Sin recorrido definido."}
        </CardDescription>
      )}
      {c.recorridoDevueltoNota && (
        <Aviso tono="no" titulo={`Devuelto por ${c.recorridoDevueltoPor?.nombre ?? "Gerencia"}`}>
          {c.recorridoDevueltoNota}
        </Aviso>
      )}
      {p && (
        <div className="mt-2 flex flex-col gap-2 text-sm">
          <p className="font-medium">{p.tramos.join(" → ")}</p>
          <dl className="grid grid-cols-2 gap-2">
            <Dato etiqueta="Equipo">{p.tipoVehiculoNombre}</Dato>
            <Dato etiqueta="Flete">{usd(p.valorFlete)}</Dato>
            <Dato etiqueta="Tránsito">{p.datos.transitoDias != null ? `${p.datos.transitoDias} días` : "—"}</Dato>
            <Dato etiqueta="Distancia">{p.datos.distanciaKm != null ? `${p.datos.distanciaKm} km` : "—"}</Dato>
            {p.frontera && <Dato etiqueta="Frontera">{p.frontera}</Dato>}
          </dl>
          <p className="text-xs text-muted-foreground">
            Propuesto por {c.recorridoPropuestoPor?.nombre} · {fechaHora(c.recorridoPropuestoEn)}
          </p>
          {p.puntos.some((x) => x.latitud != null) && (
            <Button type="button" variant="ghost" size="sm" className="self-start" onClick={() => setMapa(true)}>
              <MapIcon aria-hidden /> Ver en el mapa
            </Button>
          )}
          <DialogoMapaRuta
            abierto={mapa}
            alCerrar={() => setMapa(false)}
            origen={p.puntos[0] as PuntoRuta}
            destino={p.puntos.at(-1) as PuntoRuta}
            paradas={p.puntos.slice(1, -1).map((x) => ({
              ...x,
              frontera: !!p.frontera?.split(" · ").includes(x.nombre),
            }))}
            ruta={`propuesta ${p.nombre}`}
          />
        </div>
      )}
      {exp.acciones.proponerRecorrido && (
        <Button size="sm" className="mt-3" variant={p ? "outline" : "default"} onClick={() => setEditando(true)}>
          {!p ? "Definir recorrido…" : c.recorridoDevueltoNota ? "Corregir recorrido…" : "Cambiar recorrido…"}
        </Button>
      )}
      {editando && (
        <FormularioRuta
          ruta={null}
          alCerrar={() => setEditando(false)}
          proponer={{
            numero: exp.numero,
            origen: extremoCotizado(c.ruta, 0),
            destino: extremoCotizado(c.ruta, -1),
            distanciaKm: c.ruta.distanciaKm,
            transitoDias: c.transitoDias,
            tipoVehiculoId: c.tipoVehiculoId,
            anterior: p,
            enviar: (datos) => api.put(`/expedientes/${exp.id}/cotizacion/recorrido`, datos),
          }}
        />
      )}
    </Card>
  );
}

/** Gerencia decide cuánto tiempo vale el recorrido que propuso Operaciones y lo aprueba. */
function DialogoAprobarRecorrido({ exp, nota, alCerrar }: { exp: Expediente; nota: string; alCerrar: () => void }) {
  const c = exp.cotizacion;
  const p = c?.recorridoPropuesto;
  const [uso, setUso] = useState<"UNICO" | "VIGENCIA" | "PERMANENTE">("UNICO");
  const [desde, setDesde] = useState(hoyEcuador());
  const [hasta, setHasta] = useState("");
  const [error, setError] = useState<string | null>(null);
  const errorDesde = uso !== "VIGENCIA" || (desde && esFechaReal(desde)) ? undefined : "Indique una fecha válida";
  const errorHasta =
    uso !== "VIGENCIA"
      ? undefined
      : !hasta
        ? "Indique hasta cuándo vale el recorrido"
        : !esFechaReal(hasta)
          ? "Indique una fecha válida"
          : desde && esFechaReal(desde) && hasta < desde
            ? "La fecha final no puede ser anterior a la inicial"
            : undefined;
  const errorVigencia = errorDesde ?? errorHasta;
  const aprobar = useMutation({
    mutationFn: () =>
      api.post(`/expedientes/${exp.id}/cotizacion/valor-manual`, {
        aprobado: true,
        nota: nota || null,
        vigencia: {
          uso,
          vigenciaDesde: uso === "VIGENCIA" ? desde || null : null,
          vigenciaHasta: uso === "VIGENCIA" ? hasta || null : null,
        },
      }),
    onSuccess: alCerrar,
    onError: (e) => setError(mensajeDeError(e)),
  });
  if (!c || !p) return null;
  const valor = usd(c.valorAjustado);
  const opciones = [
    [
      "UNICO",
      `Solo esta cotización (${exp.numero})`,
      "Para un viaje puntual: no entra al catálogo ni se sugiere a otras solicitudes.",
    ],
    [
      "VIGENCIA",
      "Por rango de fechas",
      `Para una temporada o un contrato: entra al catálogo con la tarifa de ${valor} para ${c.tipoVehiculoNombre} y deja de ofrecerse al vencer.`,
    ],
    [
      "PERMANENTE",
      "Sin vencimiento",
      `Pasa a ser una ruta autorizada más, con la tarifa de ${valor} para ${c.tipoVehiculoNombre}.`,
    ],
  ] as const;
  return (
    <Dialog open onOpenChange={(a) => !a && alCerrar()}>
      <DialogContent>
        <DialogTitle>Aprobar la ruta especial de {exp.numero}</DialogTitle>
        <DialogDescription>
          {p.tramos.join(" → ")} · {valor} para {c.tipoVehiculoNombre}. Recorrido propuesto por{" "}
          {c.recorridoPropuestoPor?.nombre}.
        </DialogDescription>
        <form
          className="mt-5 flex flex-col gap-3"
          onSubmit={(e) => {
            e.preventDefault();
            if (errorVigencia) {
              setError(errorVigencia);
              return;
            }
            aprobar.mutate();
          }}
        >
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-2 text-[13px] font-medium text-muted-foreground">¿Cuánto tiempo vale?</legend>
            {opciones.map(([valorUso, titulo, detalle]) => (
              <label
                key={valorUso}
                className={cn(
                  "flex cursor-pointer items-start gap-3 rounded-md border px-3 py-2 text-sm",
                  uso === valorUso && "border-primary bg-muted",
                )}
              >
                <input
                  type="radio"
                  name="uso"
                  value={valorUso}
                  className="mt-1"
                  checked={uso === valorUso}
                  onChange={() => setUso(valorUso)}
                />
                <span>
                  <span className="font-medium">{titulo}</span>
                  {valorUso === "UNICO" && <span className="text-muted-foreground"> · recomendado</span>}
                  <span className="block text-xs text-muted-foreground">{detalle}</span>
                </span>
              </label>
            ))}
          </fieldset>
          {uso === "VIGENCIA" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Vigente desde" error={errorDesde}>
                <Input
                  type="date"
                  value={desde}
                  onChange={(e) => setDesde(e.target.value)}
                  aria-invalid={!!errorDesde}
                />
              </Campo>
              <Campo etiqueta="Vigente hasta" error={hasta ? errorHasta : undefined}>
                <Input
                  type="date"
                  value={hasta}
                  min={desde || undefined}
                  onChange={(e) => setHasta(e.target.value)}
                  aria-invalid={!!errorHasta}
                />
              </Campo>
            </div>
          )}
          {error && <Aviso tono="no">{error}</Aviso>}
          <div className="flex justify-end gap-2 pt-2">
            <Button type="button" variant="outline" onClick={alCerrar}>
              Cancelar
            </Button>
            <Button type="submit" disabled={aprobar.isPending}>
              <CheckIcon aria-hidden /> {aprobar.isPending ? "Aprobando…" : "Aprobar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}

function AprobacionManual({ exp, requiere }: { exp: Expediente; requiere: boolean }) {
  const c = exp.cotizacion;
  const [nota, setNota] = useState("");
  const [aprobando, setAprobando] = useState(false);
  const devolver = useMutation({
    mutationFn: () => api.post(`/expedientes/${exp.id}/cotizacion/recorrido/devolucion`, { motivo: nota.trim() }),
    onError: (e) => setError(mensajeDeError(e)),
    onSuccess: () => {
      setError(null);
      setNota("");
    },
  });
  const [error, setError] = useState<string | null>(null);
  const exigirNota = (accion: () => void, que: string) => {
    if (errorMotivo(nota)) return setError(`${que}: ${MENSAJE_MOTIVO.toLowerCase()}`);
    accion();
  };
  const decidir = useMutation({
    mutationFn: (aprobado: boolean) =>
      api.post(`/expedientes/${exp.id}/cotizacion/valor-manual`, { aprobado, nota: nota.trim() || null }),
    onError: (e) => setError(mensajeDeError(e)),
    onSuccess: () => setError(null),
  });

  if (!c?.aprobacionManual && !requiere) return null;
  const estado = c?.aprobacionManual;
  return (
    <Card>
      <CardTitle className="mb-2">Aprobación de Gerencia</CardTitle>
      <CardDescription className="mb-3">
        {[
          c?.ruta.especial ? "Ruta especial" : c?.valorManual ? "Valor manual sin tarifa vigente" : null,
          c?.excepcionPago ? `Forma de pago fuera de lo autorizado (${c.excepcionPago})` : null,
        ]
          .filter(Boolean)
          .join(" · ")}
        : no se envía hasta que Gerencia lo apruebe.
      </CardDescription>
      {estado === "PENDIENTE" && <Badge variant="alerta">Pendiente</Badge>}
      {estado === "APROBADO" && (
        <Badge variant="ok">
          Aprobado por {c?.aprobacionManualPor?.nombre} · {fechaHora(c?.aprobacionManualEn)}
        </Badge>
      )}
      {estado === "RECHAZADO" && (
        <Aviso tono="no" titulo="Rechazado por Gerencia">
          {c?.aprobacionManualNota}
        </Aviso>
      )}
      {!estado && requiere && (
        <p className="text-sm text-muted-foreground">Guarde la cotización para pedir la aprobación.</p>
      )}
      {exp.acciones.decidirValorManual && (
        <div className="mt-4 flex flex-col gap-2">
          <p className="text-sm">
            Valor propuesto: <strong>{usd(c?.valorAjustado)}</strong> · total {usd(c?.total)}
          </p>
          <Textarea
            placeholder="Nota (obligatoria para rechazar)"
            value={nota}
            onChange={(e) => setNota(e.target.value)}
          />
          <div className="flex gap-2">
            {c?.ruta.especial ? (
              exp.acciones.aprobarRecorrido && (
                <Button size="sm" onClick={() => setAprobando(true)} disabled={decidir.isPending}>
                  <CheckIcon aria-hidden /> Aprobar…
                </Button>
              )
            ) : (
              <Button size="sm" onClick={() => decidir.mutate(true)} disabled={decidir.isPending}>
                <CheckIcon aria-hidden /> Aprobar valor
              </Button>
            )}
            {exp.acciones.devolverRecorrido && (
              <Button
                size="sm"
                variant="outline"
                title="Devuelve el recorrido a Operaciones con la nota"
                onClick={() => exigirNota(() => devolver.mutate(), "Nota para Operaciones")}
                disabled={devolver.isPending}
              >
                Devolver
              </Button>
            )}
            <Button
              size="sm"
              variant="outline"
              onClick={() => exigirNota(() => decidir.mutate(false), "Nota del rechazo")}
              disabled={decidir.isPending}
            >
              <XIcon aria-hidden /> Rechazar
            </Button>
          </div>
          {c?.ruta.especial && !exp.acciones.aprobarRecorrido && (
            <p className="text-xs text-muted-foreground">
              {!c.recorridoPropuesto
                ? "Se aprueba cuando Operaciones proponga el recorrido."
                : c.recorridoDevueltoNota
                  ? "Devuelto a Operaciones: se aprueba cuando lo corrija."
                  : "Usted propuso el recorrido: lo aprueba otra persona de Gerencia."}
            </p>
          )}
          {error && <Aviso tono="no">{error}</Aviso>}
        </div>
      )}
      {aprobando && <DialogoAprobarRecorrido exp={exp} nota={nota} alCerrar={() => setAprobando(false)} />}
    </Card>
  );
}

/** Origen (0) o destino (-1) de la ruta cotizada, con su punto si se guardó. */
function extremoCotizado(ruta: RutaCotizada, i: 0 | -1) {
  const p = ruta.puntos?.at(i);
  return { texto: ruta.tramos.at(i) ?? "", latitud: p?.latitud ?? null, longitud: p?.longitud ?? null };
}

function Aceptacion({ exp }: { exp: Expediente }) {
  const c = exp.cotizacion;
  const [error, setError] = useState<string | null>(null);
  const subir = useMutation({
    mutationFn: (archivo: File) => api.subir(`/expedientes/${exp.id}/cotizacion/aceptacion`, archivo),
    onError: (e) => setError(mensajeDeError(e)),
    onSuccess: () => setError(null),
  });
  return (
    <Card>
      <CardTitle className="mb-2">Aceptación del cliente</CardTitle>
      {c?.estado === "ACEPTADA" ? (
        <Aviso tono="ok">
          Aceptada · registrada por {c.aceptadaPor?.nombre} el {fechaHora(c.aceptadaEn)}
        </Aviso>
      ) : c?.estado === "ENVIADA" ? (
        <>
          <CardDescription className="mb-3">
            Enviada por {c.enviadaPor?.nombre} el {fechaHora(c.enviadaEn)}. Registre la respuesta con el correo o la
            firma del cliente.
          </CardDescription>
          {exp.acciones.registrarAceptacion && (
            <Button variant="outline" className="w-full" asChild>
              <label className="cursor-pointer">
                <UploadIcon aria-hidden /> {subir.isPending ? "Subiendo…" : "Adjuntar aceptación (PDF o .eml)"}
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
        </>
      ) : (
        <CardDescription>Se registra cuando la cotización se envíe al cliente.</CardDescription>
      )}
      {error && (
        <Aviso tono="no" className="mt-3">
          {error}
        </Aviso>
      )}
    </Card>
  );
}
