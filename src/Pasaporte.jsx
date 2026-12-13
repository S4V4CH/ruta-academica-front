import { useEffect, useState } from 'react'
import { competencias, roles, relaciones, OFERTA, pedir } from './datos.js'

const NOTA_MINIMA = 3.0 // una materia se aprueba con 3.0 o más (escala de 0 a 5)
// Umbrales de nivel (decididos con Santiago, 13 dic): el primero que se cumpla, de arriba abajo.
// Con todo cursado, nivel = nota/5: Competente = terminar con 4.0, Avanzado = con 4.5
const NIVELES = [[0.9, 'Avanzado'], [0.8, 'Competente'], [0.5, 'Intermedio'], [0.25, 'Básico'], [0.001, 'Inicial'], [0, 'Sin iniciar']]

// El nivel por competencia (propio y promedio del semestre) lo calcula el back (calculos.mjs):
// el navegador solo recibe al estudiante consultado, nunca las notas de sus compañeros.
export default function Pasaporte({ verEnRuta }) {
  const [lista, setLista] = useState([]) // estudiantes para el selector (sin notas)
  const [id, setId] = useState('')
  const [datos, setDatos] = useState(null) // respuesta de /api/pasaporte/:id
  const [error, setError] = useState(false)
  const [pestana, setPestana] = useState('competencias')
  const [abierta, setAbierta] = useState('') // competencia desplegada con "Para fortalecerla"
  // Primero la lista (y un estudiante de 7.º por defecto); luego el pasaporte cada vez que cambia el id
  useEffect(() => { pedir('/api/estudiantes').then((l) => { setLista(l); setId(l.find((e) => e.semestre === 7).id) }, () => setError(true)) }, [])
  useEffect(() => { if (id) pedir(`/api/pasaporte/${id}`).then(setDatos, () => setError(true)) }, [id])
  if (error) return <p className="contenedor vacio">No se pudo cargar el pasaporte.</p>
  if (!datos) return <p className="contenedor vacio">Cargando…</p>

  const est = datos.estudiante
  const rol = roles.find((r) => r.id === est.rolObjetivo)
  const cursada = (ofertaId) => est.cursadas.find((c) => c.oferta === ofertaId)

  // Una fila por competencia: nivel propio, promedio del grupo, si la pide su rol objetivo y si es
  // transversal (todas sus fuentes son formación de identidad: hoy, Ética y formación humana)
  const filas = competencias.map((c) => ({
    c,
    propio: datos.niveles[c.id].propio,
    grupo: datos.niveles[c.id].grupo, // null si el semestre tiene menos de 5 estudiantes
    pideRol: relaciones.competenciaRol.some((r) => r.rol === est.rolObjetivo && r.competencia === c.id),
    transversal: relaciones.ofertaCompetencia.filter((r) => r.competencia === c.id).every((r) => OFERTA[r.oferta].transversal === 'identidad'),
  })).sort((a, b) => b.propio - a.propio)
  const tecnicas = filas.filter((f) => !f.transversal)
  const iniciadas = tecnicas.filter((f) => f.propio > 0)

  // Solo logros: lo aprobado, de la mejor nota a la más baja. El promedio es el acumulado (todas las notas).
  const aprobadas = est.cursadas.filter((c) => c.nota >= NOTA_MINIMA).sort((a, b) => b.nota - a.nota)
  const creditos = aprobadas.reduce((s, c) => s + OFERTA[c.oferta].creditos, 0)
  const promedio = est.cursadas.reduce((s, c) => s + c.nota * OFERTA[c.oferta].creditos, 0) /
    est.cursadas.reduce((s, c) => s + OFERTA[c.oferta].creditos, 0)
  const electivas = aprobadas.filter((c) => OFERTA[c.oferta].tipo === 'electiva').map((c) => OFERTA[c.oferta].nombre)

  // Afinidad con el rol: promedio del nivel en las competencias que pide el rol, ponderado por su peso
  const pedidas = relaciones.competenciaRol.filter((r) => r.rol === est.rolObjetivo)
  const afinidad = pedidas.reduce((s, r) => s + r.peso * filas.find((f) => f.c.id === r.competencia).propio, 0) /
    pedidas.reduce((s, r) => s + r.peso, 0)

  // Resumen de perfil por plantilla (sin IA): las 3 competencias más altas desde nivel Básico
  const fuertes = tecnicas.filter((f) => f.propio >= 0.25).slice(0, 3).map((f) => f.c.nombre.toLowerCase())
  const resumen = `Estudiante de ${est.semestre}.º semestre de Ingeniería de Sistemas en la Universidad Católica Luis Amigó` +
    (fuertes.length ? `, con formación destacada en ${fuertes.join(', ').replace(/, ([^,]*)$/, ' y $1')}` : '') +
    (electivas.length ? `. Electivas cursadas: ${electivas.join(', ')}` : '') +
    `. Con interés en desempeñarse como ${rol.nombre.toLowerCase()}.`

  // Fila de competencia desplegable. Al abrirla, "Para fortalecerla": las materias y electivas que la
  // desarrollan y que el estudiante aún no ha cursado, de la más fuerte a la más débil.
  const fila = (f) => {
    const sugerencias = relaciones.ofertaCompetencia
      .filter((r) => r.competencia === f.c.id && ['materia', 'electiva'].includes(OFERTA[r.oferta].tipo) && OFERTA[r.oferta].transversal !== 'identidad' && !cursada(r.oferta))
      .sort((a, b) => b.peso - a.peso)
      .slice(0, 3)
    return (
    <li key={f.c.id}>
      <button className="fila-comp" aria-expanded={abierta === f.c.id} onClick={() => setAbierta(abierta === f.c.id ? '' : f.c.id)}>
        <b>{f.c.nombre}</b>
        <span className="barra">
          <span className="barra-relleno" style={{ width: `${f.propio * 100}%` }} />
          {f.grupo !== null && <span className="barra-grupo" style={{ left: `${f.grupo * 100}%` }} title={`Promedio del semestre: ${Math.round(f.grupo * 100)} %`} />}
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
          <label>
            Estudiante simulado
            <select value={id} onChange={(e) => { setId(e.target.value); setAbierta('') }}>
              {lista.map((e) => (
                <option key={e.id} value={e.id}>{e.alias} · semestre {e.semestre}</option>
              ))}
            </select>
          </label>
        </div>
      </div>

      <div className="contenedor flota">
        <div className="fila">
          <div className="ancho pila">
            <section className="tarjeta perfil">
              <div className="portada" aria-hidden="true">
                <svg viewBox="0 0 600 120" preserveAspectRatio="none">
                  {[0, 1, 2, 3, 4].map((i) => <path key={i} d={`M0 ${90 - i * 14} C 150 ${20 + i * 10}, 350 ${130 - i * 8}, 600 ${30 + i * 12}`} />)}
                </svg>
              </div>
              <div className="avatar"><b>{est.alias.split(' ').pop()}</b><small>Simulado</small></div>
              <div>
                <h2>{est.alias}</h2>
                <p className="ayuda">Ingeniería de Sistemas · Universidad Católica Luis Amigó</p>
              </div>
              <div className="chips">
                <span className="chip-dato">{est.semestre}.º semestre</span>
                <span className="chip-dato">Cohorte {est.cohorte}</span>
                <span className="chip-dato">Rol objetivo: {rol.nombre}</span>
              </div>
            </section>

            <div className="pestanas-perfil" role="tablist">
              {[['competencias', 'Competencias'], ['materias', `Materias aprobadas (${aprobadas.length})`]].map(([clave, texto]) => (
                <button key={clave} role="tab" aria-selected={pestana === clave} className={pestana === clave ? 'activa' : ''} onClick={() => setPestana(clave)}>{texto}</button>
              ))}
            </div>

            {pestana === 'competencias' && (
              <>
                <section className="tarjeta">
                  <h2>Tus fortalezas</h2>
                  {iniciadas.length === 0 && <p className="ayuda">Aún no hay competencias con materias aprobadas.</p>}
                  <ul className="fortalezas">
                    {iniciadas.slice(0, 6).map((f) => (
                      <li key={f.c.id}>
                        <span className="icono">{Math.round(f.propio * 100)}<small>%</small></span>
                        <div><small>{NIVELES.find(([min]) => f.propio >= min)[1]}</small><b>{f.c.nombre}</b></div>
                      </li>
                    ))}
                  </ul>
                  {electivas.length > 0 && (
                    <div className="chips">{electivas.map((e) => <span key={e} className="chip-electiva">{e}</span>)}</div>
                  )}
                </section>

                <section className="tarjeta">
                  <div className="seccion-titulo" style={{ justifyContent: 'space-between' }}>
                    <h2>Lo que pide tu rol</h2>
                    <span className="convencion">
                      <span>■ <span style={{ color: 'var(--azul)' }}>Tu nivel</span></span>
                      {filas[0].grupo !== null && <span><span style={{ color: 'var(--naranja)' }}>|</span> Promedio de tu semestre ({datos.tamanoGrupo} estudiantes, simulado)</span>}
                    </span>
                  </div>
                  <ul className="competencias">{iniciadas.filter((f) => f.pideRol).map(fila)}</ul>
                  <h2>Otras competencias</h2>
                  <ul className="competencias">{iniciadas.filter((f) => !f.pideRol).map(fila)}</ul>
                  {tecnicas.some((f) => f.propio === 0) && (
                    <p className="ayuda">Aún sin iniciar: {tecnicas.filter((f) => f.propio === 0).map((f) => f.c.nombre).join(', ')}.</p>
                  )}
                  <p className="ayuda">
                    {filas.filter((f) => f.transversal).map((f) => `${f.c.nombre}: ${Math.round(f.propio * 100)} %`).join(', ')} (formación transversal, se muestra aparte porque no la pide ningún rol técnico).
                    El nivel se mide frente a lo que tendrás al graduarte: terminar todas sus materias con 3.0 da Intermedio, con 4.0 Competente y con 4.5 Avanzado. Una nota no equivale a dominio.
                  </p>
                </section>
              </>
            )}

            {pestana === 'materias' && (
              <section className="tarjeta">
                <h2>Tus mejores materias</h2>
                <div className="tabla-scroll">
                  <table className="tabla aprobadas">
                    <thead><tr><th>Materia</th><th>Periodo</th><th>Nota</th></tr></thead>
                    <tbody>
                      {aprobadas.map((c, i) => (
                        <tr key={c.oferta}>
                          <td>{OFERTA[c.oferta].nombre}{OFERTA[c.oferta].tipo === 'electiva' && <small className="ayuda"> · Electiva</small>}{i < 3 && <em className="etiqueta-mejor">Mejor desempeño</em>}</td>
                          <td>{c.periodo}</td>
                          <td><b>{c.nota.toFixed(1)}</b></td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            <section className="tarjeta">
              <h2>Resumen para tu hoja de vida</h2>
              <p className="ayuda resumen">{resumen}</p>
              <button className="boton-principal copiar" onClick={() => navigator.clipboard.writeText(resumen)}>Copiar resumen</button>
            </section>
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
              <div className="afinidad">
                <div><small>Afinidad con tu rol, según tus competencias</small><b>{rol.nombre}</b></div>
                <span className="cifra texto">{Math.round(afinidad * 100)} %</span>
              </div>
            </section>

            <section className="tarjeta">
              <div className="seccion-titulo" style={{ justifyContent: 'space-between' }}>
                <h2>Estadísticas</h2>
                <small className="ayuda">Cohorte {est.cohorte}</small>
              </div>
              <div className="stat-destacada">
                <div className="par"><span>Créditos aprobados</span><b>{creditos} de 150</b></div>
                <span className="barra"><span className="barra-relleno" style={{ width: `${Math.min(100, (creditos / 150) * 100)}%` }} /></span>
              </div>
              <dl className="stats">
                <div><dt>Materias aprobadas</dt><dd>{aprobadas.length}</dd></div>
                <div><dt>Electivas aprobadas</dt><dd>{electivas.length}</dd></div>
                <div><dt>Competencias en Intermedio o más</dt><dd>{tecnicas.filter((f) => f.propio >= 0.5).length}</dd></div>
                <div><dt>Competencia más fuerte</dt><dd>{iniciadas[0]?.c.nombre ?? '—'}</dd></div>
              </dl>
            </section>
          </aside>
        </div>

        <footer>
          <p>Estudiantes y notas simulados (herramientas/simular.mjs). Umbrales de nivel: Básico desde 25 %, Intermedio desde 50 %, Competente desde 80 % (nota 4.0) y Avanzado desde 90 % (nota 4.5).</p>
        </footer>
      </div>
    </>
  )
}
