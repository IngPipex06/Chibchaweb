import { finDeMes } from './validacion.js'
import { FRANQUICIAS, TIPOS_DE_DOCUMENTO } from './valores.js'

// Campos compartidos entre medios de pago, el registro y la gestión de clientes.
export const CAMPOS_DE_TARJETA = [
  { nombre: 'franquicia', etiqueta: 'Franquicia', tipo: 'opciones', opciones: FRANQUICIAS, obligatorio: true, completo: true },
  { nombre: 'numero', etiqueta: 'Número de tarjeta', obligatorio: true, max: 23, teclado: 'numeric', completo: true, formato: 'tarjeta', marcador: '0000 0000 0000 0000', autocompletar: 'cc-number' },
  { nombre: 'fechaExpiración', etiqueta: 'Fecha de expiración', obligatorio: true, max: 5, teclado: 'numeric', formato: 'mesAño', marcador: 'MM/AA', autocompletar: 'cc-exp' },
  { nombre: 'códigoDeSeguridad', etiqueta: 'Código de seguridad (CVV)', tipo: 'contraseña', obligatorio: true, max: 3, teclado: 'numeric', formato: 'cvv', marcador: '123', autocompletar: 'cc-csc', ayuda: 'Los 3 dígitos del reverso. No se guarda.' },
]

// Si el valor guardado no es una de las opciones (por ejemplo, un cliente migrado), se conserva como opción.
export const campoTipoDocumento = (actual) => ({
  nombre: 'tipoDocumento',
  etiqueta: 'Tipo de documento',
  tipo: 'seleccion',
  opciones: actual && !TIPOS_DE_DOCUMENTO.some((o) => o.valor === actual) ? [...TIPOS_DE_DOCUMENTO, actual] : TIPOS_DE_DOCUMENTO,
  obligatorio: true,
})

export const cuerpoDeTarjeta = (v) => ({
  franquicia: v.franquicia,
  numero: String(v.numero ?? '').replace(/\s+/g, ''),
  fechaExpiración: finDeMes(String(v.fechaExpiración ?? '').trim()),
  códigoDeSeguridad: String(v.códigoDeSeguridad ?? '').trim(),
})

export const campoCorreo = { nombre: 'correo', etiqueta: 'Correo', tipo: 'correo', obligatorio: true, formato: 'correo', autocompletar: 'email' }
export const campoContraseñaNueva = { nombre: 'contraseña', etiqueta: 'Contraseña', tipo: 'contraseña', obligatorio: true, formato: 'contraseña', autocompletar: 'new-password', ayuda: 'Mínimo 8 caracteres.' }
