import { valibotResolver } from "@hookform/resolvers/valibot";
import { useQuery } from "@tanstack/react-query";
import { PencilIcon } from "lucide-react";
import { useState } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { api } from "@/api/cliente";
import { BotonIcono } from "@/components/BotonIcono";
import { Campo } from "@/components/comunes";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Table, Td, Th } from "@/components/ui/table";
import { BotonEstado, DialogoFormulario, EstadoActivo, Seccion, useAccion, Vacio } from "./comun";
import type { AplicaA, TipoDocumento } from "./tipos";

export function useTiposDocumento() {
  return useQuery({ queryKey: ["tipos-documento"], queryFn: () => api.get<TipoDocumento[]>("/tipos-documento") });
}

const TITULOS: Record<AplicaA, [string, string]> = {
  UNIDAD: ["Documentos y equipos obligatorios del vehículo", "Un documento obligatorio vencido bloquea la unidad"],
  CHOFER: ["Documentos obligatorios del chofer", "Un documento obligatorio vencido deja al chofer como No cumple"],
  TRANSPORTISTA: [
    "Documentos del transportista tercero",
    "Plantilla de calificación: RUC, permiso de operación y póliza",
  ],
  CLIENTE: [
    "Documentos del cliente",
    "Los del registro de cliente (formato 4): con todos los obligatorios vigentes, el prospecto pasa a Registrado",
  ],
};

/** Tipos de documento configurables: obligatorio, solo internacional y días de alerta (R15). */
export function TablaTiposDocumento({ aplicaA, editable }: { aplicaA: AplicaA; editable: boolean }) {
  const tipos = useTiposDocumento();
  const [edicion, setEdicion] = useState<TipoDocumento | "nuevo" | null>(null);
  const lista = (tipos.data ?? []).filter((t) => t.aplicaA === aplicaA);
  const [titulo, descripcion] = TITULOS[aplicaA];

  return (
    <Seccion
      titulo={titulo}
      descripcion={descripcion}
      acciones={
        editable && (
          <Button size="sm" variant="outline" onClick={() => setEdicion("nuevo")}>
            Agregar documento
          </Button>
        )
      }
    >
      {tipos.data && !lista.length && <Vacio>No hay documentos configurados.</Vacio>}
      {lista.length > 0 && (
        <Table>
          <thead>
            <tr>
              <Th>Documento o equipo</Th>
              <Th>Obligatorio</Th>
              <Th>Solo internacional</Th>
              <Th>Alertar antes de vencer</Th>
              <Th>Estado</Th>
              {editable && <Th className="text-right">Acciones</Th>}
            </tr>
          </thead>
          <tbody>
            {lista.map((t) => (
              <tr key={t.id}>
                <Td>{t.nombre}</Td>
                <Td>{t.obligatorio ? "Sí" : "No"}</Td>
                <Td>{t.soloInternacional ? "Sí" : "No"}</Td>
                <Td>{t.conVencimiento ? `${t.diasAlerta} días` : "No vence"}</Td>
                <Td>
                  <EstadoActivo activo={t.activo} motivo={t.motivoEstado} />
                </Td>
                {editable && (
                  <Td className="text-right whitespace-nowrap">
                    <BotonIcono icono={PencilIcon} etiqueta={`Editar ${t.nombre}`} onClick={() => setEdicion(t)} />
                    <BotonEstado ruta={`/tipos-documento/${t.id}/estado`} activo={t.activo} nombre={t.nombre} />
                  </Td>
                )}
              </tr>
            ))}
          </tbody>
        </Table>
      )}
      {edicion && (
        <FormularioTipoDocumento
          aplicaA={aplicaA}
          tipo={edicion === "nuevo" ? null : edicion}
          alCerrar={() => setEdicion(null)}
        />
      )}
    </Seccion>
  );
}

const Esquema = v.object({
  nombre: v.pipe(v.string(), v.trim(), v.minLength(1, "Obligatorio"), v.maxLength(120)),
  obligatorio: v.boolean(),
  soloInternacional: v.boolean(),
  conVencimiento: v.boolean(),
  diasAlerta: v.pipe(
    v.string(),
    v.trim(),
    v.regex(/^\d+$/, "Días enteros, 0 o más"),
    v.check((s) => Number(s) <= 365, "Máximo 365 días"),
  ),
});
type Datos = v.InferOutput<typeof Esquema>;

function FormularioTipoDocumento({
  aplicaA,
  tipo,
  alCerrar,
}: {
  aplicaA: AplicaA;
  tipo: TipoDocumento | null;
  alCerrar: () => void;
}) {
  const form = useForm<Datos>({
    resolver: valibotResolver(Esquema),
    criteriaMode: "all",
    defaultValues: {
      nombre: tipo?.nombre ?? "",
      obligatorio: tipo?.obligatorio ?? true,
      soloInternacional: tipo?.soloInternacional ?? false,
      conVencimiento: tipo?.conVencimiento ?? true,
      diasAlerta: String(tipo?.diasAlerta ?? 30),
    },
  });
  const accion = useAccion((d: Datos) => {
    const cuerpo = { ...d, aplicaA, diasAlerta: Number(d.diasAlerta) };
    return tipo ? api.put(`/tipos-documento/${tipo.id}`, cuerpo) : api.post("/tipos-documento", cuerpo);
  }, alCerrar);
  const e = form.formState.errors;

  return (
    <DialogoFormulario
      abierto
      onOpenChange={(a) => !a && alCerrar()}
      titulo={tipo ? `Editar ${tipo.nombre}` : "Nuevo documento obligatorio"}
      enviando={accion.enviando}
      error={accion.error}
      onSubmit={form.handleSubmit((d) => accion.ejecutar(d))}
    >
      <Campo etiqueta="Nombre" error={e.nombre?.message}>
        <Input {...form.register("nombre")} aria-invalid={!!e.nombre} />
      </Campo>
      <div className="flex flex-wrap gap-x-6 gap-y-2 text-sm">
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register("obligatorio")} /> Obligatorio
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register("soloInternacional")} /> Solo rutas internacionales
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" {...form.register("conVencimiento")} /> Tiene fecha de vencimiento
        </label>
      </div>
      <Campo etiqueta="Alertar antes de vencer (días)" error={e.diasAlerta?.message} className="max-w-xs">
        <Input inputMode="numeric" {...form.register("diasAlerta")} aria-invalid={!!e.diasAlerta} />
      </Campo>
    </DialogoFormulario>
  );
}
