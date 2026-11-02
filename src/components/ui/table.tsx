import type * as React from "react";
import { cn } from "@/lib/utils";

function Table({ className, ...props }: React.ComponentProps<"table">) {
  return (
    <div className="relative w-full overflow-x-auto">
      <table className={cn("w-full border-collapse text-sm", className)} {...props} />
    </div>
  );
}

function Th({ className, ...props }: React.ComponentProps<"th">) {
  return (
    <th
      className={cn(
        // Un encabezado largo pasa a dos renglones en vez de ensanchar la tabla.
        "border-b px-3 py-2.5 text-left align-bottom text-[11px] font-semibold tracking-[0.08em] text-balance text-muted-foreground uppercase",
        className,
      )}
      {...props}
    />
  );
}

function Td({ className, ...props }: React.ComponentProps<"td">) {
  return <td className={cn("border-b border-linea px-3 py-3 align-top", className)} {...props} />;
}

export { Table, Td, Th };
