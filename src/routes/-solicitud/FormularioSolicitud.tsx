import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { PaperclipIcon, SearchIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api, ErrorApi, mensajeDeError } from "@/api/cliente";
import type { ClaseCarga, Cliente, Expediente } from "@/api/tipos";
import { Aviso, Campo } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Card, CardHeader, CardTitle } from "@/components/ui/card";
import { Input, Select, Textarea } from "@/components/ui/input";
import { aDecimal, CANALES, hoyEcuador } from "@/lib/formato";
import { cn } from "@/lib/utils";

const obligatorio = (msg = "Obligatorio") => v.pipe(v.string(), v.trim(), v.minLength(1, msg));
const numeroPositivo = (msg: string) =>
  v.pipe(
    v.string(),
    v.check((x) => {
      const n = aDecimal(x);
      return n != null && /^\d+(\.\d+)?$/.test(n) && Number(n) > 0;
    }, msg),
  );
const numeroOpcional = v.pipe(
  v.string(),
  v.check((x) => {
    const n = aDecimal(x);
    return n == null || /^\d+(\.\d+)?$/.test(n);
  }, "Escriba solo el número"),
);

// R03: no se guarda sin tipo de carga, tonelaje, volumen, origen, destino y fecha.
const Esquema = v.pipe(
  v.object({
    tipoCliente: v.picklist(["registrado", "nuevo"]),
    clienteId: v.nullable(v.number()),
    razonSocial: v.string(),
    identificacion: v.string(),
    contacto: v.string(),
    telefono: v.string(),
    correo: v.string(),
    direccion: v.string(),
    canal: v.picklist(["CORREO", "TELEFONO", "WHATSAPP", "PORTAL"]),
    servicio: v.picklist(["NACIONAL", "INTERNACIONAL"]),
    origen: obligatorio("Indique el origen"),
    destino: obligatorio("Indique el destino"),
    exportador: v.string(),
    direccionCargue: v.string(),
    fechaCargue: v.pipe(v.string(), v.isoDate("Indique la fecha estimada de cargue")),
    tipoCarga: obligatorio("Describa el tipo de carga"),
    claseCarga: obligatorio("Elija la clase de carga"),
    pesoKg: numeroPositivo("Indique el tonelaje en kg"),
    volumenM3: numeroPositivo("Indique el volumen en m³"),
    bultos: v.string(),
    valorMercancia: numeroOpcional,
    requiereCustodia: v.boolean(),
    condiciones: v.string(),
  }),
  v.forward(
    v.check((d) => d.tipoCliente === "nuevo" || d.clienteId != null, "Busque y elija un cliente registrado"),
    ["clienteId"],
  ),
  v.forward(
    v.check((d) => d.tipoCliente === "registrado" || d.razonSocial.trim() !== "", "Obligatorio"),
    ["razonSocial"],
  ),
  v.forward(
    v.check((d) => d.tipoCliente === "registrado" || d.identificacion.trim() !== "", "Obligatorio"),
    ["identificacion"],
  ),
  v.forward(
    v.check((d) => d.tipoCliente === "registrado" || d.contacto.trim() !== "", "Obligatorio"),
    ["contacto"],
  ),
  v.forward(
    v.check((d) => d.tipoCliente === "registrado" || d.telefono.trim() !== "", "Obligatorio"),
    ["telefono"],
  ),
  v.forward(
    v.check((d) => d.tipoCliente === "registrado" || /^\S+@\S+\.\S+$/.test(d.correo.trim()), "Correo inválido"),
    ["correo"],
  ),
);
type Valores = v.InferOutput<typeof Esquema>;

const vacio = (x: string) => (x.trim() ? x.trim() : null);

