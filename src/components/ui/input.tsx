import type * as React from "react";
import { cn } from "@/lib/utils";

const campo =
  "flex w-full rounded-md border border-input bg-card px-3 text-[15px] placeholder:text-muted-foreground/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring disabled:opacity-60 aria-invalid:border-destructive";

function Input({ className, type, ...props }: React.ComponentProps<"input">) {
  return <input type={type} data-slot="input" className={cn(campo, "h-10", className)} {...props} />;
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
