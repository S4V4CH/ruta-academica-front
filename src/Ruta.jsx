import { useEffect, useState } from 'react'
import { oferta, competencias, roles, relaciones, registrarEvento, sesion, pedir } from './datos.js'
import Grafo from './Grafo.jsx'

const SUGERENCIAS = ['ia', 'elec_big_data', 'bd2'] // atajos de la pantalla de entrada
const MAX_OFERTAS = 5 // en modo rol, ofertas visibles antes de "Ver todas"
const clave = ({ oc, cr }) => `${oc.oferta}|${oc.competencia}|${cr.rol}` // identifica un camino
const pct = (x) => `${Math.round(x * 100)}\u00a0%` // pesos y fuerzas (0 a 1) se muestran en porcentaje
// Solo materias y electivas están en el registro académico; cursos y certificaciones son complementarios
const cuentaEnRegistro = (id) => ['materia', 'electiva'].includes(oferta.find((o) => o.id === id)?.tipo)
const etiquetaOferta = (o) => ({ materia: `Materia · nivel sugerido ${o.semestre}`, electiva: 'Electiva', curso: 'Curso complementario', certificacion: 'Certificación' })[o.tipo]

// Vista del estudiante: ruta oferta → competencias → roles, en los dos sentidos.
// modo y seleccion vienen de App para que sobrevivan al cambio de pestaña.
export default function Ruta({ modo, setModo, seleccion, setSeleccion }) {
  const [umbral, setUmbral] = useState(0.5)
  const [verTransversal, setVerTransversal] = useState(false)
  const [tipos, setTipos] = useState(['materia', 'electiva', 'curso', 'certificacion']) // tipos de oferta visibles
  const [texto, setTexto] = useState('') // lo escrito en el buscador
  const [camino, setCamino] = useState('') // camino elegido en el panel; vacío = el más fuerte
  const [verTodas, setVerTodas] = useState('') // id de la selección cuyas ofertas se despliegan todas
  // Personalización: si entra un estudiante, sus materias aprobadas y su rol objetivo (de su pasaporte).
  // El administrador no tiene pasaporte: aprobadas queda en null y el ranking sale sin marcas.
  const [aprobadas, setAprobadas] = useState(null)
  const [cursadas, setCursadas] = useState(new Set()) // todo lo cursado, aprobado o no
  const [rolObjetivo, setRolObjetivo] = useState('')
  useEffect(() => {
    if (sesion?.tipo !== 'estudiante') return
    pedir('/api/pasaporte').then((p) => {
      setAprobadas(new Set(p.estudiante.cursadas.filter((c) => c.nota >= 3).map((c) => c.oferta)))
      setCursadas(new Set(p.estudiante.cursadas.map((c) => c.oferta)))
      setRolObjetivo(p.estudiante.rolObjetivo)
    }, () => {})
  }, [])

  // Elegir una oferta o un rol; si hay algo elegido, queda registrado como evento para el tablero
  const elegir = (m, id) => {
    setModo(m); setSeleccion(id); setCamino('')
    if (id) registrarEvento(m === 'rol' ? 'explora_rol' : 'selecciona_oferta', id)
  }

  // 0. Filtros de oferta: por tipo, y la formación transversal de identidad (la ven todos los
  //    estudiantes y no orienta ninguna ruta, así que se oculta por defecto). Las competencias
  //    que se quedan sin ninguna oferta visible se ocultan también (hoy: Ética y formación humana).
  //    La formación transversal elegida explícitamente (p. ej. desde "Ver en la ruta" del pasaporte) siempre se muestra.
  const ofertaVis = oferta.filter((o) => tipos.includes(o.tipo) && (verTransversal || o.transversal !== 'identidad' || (modo === 'interes' && o.id === seleccion)))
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

  // Ranking: el mejor camino de cada oferta (modo rol) o de cada rol (modo materia). `caminos` ya viene
  // ordenado por fuerza, así que el primero de cada extremo es el mejor. En modo rol, solo las ofertas visibles.
  const extremo = (k) => (modo === 'rol' ? k.oc.oferta : k.cr.rol)
  const mejores = caminos.filter((k, i, a) => a.findIndex((x) => extremo(x) === extremo(k)) === i)
  // En modo rol, las tarjetas son siempre las MAX_OFERTAS más fuertes; el resto va en "otras opciones" por tipo
  const enTop = (k) => ofertasRuta.slice(0, MAX_OFERTAS).some((o) => o.id === k.oc.oferta)
  const ranking = mejores.filter((k) => modo !== 'rol' || enTop(k))
  const resto = modo === 'rol' ? mejores.filter((k) => !enTop(k)) : []

  // Marca personal de una materia o electiva según el registro: aprobada, cursada sin aprobar o no cursada.
  // Se usa en la banda, las tarjetas y las otras opciones. Sin "reprobada": el registro solo nombra logros.
  const marcaRegistro = (id) =>
    aprobadas.has(id) ? <em className="marca marca-ok">✓ Ya la aprobaste</em>
      : <em className="marca marca-falta">{cursadas.has(id) ? 'Por aprobar' : 'No cursada'}</em>

  const nombreSel = modo === 'interes' ? ofertaVis.find((o) => o.id === sel)?.nombre : roles.find((r) => r.id === sel)?.nombre
  const filtros = (
    <div className="tarjeta filtros">
      <b>Mostrar</b>
      {[['materia', 'Materias'], ['electiva', 'Electivas'], ['curso', 'Cursos complementarios'], ['certificacion', 'Certificaciones']].map(([tipo, etiqueta]) => (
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
          Fuerza mínima de conexión: <b>{pct(umbral)}</b>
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
                  <option key={o.id} value={o.nombre}>{o.tipo === 'materia' ? `Materia · nivel sugerido ${o.semestre}` : o.tipo === 'electiva' ? 'Electiva' : o.tipo === 'curso' ? 'Curso complementario' : 'Certificación'}</option>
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
                  <button key={r.id} onClick={() => elegir('rol', r.id)}>{r.nombre}</button>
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
            {modo === 'interes' && aprobadas && cuentaEnRegistro(sel) && (
              marcaRegistro(sel)
            )}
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
        <>
          <section className="tarjeta grafo-panel" aria-label="Mapa de la ruta">
            {compNodos.length === 0 ? (
              <p className="vacio">Sin conexiones con fuerza de {pct(umbral)} o más. Baja la fuerza mínima en Opciones avanzadas.</p>
            ) : (
              <>
                <Grafo
                  modo={modo} seleccion={sel} elegir={elegir}
                  ofertaNodos={ofertaNodos} compNodos={compNodos} rolNodos={rolNodos}
                  aristasOC={aristasOC.filter((r) => ofertaNodos.some((o) => o.id === r.oferta))} aristasCR={aristasCR}
                  caminos={caminos} elegido={elegido} setCamino={(k) => k && setCamino(clave(k))}
                  aprobadas={aprobadas}
                />
                {ofertasRuta.length > MAX_OFERTAS && (
                  <button className="ver-todas" onClick={() => setVerTodas(verTodas === sel ? '' : sel)}>
                    {verTodas === sel ? 'Ver solo las más fuertes' : `Ver todas (${ofertasRuta.length})`}
                  </button>
                )}
                <p className="ayuda">El grosor y la intensidad de cada línea son su fuerza; en naranja, el camino que estás leyendo.{aprobadas && ' En azul, lo que ya aprobaste; en gris, lo que te falta.'} Toca una línea o un ítem de la lista para ver su camino, o una materia o rol para seguir la ruta desde ahí.</p>
              </>
            )}
          </section>

          {elegido && (
            <aside className="tarjeta ranking-panel" aria-label="Lo que más te acerca">
              <div className="ranking-titulo">
                <h2>{modo === 'rol' ? 'Lo que más te acerca a este rol' : 'Roles a los que te acerca'}</h2>
                {modo === 'rol' && aprobadas && (
                  <p className="ayuda">Ya aprobaste <b>{ranking.filter((k) => aprobadas.has(k.oc.oferta)).length}</b> de {ranking.filter((k) => cuentaEnRegistro(k.oc.oferta)).length} materias y electivas de esta lista.</p>
                )}
              </div>
              {/* La explicación va en un panel fijo sobre la lista: al elegir otra tarjeta solo cambia el texto,
                  las tarjetas no se mueven. Explica el camino resaltado (`elegido`). */}
              <div className="frase" aria-live="polite">
                <p>
                  <i>{oferta.find((x) => x.id === elegido.oc.oferta).nombre}</i> te acerca a <i>{roles.find((x) => x.id === elegido.cr.rol).nombre}</i> porque
                  desarrolla <b>{competencias.find((x) => x.id === elegido.oc.competencia).nombre}</b> (aporte {pct(elegido.oc.peso)}{elegido.oc.fuente === 'validado' ? ', ajustado en revisión' : ''}),
                  {' '}una competencia que el rol pide con <b>{pct(elegido.cr.peso)}</b> {{ onet: 'según O*NET', validado: '(ajustado en revisión)' }[elegido.cr.fuente] ?? ''}.
                  {' '}Fuerza {pct(elegido.oc.peso)} × {pct(elegido.cr.peso)} = <b>{pct(elegido.fuerza)}</b>.
                </p>
                {/* Evidencia corta a la vista ("Fuente: O*NET 31.0 · ajustado…"); códigos y puntajes al abrirla */}
                {elegido.cr.evidencia && (
                  <details>
                    <summary>Fuente: {elegido.cr.evidencia.split(' · ')[0]}{elegido.cr.evidencia.match(/ · ajustado en revisión \(antes [\d.]+\)/)?.[0] ?? ''}</summary>
                    {elegido.cr.evidencia.split(' · ').slice(1).filter((p) => !p.startsWith('ajustado')).join(' · ')}
                  </details>
                )}
              </div>
              <ol className="lista-cercania">
                {ranking.map((k) => {
                  const o = oferta.find((x) => x.id === k.oc.oferta)
                  const r = roles.find((x) => x.id === k.cr.rol)
                  // Abierto: el ítem del camino resaltado (se marca en naranja; su explicación va debajo de la lista)
                  const abierto = extremo(k) === extremo(elegido)
                  return (
                    <li key={extremo(k)} className={abierto ? 'abierto' : ''}>
                      <button className="item-ranking" aria-expanded={abierto} onClick={() => setCamino(clave(k))}>
                        <b>{modo === 'rol' ? o.nombre : r.nombre}</b>
                        <span className="item-detalle">
                          {modo === 'rol' ? etiquetaOferta(o) : 'Rol'}
                          {/* Marca personal: solo con sesión de estudiante */}
                          {modo === 'rol' && aprobadas && (
                            !cuentaEnRegistro(o.id) ? <em className="marca marca-comp">Complementaria</em>
                              : marcaRegistro(o.id)
                          )}
                          {modo === 'interes' && r.id === rolObjetivo && <em className="marca marca-ok">Tu rol</em>}
                        </span>
                        <span className="item-fuerza">
                          <span className="barra"><span className="barra-relleno" style={{ width: `${k.fuerza * 100}%` }} /></span>
                          <span className="valor">{pct(k.fuerza)}</span>
                        </span>
                      </button>
                    </li>
                  )
                })}
              </ol>

              {/* Otras opciones para el rol, fuera del top: agrupadas por tipo y cerradas por defecto.
                  Al tocar una, el grafo muestra todas las ofertas y resalta su camino. */}
              {[[['materia'], 'Otras materias del plan'], [['electiva'], 'Otras electivas que puedes hacer'], [['curso', 'certificacion'], 'Cursos y certificaciones']]
                .map(([tiposGrupo, titulo]) => [titulo, resto.filter((k) => tiposGrupo.includes(oferta.find((o) => o.id === k.oc.oferta).tipo))])
                .filter(([, lista]) => lista.length > 0)
                .map(([titulo, lista]) => (
                  <details key={titulo} className="otras-opciones">
                    <summary>{titulo} <small>({lista.length})</small></summary>
                    <ul>
                      {lista.map((k) => {
                        const o = oferta.find((x) => x.id === k.oc.oferta)
                        return (
                          <li key={o.id}>
                            <button className={extremo(k) === extremo(elegido) ? 'abierto' : ''} onClick={() => { setVerTodas(sel); setCamino(clave(k)) }}>
                              <b>{o.nombre}</b>
                              <span>{aprobadas && cuentaEnRegistro(o.id) && marcaRegistro(o.id)}</span>
                              <span className="item-fuerza">
                                <span className="barra"><span className="barra-relleno" style={{ width: `${k.fuerza * 100}%` }} /></span>
                                <span className="valor">{pct(k.fuerza)}</span>
                              </span>
                            </button>
                          </li>
                        )
                      })}
                    </ul>
                  </details>
                ))}
            </aside>
          )}
        </>

        <footer>
          <p>Fuerza de un camino = qué tanto la oferta desarrolla la competencia × qué tan importante es la competencia para el rol.</p>
          <p>Datos: pensum, electivas y perfil ocupacional del programa. Pesos competencia → rol basados en O*NET 31.0 (onetcenter.org, CC BY 4.0).</p>
        </footer>
      </div>
    </>
  )
}
