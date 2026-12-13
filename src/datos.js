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

// Datos privados: el back solo entrega el estudiante consultado y agregados del tablero
export const pedir = async (ruta) => {
  const res = await fetch(`${API}${ruta}`)
  if (!res.ok) throw new Error(`${ruta}: ${res.status}`)
  return res.json()
}

// Eventos de la Ruta para el tablero. Id anónimo por pestaña del navegador (sessionStorage), sin datos personales.
// No se espera la respuesta: si el back falla, la Ruta sigue igual.
// (randomUUID solo existe en contextos seguros: https o localhost; si no, un id aleatorio corto)
const sesion = sessionStorage.getItem('sesion') ?? (crypto.randomUUID?.() ?? Math.random().toString(36).slice(2))
sessionStorage.setItem('sesion', sesion)
export const registrarEvento = (tipo, objeto) =>
  fetch(`${API}/api/eventos`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ estudiante: sesion, tipo, objeto }) }).catch(() => {})
