// Único punto de acceso a los datos. Todo viene de la API (repo ruta-academica-back).
// En desarrollo, /api pasa por el proxy de Vite; en otro despliegue, VITE_API_URL apunta al back.
export const API = import.meta.env.VITE_API_URL ?? ''

// Catálogo público del plan. App llama a cargarCatalogo() una vez, antes de mostrar cualquier vista;
// estos `export let` se llenan ahí y los componentes los importan como siempre.
export let oferta = [], competencias = [], roles = [], relaciones = {}, OFERTA = {}

export async function cargarCatalogo() {
  const res = await fetch(`${API}/api/catalogo`)
  if (!res.ok) throw new Error(`catálogo: ${res.status}`)
  ;({ oferta, competencias, roles, relaciones } = await res.json())
  OFERTA = Object.fromEntries(oferta.map((o) => [o.id, o]))
}

// Sesión de demostración: { token, tipo: 'estudiante' | 'admin', id }. Se guarda en localStorage
// para sobrevivir a recargas, pestañas nuevas y cerrar el navegador; el servidor decide qué puede ver cada token.
export let sesion = JSON.parse(localStorage.getItem('sesion') ?? 'null')
let alExpirarSesion = () => {}
export const alExpirar = (fn) => { alExpirarSesion = fn } // App la registra para volver a la entrada
const cabeceras = () => ({ 'Content-Type': 'application/json', ...(sesion && { Authorization: `Bearer ${sesion.token}` }) })

export async function entrar(tipo, id) {
  const res = await fetch(`${API}/api/sesion`, { method: 'POST', headers: cabeceras(), body: JSON.stringify({ tipo, id }) })
  if (!res.ok) throw new Error(`sesión: ${res.status}`)
  sesion = await res.json()
  localStorage.setItem('sesion', JSON.stringify(sesion))
  if (tipo === 'estudiante') localStorage.setItem('ultimoEstudiante', id) // la entrada lo preselecciona
}
export function salir() {
  fetch(`${API}/api/salir`, { method: 'POST', headers: cabeceras() }).catch(() => {})
  sesion = null
  localStorage.removeItem('sesion')
}

// Datos privados: el back solo entrega lo que la sesión puede ver (su pasaporte o el tablero)
export const pedir = async (ruta, opciones = {}) => {
  const res = await fetch(`${API}${ruta}`, { ...opciones, headers: cabeceras() })
  // 401: el token ya no sirve (se cerró la sesión o se borró la base) → se olvida y se vuelve a la entrada
  if (res.status === 401 && sesion) { sesion = null; localStorage.removeItem('sesion'); alExpirarSesion() }
  if (!res.ok) throw new Error(`${ruta}: ${res.status}`)
  return res.json()
}

// Eventos de la Ruta para el tablero. Solo los registra una sesión de estudiante; el back usa su id y semestre.
// No se espera la respuesta: si el back falla, la Ruta sigue igual.
export const registrarEvento = (tipo, objeto) => {
  if (sesion?.tipo !== 'estudiante') return
  fetch(`${API}/api/eventos`, { method: 'POST', headers: cabeceras(), body: JSON.stringify({ tipo, objeto }) }).catch(() => {})
}
