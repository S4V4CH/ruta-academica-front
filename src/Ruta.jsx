import { useState } from 'react'
import { oferta, competencias, roles, relaciones, registrarEvento } from './datos.js'
import Grafo from './Grafo.jsx'

const SUGERENCIAS = ['ia', 'elec_big_data', 'bd2'] // atajos de la pantalla de entrada
const MAX_OFERTAS = 5 // en modo rol, ofertas visibles antes de "Ver todas"
const clave = ({ oc, cr }) => `${oc.oferta}|${oc.competencia}|${cr.rol}` // identifica un camino

// Vista del estudiante: ruta oferta → competencias → roles, en los dos sentidos.
// modo y seleccion vienen de App para que sobrevivan al cambio de pestaña.
export default function Ruta({ modo, setModo, seleccion, setSeleccion }) {
  const [umbral, setUmbral] = useState(0.5)
  const [verTransversal, setVerTransversal] = useState(false)
  const [tipos, setTipos] = useState(['materia', 'electiva', 'curso', 'certificacion']) // tipos de oferta visibles
  const [texto, setTexto] = useState('') // lo escrito en el buscador
  const [camino, setCamino] = useState('') // camino elegido en el panel; vacío = el más fuerte
  const [verTodas, setVerTodas] = useState('') // id de la selección cuyas ofertas se despliegan todas

  // Elegir una oferta o un rol; si hay algo elegido, queda registrado como evento para el tablero
  const elegir = (m, id) => {
    setModo(m); setSeleccion(id); setCamino('')
    if (id) registrarEvento(m === 'rol' ? 'explora_rol' : 'selecciona_oferta', id)
  }

  // 0. Filtros de oferta: por tipo, y la formación transversal de identidad (la ven todos los
  //    estudiantes y no orienta ninguna ruta, así que se oculta por defecto). Las competencias
  //    que se quedan sin ninguna oferta visible se ocultan también (hoy: Ética y formación humana).
  const ofertaVis = oferta.filter((o) => tipos.includes(o.tipo) && (verTransversal || o.transversal !== 'identidad'))
  const ocVis = relaciones.ofertaCompetencia.filter((r) => ofertaVis.some((o) => o.id === r.oferta))
  const compVis = competencias.filter((c) => ocVis.some((r) => r.competencia === c.id))
  const crVis = relaciones.competenciaRol.filter((r) => compVis.some((c) => c.id === r.competencia))

  // Si la oferta elegida quedó oculta por un filtro, se trata como si no hubiera selección.
  // No se borra: al volver a mostrarla, la ruta reaparece.
  const sel = modo === 'interes' && !ofertaVis.some((o) => o.id === seleccion) ? '' : seleccion

  // 1. Solo se consideran las conexiones con fuerza suficiente
  const aristasOC0 = ocVis.filter((r) => r.peso >= umbral)
  const aristasCR0 = crVis.filter((r) => r.peso >= umbral)

  // 2. Competencias de la ruta: salen de la oferta elegida o del rol elegido
  const compIds =
    modo === 'interes'
      ? aristasOC0.filter((r) => r.oferta === sel).map((r) => r.competencia)
      : aristasCR0.filter((r) => r.rol === sel).map((r) => r.competencia)

  // 3. Conexiones de la ruta, en ambos tramos
  const aristasOC = aristasOC0.filter((r) =>
    modo === 'interes' ? r.oferta === sel : compIds.includes(r.competencia)
  )
  const aristasCR = aristasCR0.filter((r) =>
    modo === 'rol' ? r.rol === sel : compIds.includes(r.competencia)
  )

  // 5. Caminos oferta → competencia → rol, con fuerza = peso1 × peso2 (va antes del paso 4
  //    porque las ofertas se ordenan por la fuerza de su mejor camino)
  const caminos = aristasOC
    .flatMap((oc) => aristasCR.filter((cr) => cr.competencia === oc.competencia).map((cr) => ({ oc, cr, fuerza: oc.peso * cr.peso })))
    .sort((a, b) => b.fuerza - a.fuerza)
  const elegido = caminos.find((k) => clave(k) === camino) ?? caminos[0]

  // 4. Nodos de cada columna. En modo rol, las ofertas van de la más fuerte a la más débil
  //    y solo se muestran las primeras MAX_OFERTAS, salvo que se pida ver todas.
  const ofertasRuta = (modo === 'interes' ? [sel] : [...new Set(caminos.map((k) => k.oc.oferta))])
    .map((id) => ofertaVis.find((o) => o.id === id))
    .filter(Boolean)
  const ofertaNodos = verTodas === sel ? ofertasRuta : ofertasRuta.slice(0, MAX_OFERTAS)
  const compNodos = compVis.filter((c) => compIds.includes(c.id))
  const rolNodos = (modo === 'rol' ? [sel] : [...new Set(aristasCR.map((r) => r.rol))])
    .map((id) => roles.find((r) => r.id === id))
    .filter(Boolean)

  const nombreSel = modo === 'interes' ? ofertaVis.find((o) => o.id === sel)?.nombre : roles.find((r) => r.id === sel)?.nombre
  const filtros = (
    <div className="tarjeta filtros">
      <b>Mostrar</b>
      {[['materia', 'Materias'], ['electiva', 'Electivas'], ['curso', 'Cursos complementarios (ejemplo)'], ['certificacion', 'Certificaciones (ejemplo)']].map(([tipo, etiqueta]) => (
        <label key={tipo} className="filtro">
          <input
            type="checkbox" checked={tipos.includes(tipo)}
            // marcar agrega el tipo a la lista; desmarcar lo quita
            onChange={(e) => setTipos(e.target.checked ? [...tipos, tipo] : tipos.filter((t) => t !== tipo))}
          />
          {etiqueta}
        </label>
      ))}
      <label className="filtro">
        <input type="checkbox" checked={verTransversal} onChange={(e) => setVerTransversal(e.target.checked)} />
        Formación transversal
      </label>
      <details>
        <summary>Opciones avanzadas</summary>
        <label className="umbral">
          Fuerza mínima de conexión: <b>{umbral.toFixed(1)}</b>
          <input type="range" min="0.3" max="1" step="0.1" value={umbral} onChange={(e) => setUmbral(Number(e.target.value))} />
        </label>
      </details>
    </div>
  )

  // Pantalla de entrada: dos puertas, por materia o por rol
  if (sel === '') {
    return (
      <>
        <div className="banda">
          <div className="contenedor">
            <div>
              <h1 className="grande">¿Hacia dónde te lleva cada materia?</h1>
              <p>Conecta las materias, electivas, cursos complementarios y certificaciones con las competencias que desarrollan y los roles profesionales a los que acercan. Elige por dónde empezar.</p>
            </div>
          </div>
        </div>
        <div className="contenedor flota">
          <div className="rejilla">
            <section className="tarjeta">
              <h2>Me interesa una materia</h2>
              <p className="ayuda">Mira qué competencias desarrolla y a qué roles te acerca.</p>
              <label htmlFor="buscar-oferta"><b>Busca una materia, electiva o certificación</b></label>
              {/* Buscador nativo: el datalist sugiere mientras se escribe; al coincidir un nombre exacto se elige */}
              <input
                id="buscar-oferta" type="search" list="lista-oferta" placeholder="Ej.: Estadística, Big Data, AWS…" value={texto}
                onChange={(e) => {
                  const o = ofertaVis.find((x) => x.nombre === e.target.value)
                  if (o) { elegir('interes', o.id); setTexto('') } else setTexto(e.target.value)
                }}
              />
              <datalist id="lista-oferta">
                {ofertaVis.map((o) => (
                  <option key={o.id} value={o.nombre}>{o.tipo === 'materia' ? `Materia · nivel sugerido ${o.semestre}` : o.tipo === 'electiva' ? 'Electiva' : o.tipo === 'curso' ? 'Curso complementario (ejemplo)' : 'Certificación (ejemplo)'}</option>
                ))}
              </datalist>
              <div className="chips">
                <span className="ayuda">Sugerencias:</span>
                {ofertaVis.filter((o) => SUGERENCIAS.includes(o.id)).map((o) => (
                  <button key={o.id} className="chip" onClick={() => elegir('interes', o.id)}>{o.nombre}</button>
                ))}
              </div>
            </section>
            <section className="tarjeta">
              <h2>Quiero llegar a ser…</h2>
              <p className="ayuda">Mira qué competencias pide el rol y qué ofertas del plan las desarrollan.</p>
              <div className="roles-inicio">
                {roles.map((r) => (
                  <button key={r.id} onClick={() => elegir('rol', r.id)}>{r.nombre}{r.fuente !== 'oficial' ? ' (propuesto)' : ''}</button>
                ))}
              </div>
            </section>
          </div>
          {filtros}
          <div className="leyenda">
            <span style={{ '--c': 'var(--gris)' }}>Oferta académica</span>
            <span style={{ '--c': 'var(--azul)' }}>Competencia</span>
            <span style={{ '--c': 'var(--naranja)' }}>Rol profesional</span>
          </div>
        </div>
      </>
    )
  }

  return (
    <>
      <div className="banda">
        <div className="contenedor">
          <div>
            <button className="volver" onClick={() => setSeleccion('')}>← Empezar de nuevo</button>
            <h1>Ruta {modo === 'interes' ? 'desde' : 'hacia'} <span className="acento">{nombreSel}</span></h1>
            <p>
              {compNodos.length} {compNodos.length === 1 ? 'competencia' : 'competencias'} y {modo === 'interes' ? `${rolNodos.length} ${rolNodos.length === 1 ? 'rol' : 'roles'} a los que acerca` : `${ofertasRuta.length} ofertas del plan que las desarrollan`}.
            </p>
          </div>
          <div className="modos" role="group" aria-label="Modo">
            <button className={modo === 'interes' ? 'activo' : ''} aria-pressed={modo === 'interes'} onClick={() => elegir('interes', '')}>Por materia</button>
            <button className={modo === 'rol' ? 'activo' : ''} aria-pressed={modo === 'rol'} onClick={() => elegir('rol', '')}>Por rol</button>
          </div>
        </div>
      </div>

      <div className="contenedor flota">
        {filtros}
        <div className="fila">
          <section className="tarjeta ancho grafo-panel" aria-label="Mapa de la ruta">
            {compNodos.length === 0 ? (
              <p className="vacio">Sin conexiones con fuerza de {umbral.toFixed(1)} o más. Baja la fuerza mínima en Opciones avanzadas.</p>
            ) : (
              <>
                <Grafo
                  modo={modo} seleccion={sel} elegir={elegir}
                  ofertaNodos={ofertaNodos} compNodos={compNodos} rolNodos={rolNodos}
                  aristasOC={aristasOC.filter((r) => ofertaNodos.some((o) => o.id === r.oferta))} aristasCR={aristasCR}
                  caminos={caminos} elegido={elegido} setCamino={(k) => k && setCamino(clave(k))}
                />
                {ofertasRuta.length > MAX_OFERTAS && (
                  <button className="ver-todas" onClick={() => setVerTodas(verTodas === sel ? '' : sel)}>
                    {verTodas === sel ? 'Ver solo las más fuertes' : `Ver todas (${ofertasRuta.length})`}
                  </button>
                )}
                <p className="ayuda">El grosor de cada línea es la fuerza de la conexión. Toca una línea para ver ese camino, o una materia o rol para seguir la ruta desde ahí.</p>
              </>
            )}
          </section>

          {elegido && (
            <aside className="destacado lado" aria-label="Camino seleccionado">
              <h2>Por qué este camino</h2>
              <ol className="pasos">
                <li className="paso" style={{ '--c': '#b9c6c9' }}><small>Oferta</small><b>{oferta.find((o) => o.id === elegido.oc.oferta).nombre}</b></li>
                <li className="enlace-paso">la desarrolla con peso <b>{elegido.oc.peso.toFixed(1)}</b>{elegido.oc.fuente === 'validado' ? ' · ajustado en revisión' : ''}</li>
                <li className="paso" style={{ '--c': '#5cc3dc' }}><small>Competencia</small><b>{competencias.find((c) => c.id === elegido.oc.competencia).nombre}</b></li>
                <li className="enlace-paso">
                  el rol la pide con peso <b>{elegido.cr.peso.toFixed(1)}</b> · {{ onet: 'O*NET', validado: 'ajustado en revisión', propuesto: 'propuesto' }[elegido.cr.fuente]}
                </li>
                <li className="paso" style={{ '--c': 'var(--naranja)' }}><small>Rol</small><b>{roles.find((r) => r.id === elegido.cr.rol).nombre}</b></li>
              </ol>
              <div className="total">Fuerza del camino <b>{elegido.fuerza.toFixed(2)}</b></div>
              {elegido.cr.evidencia && <p className="ayuda">Evidencia: {elegido.cr.evidencia}</p>}
              {caminos.length > 1 && (
                <>
                  <span className="rotulo">Otros caminos fuertes</span>
                  <ul className="otros">
                    {caminos.filter((k) => k !== elegido).slice(0, 4).map((k) => (
                      <li key={clave(k)}>
                        <button onClick={() => setCamino(clave(k))}>
                          <span>{oferta.find((o) => o.id === k.oc.oferta).nombre} → {roles.find((r) => r.id === k.cr.rol).nombre}</span>
                          <b>{k.fuerza.toFixed(2)}</b>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </aside>
          )}
        </div>

        <footer>
          <p>Fuerza de un camino = qué tanto la oferta desarrolla la competencia × qué tan importante es la competencia para el rol.</p>
          <p>Datos: pensum, electivas y perfil ocupacional oficiales. Pesos competencia → rol basados en O*NET 31.0 (onetcenter.org, CC BY 4.0) cuando hay un equivalente; el resto de pesos, las competencias y los roles extra son propuestas por validar; los cursos complementarios y las certificaciones son ejemplos.</p>
        </footer>
      </div>
    </>
  )
}
