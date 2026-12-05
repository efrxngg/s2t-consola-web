import { valibotResolver } from "@hookform/resolvers/valibot";
import { useEffect } from "react";
import { useForm } from "react-hook-form";
import * as v from "valibot";
import { ErrorApi, mensajeDeError } from "@/api/cliente";
import { Aviso, Campo } from "@/components/comunes";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { conLetras, correoObligatorio } from "@/lib/esquemas";
import { esIdentificacionTributaria, esNombrePersona, esTelefono } from "@/lib/validaciones";
import type { DatosCliente, EstadoCliente, EstadoDocumento } from "./tipos";

export function EstadoClienteBadge({ estado }: { estado: EstadoCliente }) {
  return (
    <Badge variant={estado === "REGISTRADO" ? "ok" : "info"}>
      {estado === "REGISTRADO" ? "Registrado" : "Prospecto"}
    </Badge>
  );
}

const TEXTO_DOCUMENTO: Record<EstadoDocumento, [string, "ok" | "alerta" | "no" | "neutro"]> = {
  VIGENTE: ["Vigente", "ok"],
  POR_VENCER: ["Por vencer", "alerta"],
  VENCIDO: ["Vencido", "no"],
  FALTANTE: ["Falta", "neutro"],
  SIN_FECHA: ["Sin fecha", "alerta"],
};

export function EstadoDocumentoBadge({ estado }: { estado: EstadoDocumento }) {
  const [texto, variante] = TEXTO_DOCUMENTO[estado];
  return <Badge variant={variante}>{texto}</Badge>;
}

const obligatorio = v.pipe(v.string(), v.trim(), v.minLength(1, "Obligatorio"));
const EsquemaCliente = v.object({
  razonSocial: v.pipe(
    obligatorio,
    v.maxLength(160, "Máximo 160 caracteres"),
    conLetras("La razón social debe contener letras"),
  ),
  identificacion: v.pipe(
    obligatorio,
    v.maxLength(20, "Máximo 20 caracteres"),
    v.check(
      esIdentificacionTributaria,
      "Identificación inválida: use 5 a 20 letras, números o guiones; un RUC o cédula ecuatoriana debe ser válido",
    ),
  ),
  direccion: v.pipe(v.string(), v.trim(), v.maxLength(200, "Máximo 200 caracteres")),
  contacto: v.pipe(
    obligatorio,
    v.maxLength(160, "Máximo 160 caracteres"),
    v.check(esNombrePersona, "Ingrese un nombre válido, sin números"),
  ),
  telefono: v.pipe(obligatorio, v.check(esTelefono, "Teléfono inválido: 7 a 15 dígitos")),
  correo: correoObligatorio,
});
type Valores = v.InferOutput<typeof EsquemaCliente>;

const vacios: Valores = { razonSocial: "", identificacion: "", direccion: "", contacto: "", telefono: "", correo: "" };

/** Alta o edición de los datos del cliente según el formato 4 · Registro cliente. */
export function DialogoCliente({
  abierto,
  onOpenChange,
  titulo,
  descripcion,
  inicial,
  onGuardar,
}: {
  abierto: boolean;
  onOpenChange: (abierto: boolean) => void;
  titulo: string;
  descripcion: string;
  inicial?: DatosCliente;
  onGuardar: (datos: Omit<DatosCliente, "direccion"> & { direccion: string | null }) => Promise<unknown>;
}) {
  const form = useForm<Valores>({
    resolver: valibotResolver(EsquemaCliente),
    criteriaMode: "all",
    defaultValues: vacios,
  });
  const { register, handleSubmit, formState, reset, setError } = form;
  const e = formState.errors;

  useEffect(() => {
    if (abierto) {
      reset(
        inicial
          ? {
              razonSocial: inicial.razonSocial,
              identificacion: inicial.identificacion,
              direccion: inicial.direccion ?? "",
              contacto: inicial.contacto ?? "",
              telefono: inicial.telefono ?? "",
              correo: inicial.correo ?? "",
            }
          : vacios,
      );
    }
  }, [abierto, inicial, reset]);

  async function guardar(d: Valores) {
    try {
      await onGuardar({ ...d, direccion: d.direccion || null });
      onOpenChange(false);
    } catch (err) {
      if (err instanceof ErrorApi) {
        for (const c of err.campos) setError(c.campo as keyof Valores, { message: c.mensaje });
      }
      setError("root", { message: mensajeDeError(err) });
    }
  }

  return (
    <Dialog open={abierto} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogTitle>{titulo}</DialogTitle>
        <DialogDescription>{descripcion}</DialogDescription>
        <form onSubmit={handleSubmit(guardar)} noValidate className="mt-4 grid gap-4 sm:grid-cols-2">
          <Campo etiqueta="Razón social" error={e.razonSocial?.message} className="sm:col-span-2">
            <Input {...register("razonSocial")} aria-invalid={!!e.razonSocial} />
          </Campo>
          <Campo etiqueta="RUC / Cédula / NIT" error={e.identificacion?.message}>
            <Input {...register("identificacion")} aria-invalid={!!e.identificacion} />
          </Campo>
          <Campo etiqueta="Contacto" error={e.contacto?.message}>
            <Input {...register("contacto")} aria-invalid={!!e.contacto} />
          </Campo>
          <Campo etiqueta="Teléfono" error={e.telefono?.message}>
            <Input type="tel" {...register("telefono")} aria-invalid={!!e.telefono} />
          </Campo>
          <Campo etiqueta="Correo" error={e.correo?.message}>
            <Input type="email" {...register("correo")} aria-invalid={!!e.correo} />
          </Campo>
          <Campo etiqueta="Dirección" className="sm:col-span-2">
            <Input {...register("direccion")} />
          </Campo>
          {e.root?.message && (
            <Aviso tono="no" className="sm:col-span-2">
              {e.root.message}
            </Aviso>
          )}
          <div className="flex justify-end gap-2 sm:col-span-2">
            <Button type="button" variant="ghost" onClick={() => onOpenChange(false)}>
              Cancelar
            </Button>
            <Button type="submit" disabled={formState.isSubmitting}>
              {formState.isSubmitting ? "Guardando…" : "Guardar"}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  );
}
