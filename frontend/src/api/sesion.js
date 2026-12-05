import { createContext, useContext } from 'react'

export const ContextoDeSesion = createContext(null)
export const useSesion = () => useContext(ContextoDeSesion)

// Se recuerda solo el correo, nunca la contraseña.
export const CLAVE_CORREO = 'chibchaweb.correo'

// Cada tipo llega a su módulo.
export const INICIO_POR_TIPO = {
  Cliente: '/cliente',
  Distribuidor: '/distribuidor',
  Administrador: '/administrador',
  TécnicoDeSoporte: '/tecnico',
}
