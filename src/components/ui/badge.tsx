import { cva, type VariantProps } from "class-variance-authority";
import type * as React from "react";
import { cn } from "@/lib/utils";

const badgeVariants = cva("inline-flex items-center gap-1 rounded px-2 py-0.5 text-xs font-medium whitespace-nowrap", {
  variants: {
    variant: {
      default: "bg-primary text-primary-foreground",
      info: "bg-info text-info-foreground",
      ok: "bg-ok text-ok-foreground",
      alerta: "border border-alerta-borde bg-alerta text-alerta-texto",
      no: "bg-no text-no-foreground",
      neutro: "border bg-muted text-muted-foreground",
    },
  },
  defaultVariants: { variant: "neutro" },
});

function Badge({ className, variant, ...props }: React.ComponentProps<"span"> & VariantProps<typeof badgeVariants>) {
  return <span data-slot="badge" className={cn(badgeVariants({ variant }), className)} {...props} />;
}

export { Badge, badgeVariants };
