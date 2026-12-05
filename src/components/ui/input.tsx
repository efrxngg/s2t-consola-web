import type * as React from "react";
import { cn } from "@/lib/utils";

const campo =
  "flex w-full rounded-md border border-input bg-card px-3 text-[15px] placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 aria-invalid:border-destructive";

/**
 * Caracteres que admite el campo según su tipo: con inputMode numeric solo dígitos; con decimal,
 * dígitos, punto y coma (y el signo menos si `negativo`); un teléfono, dígitos, espacio, + - ( ).
 * Lo demás no se deja escribir ni pegar. Si no aplica, devuelve null.
 */
export function caracteresPermitidos(type?: string, inputMode?: string, negativo?: boolean): RegExp | null {
  if (inputMode === "numeric") return /[^0-9]/g;
  if (inputMode === "decimal") return negativo ? /[^0-9.,-]/g : /[^0-9.,]/g;
  if (type === "tel") return /[^0-9 +()-]/g;
  return null;
}

function Input({
  className,
  type,
  inputMode,
  negativo,
  onBeforeInput,
  onChange,
  ...props
}: React.ComponentProps<"input"> & { negativo?: boolean }) {
  const fuera = caracteresPermitidos(type, inputMode, negativo);
  return (
    <input
      type={type}
      inputMode={inputMode}
      data-slot="input"
      className={cn(campo, "h-10", className)}
      onBeforeInput={(e) => {
        // Una tecla que no corresponde no se inserta (sin mover el cursor); un texto más largo,
        // como lo pegado, entra y onChange le quita lo que sobra.
        const dato = (e.nativeEvent as InputEvent).data;
        if (fuera && dato?.length === 1 && dato.replace(fuera, "") === "") e.preventDefault();
        onBeforeInput?.(e);
      }}
      onChange={(e) => {
        // Lo pegado, arrastrado o autocompletado se limpia antes de llegar al formulario.
        if (fuera) {
          const limpio = e.target.value.replace(fuera, "");
          if (limpio !== e.target.value) e.target.value = limpio;
        }
        onChange?.(e);
      }}
      {...props}
    />
  );
}

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
  return <textarea data-slot="textarea" className={cn(campo, "min-h-[72px] py-2", className)} {...props} />;
}

/** Lista nativa con el estilo de los campos: accesible y sin dependencias. */
function Select({ className, ...props }: React.ComponentProps<"select">) {
  return <select data-slot="select" className={cn(campo, "h-10", className)} {...props} />;
}

function Label({ className, ...props }: React.ComponentProps<"label">) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: el control llega como hijo o con htmlFor
    <label data-slot="label" className={cn("text-[13px] font-medium text-muted-foreground", className)} {...props} />
  );
}

export { Input, Label, Select, Textarea };
