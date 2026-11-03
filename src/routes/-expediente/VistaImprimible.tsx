import type { Expediente } from "@/api/tipos";
import { cantidad, fecha, hoyEcuador, monto, SERVICIOS, usd } from "@/lib/formato";

const Linea = ({ ancho = "w-full" }: { ancho?: string }) => (
  <span className={`inline-block border-b border-black/60 ${ancho}`}>&nbsp;</span>
);

function Fila({ etiqueta, children }: { etiqueta: string; children: React.ReactNode }) {
  return (
    <tr className="border-b border-black/20">
      <th scope="row" className="w-56 py-1.5 pr-3 text-left font-medium">
        {etiqueta}
      </th>
      <td className="py-1.5">{children}</td>
    </tr>
  );
}

/**
 * Cotización lista para imprimir o guardar como PDF, con las secciones del formato
 * «2. Modelo cotización» de la empresa (R27): cliente, servicio, detalle económico,
 * condiciones comerciales, aceptación del cliente y «Elaborado por».
 */
export function VistaImprimible({ exp }: { exp: Expediente }) {
  const c = exp.cotizacion;
  if (!c) return null;
  const s = exp.solicitud;
  const cl = exp.cliente;
  const flete = c.valorAjustado ?? c.valorPropuesto;
  const condiciones = [s.condiciones, s.requiereCustodia ? "Requiere custodia" : null].filter(Boolean).join(". ");

  return (
    <article className="imprimible mt-4 rounded-md border bg-white p-8 text-[13px] leading-relaxed text-black">
      <header className="mb-6 flex items-start justify-between gap-6 border-b border-black/40 pb-4">
        <div className="flex items-center gap-3">
          <span aria-hidden className="block h-10 w-3 bg-accent" />
          <div>
            <p className="text-base font-bold">Bolivariana de Transportes de Carga Transbolivariana C.A.</p>
            <p className="text-xs">Tulcán, Ecuador · Transporte nacional e internacional por carretera</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-lg font-bold">COTIZACIÓN N.º {c.numero}</p>
          <p>Fecha: {fecha(c.enviadaEn?.slice(0, 10) ?? hoyEcuador())}</p>
          <p className="text-xs">Expediente {exp.numero}</p>
        </div>
      </header>

      <section className="mb-5">
        <h3 className="mb-2 font-bold uppercase">Datos del cliente</h3>
        <dl className="grid grid-cols-2 gap-x-6 gap-y-1">
          <div>
            <dt className="inline font-medium">Razón social: </dt>
            <dd className="inline">{cl.razonSocial}</dd>
          </div>
          <div>
            <dt className="inline font-medium">RUC/Cédula: </dt>
            <dd className="inline">{cl.identificacion}</dd>
          </div>
          <div className="col-span-2">
            <dt className="inline font-medium">Dirección: </dt>
            <dd className="inline">{cl.direccion ?? "—"}</dd>
          </div>
          <div>
            <dt className="inline font-medium">Contacto: </dt>
            <dd className="inline">{cl.contacto ?? "—"}</dd>
          </div>
          <div>
            <dt className="inline font-medium">Teléfono: </dt>
            <dd className="inline">{cl.telefono ?? "—"}</dd>
          </div>
          <div className="col-span-2">
            <dt className="inline font-medium">Correo electrónico: </dt>
            <dd className="inline">{cl.correo ?? "—"}</dd>
          </div>
        </dl>
      </section>

      <section className="mb-5">
        <h3 className="mb-2 font-bold uppercase">Descripción del servicio</h3>
        <table className="w-full border-collapse">
          <tbody>
            <Fila etiqueta="Origen">{s.origen}</Fila>
            <Fila etiqueta="Destino">{s.destino}</Fila>
            <Fila etiqueta="Ruta">{c.ruta.tramos.join(" → ")}</Fila>
            <Fila etiqueta="Tipo de carga">{s.tipoCarga}</Fila>
            <Fila etiqueta="Peso estimado">{cantidad(s.pesoKg, "kg")}</Fila>
            <Fila etiqueta="Volumen">{cantidad(s.volumenM3, "m³")}</Fila>
            <Fila etiqueta="Fecha estimada de transporte">{fecha(s.fechaCargue)}</Fila>
            <Fila etiqueta="Tipo de servicio">Transporte {SERVICIOS[c.ruta.servicio].toLowerCase()}</Fila>
            <Fila etiqueta="Vehículo requerido">{c.tipoVehiculoNombre}</Fila>
            <Fila etiqueta="Condiciones">{condiciones || "—"}</Fila>
          </tbody>
        </table>
      </section>

      <section className="mb-5">
        <h3 className="mb-2 font-bold uppercase">Detalle económico</h3>
        <table className="w-full border-collapse">
          <thead>
            <tr className="border-b border-black/60 text-left text-xs uppercase">
              <th className="py-1.5">Descripción</th>
              <th className="py-1.5">Cantidad</th>
              <th className="py-1.5 text-right">Valor unitario (USD)</th>
              <th className="py-1.5 text-right">Valor total (USD)</th>
            </tr>
          </thead>
          <tbody>
            <tr className="border-b border-black/20">
              <td className="py-1.5">Servicio de transporte</td>
              <td>1</td>
              <td className="text-right">{monto(flete)}</td>
              <td className="text-right">{monto(flete)}</td>
            </tr>
            {c.lineas.map((l) => (
              <tr key={`${l.descripcion}${l.total}`} className="border-b border-black/20">
                <td className="py-1.5">{l.descripcion}</td>
                <td>{l.cantidad}</td>
                <td className="text-right">{monto(l.valorUnitario)}</td>
                <td className="text-right">{monto(l.total)}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <table className="mt-2 ml-auto w-64 border-collapse">
          <tbody>
            {c.recargo && (
              <tr>
                <th scope="row" className="py-0.5 text-left font-medium">
                  Recargo financiero ({c.formaPago}, {c.recargoPorcentaje?.replace(".", ",")} %)
                </th>
                <td className="text-right">{usd(c.recargo)}</td>
              </tr>
            )}
            <tr>
              <th scope="row" className="py-0.5 text-left font-medium">
                Subtotal
              </th>
              <td className="text-right">{usd(c.subtotal)}</td>
            </tr>
            <tr>
              <th scope="row" className="py-0.5 text-left font-medium">
                IVA {monto(c.ivaPorcentaje)} %
              </th>
              <td className="text-right">{usd(c.iva)}</td>
            </tr>
            <tr className="border-t border-black/60">
              <th scope="row" className="py-1 text-left text-base font-bold">
                TOTAL
              </th>
              <td className="text-right text-base font-bold">{usd(c.total)}</td>
            </tr>
          </tbody>
        </table>
      </section>

      <section className="mb-6">
        <h3 className="mb-2 font-bold uppercase">Condiciones comerciales</h3>
        <ul className="list-disc space-y-0.5 pl-5">
          <li>La presente cotización tiene una vigencia de {c.vigenciaDias ?? "____"} días calendario.</li>
          <li>Los valores están expresados en dólares de los Estados Unidos de América.</li>
          <li>El servicio incluye únicamente las actividades descritas en esta cotización.</li>
          <li>Cualquier servicio adicional será facturado por separado.</li>
          <li>El cliente deberá proporcionar la documentación necesaria para la movilización de la carga.</li>
          <li>La forma de pago será: {c.formaPago ?? "____________"}.</li>
          <li>
            El tiempo estimado de tránsito será de {c.transitoDias != null ? `${c.transitoDias} días` : "________"}.
          </li>
        </ul>
      </section>

      <section className="mb-6 break-inside-avoid">
        <h3 className="mb-1 font-bold uppercase">Aceptación del cliente</h3>
        <p className="mb-4">
          Con la firma del presente documento, el cliente acepta las condiciones y valores descritos en esta cotización.
        </p>
        <div className="grid grid-cols-2 gap-x-8 gap-y-4">
          <p>
            Nombre: <Linea ancho="w-56" />
          </p>
          <p>
            Cargo: <Linea ancho="w-56" />
          </p>
          <p>
            Firma: <Linea ancho="w-56" />
          </p>
          <p>
            Fecha: <Linea ancho="w-40" />
          </p>
        </div>
      </section>

      <footer className="grid grid-cols-3 gap-6 border-t border-black/40 pt-4 break-inside-avoid">
        <p>
          <span className="font-medium">Elaborado por:</span> {c.creadoPor?.nombre ?? "—"}
        </p>
        <p>
          <span className="font-medium">Cargo:</span> {c.creadoPor?.cargo || "—"}
        </p>
        <p>
          Firma: <Linea ancho="w-32" />
        </p>
      </footer>
    </article>
  );
}
