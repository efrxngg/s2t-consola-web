import type { Expediente } from "@/api/tipos";
import { cantidad, fecha, fechaHora, hoyEcuador, monto, usd } from "@/lib/formato";

/** Cotización lista para imprimir o guardar como PDF (R19): logo, número COT-TB y sus datos. */
export function VistaImprimible({ exp }: { exp: Expediente }) {
  const c = exp.cotizacion;
  if (!c) return null;
  const s = exp.solicitud;
  return (
    <article className="imprimible mt-4 rounded-md border bg-white p-8 text-[13px] text-black">
      <header className="mb-6 flex items-start justify-between gap-6 border-b pb-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="block h-10 w-3 bg-accent" />
          <div>
            <p className="text-base font-bold">Bolivariana de Transportes de Carga Transbolivariana C.A.</p>
            <p className="text-xs text-muted-foreground">
              Tulcán, Ecuador · Transporte nacional e internacional por carretera
            </p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-semibold">Cotización</p>
          <p className="font-mono">{c.numero}</p>
          <p className="text-xs">Expediente {exp.numero}</p>
          <p className="text-xs">Fecha {fecha(c.enviadaEn?.slice(0, 10) ?? hoyEcuador())}</p>
        </div>
      </header>
      <section className="mb-4 grid grid-cols-2 gap-4">
        <div>
          <p className="text-xs uppercase text-muted-foreground">Cliente</p>
          <p className="font-medium">{exp.cliente.razonSocial}</p>
          <p>RUC / NIT {exp.cliente.identificacion}</p>
          {exp.cliente.correo && <p>{exp.cliente.correo}</p>}
        </div>
        <div>
          <p className="text-xs uppercase text-muted-foreground">Servicio</p>
          <p className="font-medium">{c.ruta.tramos.join(" → ")}</p>
          <p>
            {c.tipoVehiculoNombre} · cargue {fecha(s.fechaCargue)}
          </p>
          <p>
            {s.tipoCarga} · {cantidad(s.pesoKg, "kg")} · {cantidad(s.volumenM3, "m³")}
            {s.bultos ? ` · ${s.bultos}` : ""}
          </p>
        </div>
      </section>
      <table className="mb-4 w-full border-collapse">
        <thead>
          <tr className="border-b text-left text-xs uppercase">
            <th className="py-1.5">Descripción</th>
            <th className="py-1.5">Cant.</th>
            <th className="py-1.5 text-right">Unitario USD</th>
            <th className="py-1.5 text-right">Total USD</th>
          </tr>
        </thead>
        <tbody>
          <tr className="border-b">
            <td className="py-1.5">Servicio de transporte {c.ruta.nombre.replace(" → ", " – ")}</td>
            <td>1</td>
            <td className="text-right">{monto(c.valorAjustado ?? c.valorPropuesto)}</td>
            <td className="text-right">{monto(c.valorAjustado ?? c.valorPropuesto)}</td>
          </tr>
          {c.lineas.map((l) => (
            <tr key={`${l.descripcion}${l.total}`} className="border-b">
              <td className="py-1.5">{l.descripcion}</td>
              <td>{l.cantidad}</td>
              <td className="text-right">{monto(l.valorUnitario)}</td>
              <td className="text-right">{monto(l.total)}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="ml-auto max-w-[260px]">
        <p className="flex justify-between">
          <span>Subtotal</span>
          <span>{monto(c.subtotal)}</span>
        </p>
        <p className="flex justify-between">
          <span>IVA {monto(c.ivaPorcentaje)} %</span>
          <span>{monto(c.iva)}</span>
        </p>
        <p className="flex justify-between border-t pt-1 text-base font-bold">
          <span>Total</span>
          <span>{usd(c.total)}</span>
        </p>
      </div>
      <footer className="mt-6 border-t pt-3 text-xs">
        <p>
          Vigencia: {c.vigenciaDias ? `${c.vigenciaDias} días calendario` : "[días]"} · Forma de pago:{" "}
          {c.formaPago ?? "[forma de pago]"} · Tránsito estimado:{" "}
          {c.transitoDias != null ? `${c.transitoDias} días` : "[días]"}
        </p>
        <p className="mt-1">
          Valores en dólares. Servicios adicionales se facturan por separado. El cliente entrega la documentación para
          movilizar la carga.
        </p>
        {c.enviadaEn && <p className="mt-1 text-muted-foreground">Enviada el {fechaHora(c.enviadaEn)}</p>}
      </footer>
    </article>
  );
}
