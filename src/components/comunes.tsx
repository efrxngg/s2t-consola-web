import { AlertTriangleIcon, InfoIcon } from "lucide-react";
import type * as React from "react";
import { Label } from "@/components/ui/input";
import { cn } from "@/lib/utils";

/** Campo de formulario con su etiqueta y el error debajo. */
export function Campo({
  etiqueta,
  error,
  ayuda,
  className,
  children,
}: {
  etiqueta: string;
  error?: string;
  ayuda?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    // biome-ignore lint/a11y/noLabelWithoutControl: el control llega como children
    <Label className={cn("flex flex-col gap-1.5", className)}>
      <span>{etiqueta}</span>
      {children}
      {ayuda && !error && <span className="text-xs font-normal text-muted-foreground">{ayuda}</span>}
      {error && (
        <span role="alert" className="text-xs font-normal text-destructive">
          {error}
        </span>
      )}
    </Label>
  );
}

export function Aviso({
  tono = "alerta",
  titulo,
  children,
  className,
}: {
  tono?: "alerta" | "info" | "no" | "ok";
  titulo?: string;
  children?: React.ReactNode;
  className?: string;
}) {
  const estilos = {
    alerta: "border-alerta-borde bg-alerta text-alerta-texto",
    info: "border-info-foreground/30 bg-info text-info-foreground",
    no: "border-no-foreground/30 bg-no text-no-foreground",
    ok: "border-ok-foreground/30 bg-ok text-ok-foreground",
  }[tono];
  const Icono = tono === "info" || tono === "ok" ? InfoIcon : AlertTriangleIcon;
  return (
    <div
      role={tono === "no" ? "alert" : "status"}
      className={cn("flex gap-3 rounded-md border p-3 text-sm", estilos, className)}
    >
      <Icono className="mt-0.5 size-4 shrink-0" aria-hidden />
      <div className="flex flex-col gap-1">
        {titulo && <strong className="font-semibold">{titulo}</strong>}
        {children}
      </div>
    </div>
  );
}

export function EncabezadoPagina({
  antetitulo,
  titulo,
  children,
  acciones,
}: {
  antetitulo?: React.ReactNode;
  titulo: React.ReactNode;
  children?: React.ReactNode;
  acciones?: React.ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div className="flex flex-col gap-1">
        {antetitulo && <span className="text-[13px] text-muted-foreground">{antetitulo}</span>}
        <h1 className="text-2xl font-semibold tracking-tight">{titulo}</h1>
        {children && <div className="text-sm text-muted-foreground">{children}</div>}
      </div>
      {acciones && <div className="flex flex-wrap items-center gap-2">{acciones}</div>}
    </div>
  );
}

/** Dato de solo lectura: etiqueta arriba, valor abajo. */
export function Dato({
  etiqueta,
  children,
  className,
}: {
  etiqueta: string;
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("flex flex-col gap-0.5", className)}>
      <dt className="text-xs text-muted-foreground">{etiqueta}</dt>
      <dd className="text-sm font-medium">{children}</dd>
    </div>
  );
}

export function Cargando({ texto = "Cargando…" }: { texto?: string }) {
  return <p className="py-10 text-center text-sm text-muted-foreground">{texto}</p>;
}

export function Mono({ children, className }: { children: React.ReactNode; className?: string }) {
  return <span className={cn("font-mono text-[13px]", className)}>{children}</span>;
}
