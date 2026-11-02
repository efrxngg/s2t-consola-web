import { ChevronLeftIcon, ChevronRightIcon } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Select } from "@/components/ui/input";

/** Página que devuelve el BFF para una tabla paginada en el servidor. */
export type Pagina<T> = { items: T[]; total: number; pagina: number; paginas: number; tamano: number };

/** Números de página a mostrar: la primera, la última y dos alrededor de la actual. */
function numeros(actual: number, paginas: number): (number | "…")[] {
  const set = new Set([1, paginas, actual - 1, actual, actual + 1].filter((n) => n >= 1 && n <= paginas));
  const lista = [...set].sort((a, b) => a - b);
  return lista.flatMap((n, i) => (i > 0 && n - (lista[i - 1] as number) > 1 ? ["…" as const, n] : [n]));
}

/** «1–10 de 41», tamaño de página y anterior / números / siguiente. */
export function Paginacion({
  pagina,
  paginas,
  total,
  tamano,
  tamanos = [10, 25, 50],
  alCambiarPagina,
  alCambiarTamano,
  cargando = false,
}: {
  pagina: number;
  paginas: number;
  total: number;
  tamano: number;
  tamanos?: number[];
  alCambiarPagina: (pagina: number) => void;
  alCambiarTamano: (tamano: number) => void;
  cargando?: boolean;
}) {
  const desde = total === 0 ? 0 : (pagina - 1) * tamano + 1;
  const hasta = Math.min(pagina * tamano, total);
  return (
    <nav
      aria-label="Paginación"
      className="flex flex-wrap items-center justify-between gap-3 border-t px-4 py-3 text-sm text-muted-foreground"
    >
      <div className="flex items-center gap-3">
        <span aria-live="polite">
          {desde}–{hasta} de {total}
        </span>
        <label className="flex items-center gap-2">
          Por página
          <Select
            className="h-8 w-20"
            value={tamano}
            onChange={(e) => alCambiarTamano(Number(e.target.value))}
            aria-label="Filas por página"
          >
            {tamanos.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </Select>
        </label>
      </div>
      {paginas > 1 && (
        <div className="flex items-center gap-1">
          <Button
            size="sm"
            variant="ghost"
            aria-label="Página anterior"
            disabled={pagina <= 1 || cargando}
            onClick={() => alCambiarPagina(pagina - 1)}
          >
            <ChevronLeftIcon aria-hidden />
          </Button>
          {numeros(pagina, paginas).map((n, i) =>
            n === "…" ? (
              <span key={`hueco-${i}`} className="px-1">
                …
              </span>
            ) : (
              <Button
                key={n}
                size="sm"
                variant={n === pagina ? "default" : "ghost"}
                aria-label={`Página ${n}`}
                aria-current={n === pagina ? "page" : undefined}
                disabled={cargando}
                onClick={() => alCambiarPagina(n)}
                className="min-w-8"
              >
                {n}
              </Button>
            ),
          )}
          <Button
            size="sm"
            variant="ghost"
            aria-label="Página siguiente"
            disabled={pagina >= paginas || cargando}
            onClick={() => alCambiarPagina(pagina + 1)}
          >
            <ChevronRightIcon aria-hidden />
          </Button>
        </div>
      )}
    </nav>
  );
}
