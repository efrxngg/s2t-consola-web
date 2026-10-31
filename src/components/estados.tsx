import type { Estado, Resultado } from "@/api/tipos";
import { Badge } from "@/components/ui/badge";
import { ESTADOS } from "@/lib/formato";

const VARIANTE_ESTADO = { SOLICITADO: "neutro", COTIZADO: "info", APROBADO: "ok", RECHAZADO: "no" } as const;

export function EstadoExpediente({ estado }: { estado: Estado }) {
  return <Badge variant={VARIANTE_ESTADO[estado]}>{ESTADOS[estado]}</Badge>;
}

const TEXTO_RESULTADO = {
  CUMPLE: "Cumple",
  POR_CONFIRMAR: "Por confirmar",
  NO_CUMPLE: "No cumple",
  NO_APLICA: "No aplica",
} as const;

/** Resultado de la verificación. Para choferes, Cumple se lee «Apto». */
export function ResultadoVerificacion({
  resultado,
  chofer = false,
}: {
  resultado: Resultado | "NO_APLICA";
  chofer?: boolean;
}) {
  const variante =
    resultado === "CUMPLE"
      ? "ok"
      : resultado === "POR_CONFIRMAR"
        ? "alerta"
        : resultado === "NO_CUMPLE"
          ? "no"
          : "neutro";
  return <Badge variant={variante}>{chofer && resultado === "CUMPLE" ? "Apto" : TEXTO_RESULTADO[resultado]}</Badge>;
}

export function textoResultado(resultado: Resultado | "NO_APLICA", chofer = false) {
  return chofer && resultado === "CUMPLE" ? "Apto" : TEXTO_RESULTADO[resultado];
}
