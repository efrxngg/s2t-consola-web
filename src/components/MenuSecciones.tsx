import type { LucideIcon } from "lucide-react";
import { Tabs as TabsPrimitive } from "radix-ui";
import type * as React from "react";
import { useEffect, useRef } from "react";
import { cn } from "@/lib/utils";

export type Seccion<T extends string> = { id: T; etiqueta: string; icono: LucideIcon; grupo: string };

/**
 * Secciones de una pantalla de configuración: menú lateral izquierdo agrupado en pantallas
 * anchas y fila deslizable en el teléfono. Las secciones van en el orden en que se configuran
 * (primero lo que las demás necesitan). El contenido son los TabsContent de cada sección.
 */
export function MenuSecciones<T extends string>({
  etiqueta,
  secciones,
  activa,
  onCambio,
  children,
}: {
  etiqueta: string;
  secciones: Seccion<T>[];
  activa: T;
  onCambio: (id: T) => void;
  children: React.ReactNode;
}) {
  const menu = useRef<HTMLDivElement>(null);
  const grupos = [...new Set(secciones.map((s) => s.grupo))];

  // En el teléfono el menú se desliza de lado: se muestra la opción activa.
  useEffect(() => {
    menu.current?.querySelector("[data-state=active]")?.scrollIntoView({ block: "nearest", inline: "nearest" });
  }, [activa]);

  return (
    <TabsPrimitive.Root
      value={activa}
      orientation="vertical"
      onValueChange={(valor) => onCambio(valor as T)}
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[220px_minmax(0,1fr)]"
    >
      <TabsPrimitive.List
        ref={menu}
        aria-label={etiqueta}
        className="-mx-6 flex scroll-px-6 gap-1 overflow-x-auto border-b px-6 pb-2 lg:sticky lg:top-6 lg:mx-0 lg:flex-col lg:overflow-visible lg:rounded-md lg:border lg:bg-card lg:p-2"
      >
        {grupos.map((grupo, i) => (
          <div key={grupo} className="contents lg:flex lg:flex-col lg:gap-0.5">
            <span
              aria-hidden
              className={cn(
                "hidden px-3 pb-1 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase lg:block",
                i > 0 ? "lg:mt-3" : "lg:mt-1",
              )}
            >
              {grupo}
            </span>
            {secciones
              .filter((s) => s.grupo === grupo)
              .map(({ id, etiqueta: texto, icono: Icono }) => (
                <TabsPrimitive.Trigger
                  key={id}
                  value={id}
                  className="flex shrink-0 items-center gap-2.5 rounded-md px-3 py-2 text-left text-sm font-medium whitespace-nowrap text-muted-foreground hover:bg-muted hover:text-foreground data-[state=active]:bg-primary data-[state=active]:text-primary-foreground"
                >
                  <Icono className="size-4 shrink-0" aria-hidden />
                  {texto}
                </TabsPrimitive.Trigger>
              ))}
          </div>
        ))}
      </TabsPrimitive.List>
      <div className="min-w-0">{children}</div>
    </TabsPrimitive.Root>
  );
}
