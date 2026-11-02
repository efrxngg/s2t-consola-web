import type { LucideIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

/**
 * Acción de una fila de tabla como ícono: la etiqueta es el nombre accesible y el aviso al pasar
 * el mouse, para que la columna Acciones no ensanche la tabla.
 */
export function BotonIcono({
  icono: Icono,
  etiqueta,
  onClick,
  peligro = false,
}: {
  icono: LucideIcon;
  etiqueta: string;
  onClick: () => void;
  /** Acción que deja de usar el registro (desactivar): se resalta en rojo al pasar el mouse. */
  peligro?: boolean;
}) {
  return (
    <Button
      type="button"
      size="icon"
      variant="ghost"
      aria-label={etiqueta}
      title={etiqueta}
      onClick={onClick}
      className={cn("size-7 text-muted-foreground hover:text-foreground", peligro && "hover:text-destructive")}
    >
      <Icono className="size-4" aria-hidden />
    </Button>
  );
}
