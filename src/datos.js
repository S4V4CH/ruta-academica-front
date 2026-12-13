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

// Sesión de demostración: { token, tipo: 'estudiante' | 'admin', id }. Se guarda en sessionStorage
// para sobrevivir a una recarga; el servidor es quien decide qué puede ver cada token.
export let sesion = JSON.parse(sessionStorage.getItem('sesion') ?? 'null')
const cabeceras = () => ({ 'Content-Type': 'application/json', ...(sesion && { Authorization: `Bearer ${sesion.token}` }) })

export async function entrar(tipo, id) {
  const res = await fetch(`${API}/api/sesion`, { method: 'POST', headers: cabeceras(), body: JSON.stringify({ tipo, id }) })
  if (!res.ok) throw new Error(`sesión: ${res.status}`)
  sesion = await res.json()
  sessionStorage.setItem('sesion', JSON.stringify(sesion))
}
export function salir() {
  fetch(`${API}/api/salir`, { method: 'POST', headers: cabeceras() }).catch(() => {})
  sesion = null
  sessionStorage.removeItem('sesion')
}

// Datos privados: el back solo entrega lo que la sesión puede ver (su pasaporte o el tablero)
export const pedir = async (ruta, opciones = {}) => {
  const res = await fetch(`${API}${ruta}`, { ...opciones, headers: cabeceras() })
  if (!res.ok) throw new Error(`${ruta}: ${res.status}`)
  return res.json()
}

// Eventos de la Ruta para el tablero. Solo los registra una sesión de estudiante; el back usa su id y semestre.
// No se espera la respuesta: si el back falla, la Ruta sigue igual.
export const registrarEvento = (tipo, objeto) => {
  if (sesion?.tipo !== 'estudiante') return
  fetch(`${API}/api/eventos`, { method: 'POST', headers: cabeceras(), body: JSON.stringify({ tipo, objeto }) }).catch(() => {})
}