function aCuerpo(d: Valores) {
  return {
    cliente:
      d.tipoCliente === "registrado"
        ? { id: d.clienteId as number }
        : {
            nuevo: {
              razonSocial: d.razonSocial,
              identificacion: d.identificacion,
              contacto: d.contacto,
              telefono: d.telefono,
              correo: d.correo,
              direccion: vacio(d.direccion),
            },
          },
    canal: d.canal,
    servicio: d.servicio,
    origen: d.origen,
    destino: d.destino,
    exportador: vacio(d.exportador),
    direccionCargue: vacio(d.direccionCargue),
    fechaCargue: d.fechaCargue,
    tipoCarga: d.tipoCarga,
    claseCarga: d.claseCarga,
    pesoKg: aDecimal(d.pesoKg),
    volumenM3: aDecimal(d.volumenM3),
    bultos: vacio(d.bultos),
    valorMercancia: aDecimal(d.valorMercancia),
    requiereCustodia: d.requiereCustodia,
    condiciones: vacio(d.condiciones),
  };
}

function valoresIniciales(exp?: Expediente): Valores {
  const s = exp?.solicitud;
  const local = (x: string | null | undefined) => (x ? x.replace(".", ",") : "");
  return {
    tipoCliente: "registrado",
    clienteId: exp?.cliente.id ?? null,
    razonSocial: "",
    identificacion: "",
    contacto: "",
    telefono: "",
    correo: "",
    direccion: "",
    canal: s?.canal ?? "CORREO",
    servicio: s?.servicio ?? "INTERNACIONAL",
    origen: s?.origen ?? "",
    destino: s?.destino ?? "",
    exportador: s?.exportador ?? "",
    direccionCargue: s?.direccionCargue ?? "",
    fechaCargue: s?.fechaCargue ?? "",
    tipoCarga: s?.tipoCarga ?? "",
    claseCarga: s?.claseCarga ?? "",
    pesoKg: local(s?.pesoKg),
    volumenM3: local(s?.volumenM3),
    bultos: s?.bultos ?? "",
    valorMercancia: local(s?.valorMercancia),
    requiereCustodia: s?.requiereCustodia ?? false,
    condiciones: s?.condiciones ?? "",
  };
}

/**
 * Solicitud de cotización: crea el expediente o corrige la solicitud mientras esté en Solicitado.
 * Al guardar entrega el expediente y la acción elegida ("guardar" o "cotizar").
 */
