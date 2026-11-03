import { PlusIcon, XIcon } from "lucide-react";
import { useId, useState } from "react";
import { Input } from "@/components/ui/input";

const clave = (x: string) =>
  x
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .trim()
    .toLowerCase();

/**
 * Etiquetas libres («Hotel», «Gasolinera»…): se escriben y se agregan con Enter o coma, o se
 * eligen de las sugeridas. No se repiten aunque cambien tildes o mayúsculas.
 */
export function CampoEtiquetas({
  etiqueta,
  valor,
  onCambio,
  sugerencias,
  ayuda,
}: {
  etiqueta: string;
  valor: string[];
  onCambio: (etiquetas: string[]) => void;
  sugerencias: string[];
  ayuda?: string;
}) {
  const id = useId();
  const [texto, setTexto] = useState("");
  const tiene = (x: string) => valor.some((v) => clave(v) === clave(x));
  const agregar = (cruda: string) => {
    const limpia = cruda.trim().replace(/\s+/g, " ").slice(0, 30);
    if (limpia && !tiene(limpia)) onCambio([...valor, limpia.charAt(0).toLocaleUpperCase("es") + limpia.slice(1)]);
    setTexto("");
  };
  const quitar = (x: string) => onCambio(valor.filter((v) => v !== x));
  const libres = sugerencias.filter((s) => !tiene(s));

  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[13px] font-medium">
        {etiqueta}
      </label>
      <div className="flex min-h-10 flex-wrap items-center gap-1.5 rounded-md border bg-background px-2 py-1.5 focus-within:ring-2 focus-within:ring-ring">
        {valor.map((x) => (
          <span key={x} className="flex items-center gap-1 rounded-full bg-muted py-0.5 pr-1 pl-2.5 text-xs">
            {x}
            <button
              type="button"
              aria-label={`Quitar ${x}`}
              className="rounded-full p-0.5 text-muted-foreground hover:bg-background hover:text-foreground"
              onClick={() => quitar(x)}
            >
              <XIcon className="size-3" aria-hidden />
            </button>
          </span>
        ))}
        <Input
          id={id}
          className="h-7 min-w-32 flex-1 border-0 px-1 shadow-none focus-visible:ring-0"
          placeholder={valor.length ? "" : "Escriba y pulse Enter"}
          value={texto}
          maxLength={30}
          onChange={(e) => {
            const v = e.target.value;
            // Una coma cierra la etiqueta, como Enter.
            if (v.includes(",")) {
              for (const parte of v.split(",").slice(0, -1)) agregar(parte);
              setTexto(v.split(",").at(-1) ?? "");
            } else setTexto(v);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              agregar(texto);
            } else if (e.key === "Backspace" && !texto && valor.length) {
              quitar(valor[valor.length - 1] as string);
            }
          }}
          onBlur={() => texto.trim() && agregar(texto)}
        />
      </div>
      {libres.length > 0 && (
        <div className="flex flex-wrap gap-1.5">
          {libres.slice(0, 10).map((s) => (
            <button
              key={s}
              type="button"
              className="flex items-center gap-1 rounded-full border px-2 py-0.5 text-xs text-muted-foreground hover:border-primary hover:text-foreground"
              onClick={() => agregar(s)}
            >
              <PlusIcon className="size-3" aria-hidden /> {s}
            </button>
          ))}
        </div>
      )}
      {ayuda && <p className="text-xs text-muted-foreground">{ayuda}</p>}
    </div>
  );
}
