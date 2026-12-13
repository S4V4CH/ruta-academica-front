import { useEffect, useState } from 'react'
import MisCaminos, { caminosDe } from './MisCaminos.jsx'
import { competencias, roles, relaciones, OFERTA, pedir } from './datos.js'

const NOTA_MINIMA = 3.0 // una materia se aprueba con 3.0 o más (escala de 0 a 5)
// Umbrales de nivel (decididos con Santiago, 13 dic): el primero que se cumpla, de arriba abajo.
// Con todo cursado, nivel = nota/5: Competente = terminar con 4.0, Avanzado = con 4.5
const NIVELES = [[0.9, 'Avanzado'], [0.8, 'Competente'], [0.5, 'Intermedio'], [0.25, 'Básico'], [0.001, 'Inicial'], [0, 'Sin iniciar']]

// El nivel por competencia (propio y promedio del semestre) lo calcula el back (calculos.mjs):
// el navegador solo recibe al estudiante consultado, nunca las notas de sus compañeros.
export default function Pasaporte({ verEnRuta, verRol }) {
  const [datos, setDatos] = useState(null) // respuesta de /api/pasaporte (el estudiante sale de la sesión)
  const [encuesta, setEncuesta] = useState(undefined) // /api/encuesta: undefined = cargando, null = sin responder
  const [error, setError] = useState(false)
  const [pestana, setPestana] = useState('competencias')
  const [verNivel, setVerNivel] = useState(false) // nota "cómo se mide el nivel" (ícono ⓘ)
  const [copiado, setCopiado] = useState(false) // el ícono de copiar muestra ✓ un momento
  const [periodo, setPeriodo] = useState('') // filtro de "Materias aprobadas": '' = todos los semestres
  const [abierta, setAbierta] = useState('') // competencia desplegada con "Para fortalecerla"
  const recargar = () => pedir('/api/pasaporte').then(setDatos, () => setError(true))
  useEffect(() => {
    recargar()
    pedir('/api/encuesta').then(setEncuesta, () => setError(true))
  }, [])
  // Al guardar la encuesta (Mis caminos) se toma la nueva y se recarga el pasaporte, porque cambia el rol declarado
  const alGuardar = (e) => { setEncuesta(e); recargar() }
  if (error) return <p className="contenedor vacio">No se pudo cargar el pasaporte.</p>
  if (!datos || encuesta === undefined) return <p className="contenedor vacio">Cargando…</p>

  const est = datos.estudiante
  const rol = roles.find((r) => r.id === est.rolObjetivo)
  const cursada = (ofertaId) => est.cursadas.find((c) => c.oferta === ofertaId)

  // Una fila por competencia: nivel propio, si la pide su rol objetivo y si es
  // transversal (todas sus fuentes son formación de identidad: hoy, Ética y formación humana)
  const filas = competencias.map((c) => ({
    c,
    propio: datos.niveles[c.id].propio,
    pideRol: relaciones.competenciaRol.some((r) => r.rol === est.rolObjetivo && r.competencia === c.id),
    transversal: relaciones.ofertaCompetencia.filter((r) => r.competencia === c.id).every((r) => OFERTA[r.oferta].transversal === 'identidad'),
  })).sort((a, b) => b.propio - a.propio)
  const tecnicas = filas.filter((f) => !f.transversal)
  const iniciadas = tecnicas.filter((f) => f.propio > 0)

  // Solo logros: lo aprobado, de la mejor nota a la más baja. El promedio es el acumulado (todas las notas).
  const aprobadas = est.cursadas.filter((c) => c.nota >= NOTA_MINIMA).sort((a, b) => b.nota - a.nota)
  const promedio = est.cursadas.reduce((s, c) => s + c.nota * OFERTA[c.oferta].creditos, 0) /
    est.cursadas.reduce((s, c) => s + OFERTA[c.oferta].creditos, 0)
  // Semestre en que cursó cada periodo, contado desde su cohorte (2022-2 → 1, 2023-1 → 2, …)
  const numSemestre = (p) => { const [a, s] = p.split('-').map(Number), [ca, cs] = est.cohorte.split('-').map(Number); return (a - ca) * 2 + (s - cs) + 1 }
  const periodos = [...new Set(aprobadas.map((c) => c.periodo))].sort()
  const electivas = aprobadas.filter((c) => OFERTA[c.oferta].tipo === 'electiva').map((c) => OFERTA[c.oferta].nombre)

  // Tus caminos (tarjeta lateral, siempre visible): el rol que le gusta (o el simulado), el más afín a sus gustos
  // (solo con encuesta) y el más afín a su desempeño. Misma fórmula de afinidad que la pestaña Mis caminos.
  const caminos = caminosDe(datos, encuesta)
  const destacados = [
    [est.rolDeclarado ? 'El que te gusta' : 'Tu rol', caminos.find((f) => f.r.id === est.rolObjetivo), 'desempeno'],
    encuesta && ['Más afín a tus gustos', [...caminos].sort((a, b) => b.gusto - a.gusto)[0], 'gusto'],
    ['Más afín a tu desempeño', caminos[0], 'desempeno'],
  ]

  // Descripción del perfil por plantilla (sin IA): las 3 competencias más altas desde nivel Básico
  const fuertes = tecnicas.filter((f) => f.propio >= 0.25).slice(0, 3).map((f) => f.c.nombre.toLowerCase())
  const resumen = `Estudiante de ${est.semestre}.º semestre de Ingeniería de Sistemas en la Universidad Católica Luis Amigó` +
    (fuertes.length ? `, con formación destacada en ${fuertes.join(', ').replace(/, ([^,]*)$/, ' y $1')}` : '') +
    (electivas.length ? `. Electivas cursadas: ${electivas.join(', ')}` : '') +
    `. Con interés en desempeñarse como ${rol.nombre.toLowerCase()}.`

  // Fila de competencia desplegable. Al abrirla, "Para fortalecerla": las materias y electivas que la
  // desarrollan y que el estudiante aún no ha cursado, de la más fuerte a la más débil.
  const fila = (f) => {
    const sugerencias = relaciones.ofertaCompetencia
      // Las materias de identidad solo se sugieren para la competencia transversal (Ética), que sale de ellas
      .filter((r) => r.competencia === f.c.id && ['materia', 'electiva'].includes(OFERTA[r.oferta].tipo) && (f.transversal || OFERTA[r.oferta].transversal !== 'identidad') && !cursada(r.oferta))
      .sort((a, b) => b.peso - a.peso)
      .slice(0, 3)
    return (
    <li key={f.c.id}>
      <button className="fila-comp" aria-expanded={abierta === f.c.id} onClick={() => setAbierta(abierta === f.c.id ? '' : f.c.id)}>
        <b>{f.c.nombre}{f.transversal && <em className="etiqueta-rol transversal">Transversal</em>}</b>
        <span className="barra">
          <span className="barra-relleno" style={{ width: `${f.propio * 100}%` }} />
        </span>
        <span className="valor">{Math.round(f.propio * 100)} %</span>
        <span className={`nivel ${f.propio >= 0.5 ? 'alto' : ''}`}>{NIVELES.find(([min]) => f.propio >= min)[1]}</span>
        <svg className="flecha" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="m6 9 6 6 6-6" /></svg>
      </button>
      {abierta === f.c.id && (
        <div className="subir">
          <h3>Para fortalecerla</h3>
          {sugerencias.map((r) => (
              <div key={r.oferta} className="sugerencia">
                <div>
                  <b>{OFERTA[r.oferta].nombre}</b>
                  <small>
                    {OFERTA[r.oferta].tipo === 'materia' ? `Materia · nivel sugerido ${OFERTA[r.oferta].semestre}` : 'Electiva · cuando quieras'}
                    {` · aporta con peso ${r.peso.toFixed(1)}`}
                  </small>
                </div>
                <button className="boton" onClick={() => verEnRuta(r.oferta)}>Ver en la ruta</button>
              </div>
            ))}
          {sugerencias.length === 0 && (
            <p className="ayuda">Ya cursaste todo lo que el plan ofrece para esta competencia.</p>
          )}
        </div>
      )}
    </li>
    )
  }

  return (
    <>
      <div className="banda">
        <div className="contenedor">
          <div>
            <h1>Pasaporte de competencias</h1>
            <p>Lo que ya ganaste: tus competencias, tus mejores materias y tu perfil.</p>
          </div>
          <span className="aviso-banda">{est.alias} · semestre {est.semestre}</span>
        </div>
      </div>

      <div className="contenedor flota">
        {!est.rolDeclarado && (
          <div className="tarjeta aviso-encuesta">
            <p>Aún no has elegido tu rol. Haz la encuesta para elegir el tuyo y ver qué rol se ajusta a tus gustos y a tu desempeño.</p>
            <button className="boton-principal" onClick={() => setPestana('caminos')}>Hacer la encuesta</button>
          </div>
        )}
        <div className="fila">
          <div className="ancho pila">
            <section className="tarjeta perfil">
              <div className="portada" aria-hidden="true">
                <svg viewBox="0 0 600 120" preserveAspectRatio="none">
                  {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M0 ${90 - i * 14} C 150 ${20 + i * 10}, 350 ${130 - i * 8}, 600 ${30 + i * 12}`} />)}
                </svg>
              </div>
              <div className="avatar"><b>{est.alias.split(' ').pop()}</b></div>
              <div>
                <h2>{est.alias}</h2>
                <p className="ayuda">Ingeniería de Sistemas · Universidad Católica Luis Amigó</p>
              </div>
              <div className="chips">
                <span className="chip-dato">{est.semestre}.º semestre</span>
              </div>
              {/* Descripción para la hoja de vida (plantilla, sin IA) y botón para copiarla */}
              <div className="descripcion">
                <p>{resumen}</p>
                <button className="copiar-icono" aria-label={copiado ? 'Copiada' : 'Copiar descripción'} title={copiado ? 'Copiada' : 'Copiar descripción'}
                  onClick={() => navigator.clipboard.writeText(resumen).then(() => { setCopiado(true); setTimeout(() => setCopiado(false), 1500) })}>
                  {copiado
                    ? <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 6 9 17l-5-5" /></svg>
                    : <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="9" y="9" width="13" height="13" rx="2" /><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" /></svg>}
                </button>
              </div>
            </section>

            <div className="pestanas-perfil" role="tablist">
              {[['competencias', 'Competencias'], ['materias', `Materias aprobadas (${aprobadas.length})`], ['caminos', 'Mis caminos']].map(([clave, texto]) => (
                <button key={clave} role="tab" aria-selected={pestana === clave} className={pestana === clave ? 'activa' : ''} onClick={() => setPestana(clave)}>{texto}</button>
              ))}
            </div>

            {pestana === 'caminos' && <MisCaminos datos={datos} encuesta={encuesta} verRol={verRol} alGuardar={alGuardar} />}

            {pestana === 'competencias' && (
              <>
                <section className="tarjeta">
                  <div className="seccion-titulo">
                    <h2>Tus fortalezas</h2>
                    <button className="info" aria-expanded={verNivel} aria-label="Cómo se mide el nivel" title="Cómo se mide el nivel" onClick={() => setVerNivel(!verNivel)}>
                      <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><circle cx="12" cy="12" r="10" /><path d="M12 16v-4M12 8h.01" /></svg>
                    </button>
                  </div>
                  {verNivel && (
                    <p className="nota-nivel">El 100 % es terminar todas las materias de la competencia con 5.0. Si las terminas con 3.0 llegas a Intermedio, con 4.0 a Competente y con 4.5 a Avanzado. Es una medida por notas, no una evaluación de dominio.</p>
                  )}
                  {iniciadas.length === 0 && <p className="ayuda">Aún no hay competencias con materias aprobadas.</p>}
                  <ul className="fortalezas">
                    {iniciadas.slice(0, 6).map((f) => (
                      <li key={f.c.id}>
                        <span className="icono">{Math.round(f.propio * 100)}<small>%</small></span>
                        <div><small>{NIVELES.find(([min]) => f.propio >= min)[1]}</small><b>{f.c.nombre}</b></div>
                      </li>
                    ))}
                  </ul>
                </section>

                <section className="tarjeta">
                  <h2>Lo que pide tu rol</h2>
                  <ul className="competencias">{iniciadas.filter((f) => f.pideRol).map(fila)}</ul>
                  <h2>Otras competencias</h2>
                  {/* Las técnicas que no pide el rol y, al final, la transversal (Ética) si ya la inició */}
                  <ul className="competencias">{[...iniciadas.filter((f) => !f.pideRol), ...filas.filter((f) => f.transversal && f.propio > 0)].map(fila)}</ul>
                  {tecnicas.some((f) => f.propio === 0) && (
                    <p className="ayuda">Aún sin iniciar: {tecnicas.filter((f) => f.propio === 0).map((f) => f.c.nombre).join(', ')}.</p>
                  )}
                </section>
              </>
            )}

            {pestana === 'materias' && (
              <section className="tarjeta">
                <div className="titulo-tabla">
                  <h2>Tus mejores materias</h2>
                  <select aria-label="Filtrar por semestre" value={periodo} onChange={(e) => setPeriodo(e.target.value)}>
                    <option value="">Todos los semestres</option>
                    {periodos.map((p) => <option key={p} value={p}>Semestre {numSemestre(p)}</option>)}
                  </select>
                </div>
                <div className="tabla-scroll">
                  <table className="tabla aprobadas">
                    <thead><tr><th>Materia</th><th>Semestre</th><th>Nota</th></tr></thead>
                    <tbody>
                      {/* "Mejor desempeño" son las 3 mejores de toda la carrera, también al filtrar */}
                      {aprobadas.map((c, i) => [c, i]).filter(([c]) => !periodo || c.periodo === periodo).map(([c, i]) => (
                        <tr key={c.oferta}>
                          <td>{OFERTA[c.oferta].nombre}{OFERTA[c.oferta].tipo === 'electiva' && <small className="ayuda"> · Electiva</small>}{i < 3 && <em className="etiqueta-mejor">Mejor desempeño</em>}</td>
                          <td>{numSemestre(c.periodo)}</td>
                          <td><b>{c.nota.toFixed(1)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

          </div>

          <aside className="lado">
            <section className="tarjeta">
              <h2>Promedio acumulado</h2>
              <div className="puntaje">
                <span className="cifra">{promedio.toFixed(2)}</span><small>/ 5</small>
                <span className="segmentos" aria-hidden="true">
                  {[1, 2, 3, 4, 5].map((n) => <i key={n} style={{ '--p': `${Math.max(0, Math.min(1, promedio - n + 1)) * 100}%` }} />)}
                </span>
              </div>
              <h3 className="sub-lado">Tus caminos</h3>
              {destacados.map((d, i) => d ? (
                <button key={i} className="afinidad" onClick={() => verRol(d[1].r.id)} title="Ver ruta hacia este rol">
                  <div><small>{d[0]}</small><b>{d[1].r.nombre}</b></div>
                  <span className="cifra texto">{Math.round(d[1][d[2]] * 100)} %</span>
                </button>
              ) : (
                <button key={i} className="enlace-encuesta" onClick={() => setPestana('caminos')}>Haz la encuesta para ver el rol más afín a tus gustos →</button>
              ))}
            </section>
          </aside>
        </div>

        <footer>
          <p>Umbrales de nivel: Básico desde 25 %, Intermedio desde 50 %, Competente desde 80 % (nota 4.0) y Avanzado desde 90 % (nota 4.5).</p>
        </footer>
      </div>
    </>
  )
}
