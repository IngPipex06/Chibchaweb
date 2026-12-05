import InicioTitular from '../../componentes/titular/InicioTitular.jsx'

const ACCESOS = [
  { titulo: 'Pagos', texto: 'Medios de pago y comprobantes.', a: '/distribuidor/pagos' },
]

// El Distribuidor solo tiene el área de pagos.
export default function InicioDistribuidor() {
  return (
    <InicioTitular
      antetitulo="Distribuidor"
      descripcion="Sus pagos."
      accesos={ACCESOS}
    />
  )
}
