import { Link } from "@tanstack/react-router";
import { CheckIcon } from "lucide-react";
import type { Expediente } from "@/api/tipos";
import { cn } from "@/lib/utils";

export type Paso = "solicitud" | "cotizacion" | "verificacion" | "aprobacion";

const PASOS = [
  { id: "solicitud", texto: "Solicitud de cotización", to: "/expedientes/$id" },
  { id: "cotizacion", texto: "Cotización", to: "/expedientes/$id/cotizacion" },
  { id: "verificacion", texto: "Verificar transportista", to: "/expedientes/$id/verificacion" },
  { id: "aprobacion", texto: "Aprobación", to: "/expedientes/$id/aprobacion" },
] as const;

function completado(paso: Paso, exp?: Expediente): boolean {
  if (!exp) return false;
  if (paso === "solicitud") return true;
  if (paso === "cotizacion") return exp.cotizacion != null && exp.cotizacion.estado !== "BORRADOR";
  if (paso === "verificacion")
    return exp.asignacion?.resultadoUnidad === "CUMPLE" && exp.asignacion.resultadoChofer === "CUMPLE";
  return exp.estado === "APROBADO";
}

/** Los cuatro pasos de la solicitud; sin expediente solo el primero está disponible. */
export function Pasos({ actual, expediente }: { actual: Paso; expediente?: Expediente }) {
  return (
    <nav aria-label="Pasos de la solicitud" className="mb-6">
      <ol className="grid gap-2 sm:grid-cols-4">
        {PASOS.map((p, i) => {
          const esActual = p.id === actual;
          const hecho = completado(p.id, expediente);
          const contenido = (
            <>
              <span
                className={cn(
                  "flex size-6 shrink-0 items-center justify-center rounded-full border text-xs font-semibold",
                  esActual && "border-accent bg-accent text-accent-foreground",
                  !esActual && hecho && "border-primary bg-primary text-primary-foreground",
                )}
              >
                {hecho && !esActual ? <CheckIcon className="size-3.5" aria-hidden /> : i + 1}
              </span>
              {p.texto}
            </>
          );
          const clase = cn(
            "flex items-center gap-2 rounded-md border-b-2 bg-card px-3 py-2.5 text-sm",
            esActual ? "border-accent font-semibold" : "border-transparent text-muted-foreground",
          );
          return (
            <li key={p.id}>
              {expediente ? (
                <Link
                  to={p.to}
                  params={{ id: String(expediente.id) }}
                  aria-current={esActual ? "step" : undefined}
                  className={cn(clase, "hover:text-foreground")}
                >
                  {contenido}
                </Link>
              ) : (
                <span aria-current={esActual ? "step" : undefined} className={clase}>
                  {contenido}
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