export function FormularioSolicitud({
  expediente,
  onGuardado,
  onCancelar,
}: {
  expediente?: Expediente;
  onGuardado: (exp: Expediente, siguiente: "guardar" | "cotizar") => void;
  onCancelar: () => void;
}) {
  const form = useForm<Valores>({ resolver: valibotResolver(Esquema), defaultValues: valoresIniciales(expediente) });
  const { register, handleSubmit, watch, setValue, formState, setError } = form;
  const errores = formState.errors;
  const [clienteElegido, setClienteElegido] = useState<Cliente | null>(expediente?.cliente ?? null);
  const [busqueda, setBusqueda] = useState("");
  const [archivo, setArchivo] = useState<File | null>(null);
  const [errorGeneral, setErrorGeneral] = useState<string | null>(null);
  const [siguiente, setSiguiente] = useState<"guardar" | "cotizar">("guardar");

  const tipoCliente = watch("tipoCliente");
  const servicio = watch("servicio");

  const clases = useQuery({ queryKey: ["clases-carga"], queryFn: () => api.get<ClaseCarga[]>("/clases-carga") });
  const clientes = useQuery({
    queryKey: ["clientes", busqueda],
    queryFn: () => api.get<Cliente[]>(`/clientes?q=${encodeURIComponent(busqueda)}`),
    enabled: tipoCliente === "registrado" && busqueda.trim().length >= 2,
  });

  async function guardar(d: Valores) {
    setErrorGeneral(null);
    try {
      const cuerpo = aCuerpo(d);
      let exp = expediente
        ? await api.put<Expediente>(`/expedientes/${expediente.id}/solicitud`, cuerpo)
        : await api.post<Expediente>("/expedientes", cuerpo);
      if (archivo) {
        await api.subir(`/expedientes/${exp.id}/adjuntos`, archivo);
        exp = await api.get<Expediente>(`/expedientes/${exp.id}`);
      }
      onGuardado(exp, siguiente);
    } catch (e) {
      if (e instanceof ErrorApi && e.campos.length) {
        for (const c of e.campos) {
          const campo = c.campo.replace(/^cliente\.nuevo\./, "") as keyof Valores;
          setError(campo, { message: c.mensaje });
        }
      }
      setErrorGeneral(mensajeDeError(e));
    }
  }

  const alternar = (activo: boolean) =>
    cn(
      "rounded-md border px-3 py-1.5 text-sm",
      activo ? "border-primary bg-primary text-primary-foreground" : "bg-card hover:bg-muted",
    );

  return (
    <form onSubmit={handleSubmit(guardar)} noValidate className="grid gap-6 xl:grid-cols-[1fr_340px]">
      <div className="flex flex-col gap-6">
        <Card aria-labelledby="cli-h">
          <CardHeader>
            <CardTitle id="cli-h">Cliente</CardTitle>
            <fieldset className="flex gap-1">
              <legend className="sr-only">Tipo de cliente</legend>
              {(["registrado", "nuevo"] as const).map((t) => (
                <button
                  key={t}
                  type="button"
                  aria-pressed={tipoCliente === t}
                  className={alternar(tipoCliente === t)}
                  onClick={() => setValue("tipoCliente", t)}
                >
                  {t === "registrado" ? "Registrado" : "Nuevo"}
                </button>
              ))}
            </fieldset>
          </CardHeader>

          {tipoCliente === "registrado" ? (
            <div className="flex flex-col gap-3">
              <Campo etiqueta="Buscar cliente" error={errores.clienteId?.message}>
                <div className="relative">
                  <SearchIcon
                    className="pointer-events-none absolute top-3 left-3 size-4 text-muted-foreground"
                    aria-hidden
                  />
                  <Input
                    type="search"
                    className="pl-9"
                    placeholder="Razón social o identificación"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                  />
                </div>
              </Campo>
              {busqueda.trim().length >= 2 && (
                <ul className="max-h-48 overflow-y-auto rounded-md border">
                  {clientes.data?.length === 0 && (
                    <li className="px-3 py-2 text-sm text-muted-foreground">
                      Sin resultados. Regístrelo como cliente nuevo.
                    </li>
                  )}
                  {clientes.data?.map((c) => (
                    <li key={c.id}>
                      <button
                        type="button"
                        className="flex w-full justify-between gap-3 px-3 py-2 text-left text-sm hover:bg-muted"
                        onClick={() => {
                          setClienteElegido(c);
                          setValue("clienteId", c.id, { shouldValidate: true });
                          setBusqueda("");
                        }}
                      >
                        <span>{c.razonSocial}</span>
                        <span className="font-mono text-xs text-muted-foreground">{c.identificacion}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {clienteElegido && (
                <dl className="grid gap-3 rounded-md bg-muted p-3 sm:grid-cols-2">
                  <div className="sm:col-span-2">
                    <dt className="text-xs text-muted-foreground">Cliente</dt>
                    <dd className="font-medium">
                      {clienteElegido.razonSocial}
                      {clienteElegido.estado === "PROSPECTO" && (
                        <span className="ml-2 text-xs text-muted-foreground">Prospecto</span>
                      )}
                    </dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">RUC / NIT</dt>
                    <dd className="font-mono text-sm">{clienteElegido.identificacion}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Teléfono</dt>
                    <dd className="text-sm">{clienteElegido.telefono ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Dirección</dt>
                    <dd className="text-sm">{clienteElegido.direccion ?? "—"}</dd>
                  </div>
                  <div>
                    <dt className="text-xs text-muted-foreground">Correo</dt>
                    <dd className="text-sm">{clienteElegido.correo ?? "—"}</dd>
                  </div>
                </dl>
              )}
            </div>
          ) : (
            <div className="flex flex-col gap-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <Campo etiqueta="Razón social" error={errores.razonSocial?.message} className="sm:col-span-2">
                  <Input {...register("razonSocial")} aria-invalid={!!errores.razonSocial} />
                </Campo>
                <Campo etiqueta="RUC / Cédula / NIT" error={errores.identificacion?.message}>
                  <Input {...register("identificacion")} aria-invalid={!!errores.identificacion} />
                </Campo>
                <Campo etiqueta="Contacto" error={errores.contacto?.message}>
                  <Input {...register("contacto")} aria-invalid={!!errores.contacto} />
                </Campo>
                <Campo etiqueta="Teléfono" error={errores.telefono?.message}>
                  <Input type="tel" {...register("telefono")} aria-invalid={!!errores.telefono} />
                </Campo>
                <Campo etiqueta="Correo electrónico" error={errores.correo?.message}>
                  <Input type="email" {...register("correo")} aria-invalid={!!errores.correo} />
                </Campo>
                <Campo etiqueta="Dirección (opcional)" className="sm:col-span-2">
                  <Input {...register("direccion")} />
                </Campo>
              </div>
              <Aviso tono="info">
                El cliente nuevo queda como prospecto. Sus documentos de calificación se piden en el registro de
                cliente.
              </Aviso>
            </div>
          )}
        </Card>

        <Card aria-labelledby="car-h">
          <CardHeader>
            <CardTitle id="car-h">Servicio y carga</CardTitle>
            <fieldset className="flex gap-1">
              <legend className="sr-only">Tipo de servicio</legend>
              {(["NACIONAL", "INTERNACIONAL"] as const).map((s) => (
                <button
                  key={s}
                  type="button"
                  aria-pressed={servicio === s}
                  className={alternar(servicio === s)}
                  onClick={() => setValue("servicio", s)}
                >
                  {s === "NACIONAL" ? "Nacional" : "Internacional"}
                </button>
              ))}
            </fieldset>
          </CardHeader>
          <div className="flex flex-col gap-4">
            <div className="grid gap-4 sm:grid-cols-2">
              <Campo etiqueta="Origen" error={errores.origen?.message}>
                <Input {...register("origen")} placeholder="Manta, Ecuador" aria-invalid={!!errores.origen} />
              </Campo>
              <Campo etiqueta="Destino" error={errores.destino?.message}>
                <Input {...register("destino")} placeholder="Cali, Colombia" aria-invalid={!!errores.destino} />
              </Campo>
              <Campo etiqueta="Exportador / remitente">
                <Input {...register("exportador")} />
              </Campo>
              <Campo etiqueta="Fecha estimada de cargue" error={errores.fechaCargue?.message}>
                <Input
                  type="date"
                  min={hoyEcuador()}
                  {...register("fechaCargue")}
                  aria-invalid={!!errores.fechaCargue}
                />
              </Campo>
            </div>
            <Campo etiqueta="Dirección de cargue">
              <Input {...register("direccionCargue")} />
            </Campo>

            <div className="rounded-md border border-alerta-borde/60 bg-alerta/40 p-4">
              <p className="mb-3 text-[13px] font-medium text-alerta-texto">
                Con estos datos se verifica si se tiene transportista
              </p>
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                <Campo etiqueta="Tipo de carga" error={errores.tipoCarga?.message} className="lg:col-span-2">
                  <Input
                    {...register("tipoCarga")}
                    placeholder="Pegamentos varios"
                    aria-invalid={!!errores.tipoCarga}
                  />
                </Campo>
                <Campo etiqueta="Clase de carga" error={errores.claseCarga?.message} className="lg:col-span-2">
                  <Select {...register("claseCarga")} aria-invalid={!!errores.claseCarga}>
                    <option value="">Elija…</option>
                    {clases.data?.map((c) => (
                      <option key={c.codigo} value={c.codigo}>
                        {c.nombre}
                      </option>
                    ))}
                  </Select>
                </Campo>
                <Campo etiqueta="Tonelaje (peso bruto, kg)" error={errores.pesoKg?.message}>
                  <Input
                    inputMode="decimal"
                    {...register("pesoKg")}
                    placeholder="2.743,39"
                    aria-invalid={!!errores.pesoKg}
                  />
                </Campo>
                <Campo etiqueta="Volumen (m³)" error={errores.volumenM3?.message}>
                  <Input
                    inputMode="decimal"
                    {...register("volumenM3")}
                    placeholder="42"
                    aria-invalid={!!errores.volumenM3}
                  />
                </Campo>
                <Campo etiqueta="Bultos" className="lg:col-span-2">
                  <Input {...register("bultos")} placeholder="138 cajas" />
                </Campo>
              </div>
            </div>

            <div className="grid items-end gap-4 sm:grid-cols-2">
              <Campo etiqueta="Valor de la mercancía (USD)" error={errores.valorMercancia?.message}>
                <Input inputMode="decimal" {...register("valorMercancia")} placeholder="49.905,14" />
              </Campo>
              <label className="flex h-10 items-center gap-2 text-sm">
                <input type="checkbox" className="size-4 accent-primary" {...register("requiereCustodia")} />
                Requiere custodia
              </label>
            </div>
            <Campo etiqueta="Condiciones especiales">
              <Textarea {...register("condiciones")} placeholder="Mercancía frágil. No apilar más de 3 niveles." />
            </Campo>
          </div>
        </Card>

        <Card aria-labelledby="adj-h">
          <CardTitle id="adj-h" className="mb-4">
            Respaldo de la solicitud
          </CardTitle>
          <fieldset className="mb-4 flex flex-wrap gap-4">
            <legend className="mb-2 text-[13px] text-muted-foreground">Canal por el que llegó</legend>
            {Object.entries(CANALES).map(([valor, texto]) => (
              <label key={valor} className="flex items-center gap-2 text-sm">
                <input type="radio" value={valor} className="size-4 accent-primary" {...register("canal")} />
                {texto}
              </label>
            ))}
          </fieldset>
          <label className="flex cursor-pointer items-center gap-3 rounded-md border border-dashed border-input bg-muted/50 p-4 text-sm hover:bg-muted">
            <PaperclipIcon className="size-5" aria-hidden />
            <span className="flex-1">
              {archivo ? archivo.name : "Adjuntar el correo del cliente (PDF o .eml)"}
              {expediente && !archivo && expediente.adjuntos.length > 0 && (
                <span className="block text-xs text-muted-foreground">
                  Ya tiene {expediente.adjuntos.length} adjunto(s); este se suma.
                </span>
              )}
            </span>
            <input
              type="file"
              accept=".pdf,.eml,application/pdf,message/rfc822"
              className="sr-only"
              onChange={(e) => setArchivo(e.target.files?.[0] ?? null)}
            />
          </label>
        </Card>
      </div>

      <aside className="flex flex-col gap-4">
        <Card>
          <CardTitle className="mb-3">Qué sigue</CardTitle>
          <ol className="flex flex-col gap-3 text-sm">
            {[
              "Se arma la cotización con la ruta autorizada, el tipo de vehículo y la tarifa.",
              "Con el tonelaje y el tipo de carga se revisa si hay vehículo y chofer que cumplan.",
              "Si se cumple, Operaciones o Gerencia aprueba la solicitud.",
            ].map((t, i) => (
              <li key={t} className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-muted text-xs font-semibold">
                  {i + 2}
                </span>
                {t}
              </li>
            ))}
          </ol>
        </Card>
        <Aviso tono="info" titulo={servicio === "INTERNACIONAL" ? "Ruta internacional" : "Ruta nacional"}>
          {servicio === "INTERNACIONAL"
            ? "Se pedirá habilitación CAN para el vehículo y la cotización va con IVA 0 %."
            : "El IVA nacional lo fija Contabilidad; si no está definido, la cotización no se podrá enviar."}
        </Aviso>
        {errorGeneral && <Aviso tono="no">{errorGeneral}</Aviso>}
        <div className="flex flex-col gap-2">
          <Button
            type="submit"
            variant="accent"
            size="lg"
            disabled={formState.isSubmitting}
            onClick={() => setSiguiente("cotizar")}
          >
            Guardar y cotizar
          </Button>
          <Button
            type="submit"
            variant="outline"
            disabled={formState.isSubmitting}
            onClick={() => setSiguiente("guardar")}
          >
            Guardar
          </Button>
          <Button type="button" variant="ghost" onClick={onCancelar}>
            Cancelar
          </Button>
        </div>
      </aside>
    </form>
  );
}
