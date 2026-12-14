# Ruta académica · front

Interfaz de Ruta académica, el prototipo para Ingeniería de Sistemas de la Universidad Católica Luis Amigó (reto técnico de la Unidad de Estrategia del Dato y Analítica). Es solo interfaz: todos los datos vienen de la API del repo `ruta-academica-back`.

## Vistas

Se entra con una **cuenta de demostración** (sin contraseña): el **estudiante** ve su Pasaporte (inicio), Mis caminos y la Ruta; el **administrador**, el Tablero (inicio) y la Ruta. Los permisos los hace cumplir el back.

- **Ruta:** grafo materia → competencia → rol. Se explora por materia o por rol, y la lista "Lo que más te acerca" ordena las ofertas (o los roles) por fuerza; al abrir un ítem se ilumina su camino y una frase explica los pesos y la evidencia. Para el estudiante, cada oferta dice si ya la aprobó o le falta. Cada elección del estudiante se registra como evento para el tablero.
- **Pasaporte:** perfil de logros del estudiante que inició sesión: nivel por competencia, fortalezas, mejores materias, afinidad con su rol y resumen para la hoja de vida.
- **Mis caminos:** encuesta (materias que disfrutaste, de 1 a 3 roles, competencias) y su resultado: el rol que te gusta, el más afín a tus gustos y el más afín a tu desempeño, con los 9 roles comparados. Un clic en un rol abre su ruta.
- **Tablero:** hallazgos del plan (datos oficiales) e interés de los estudiantes (simulados más los registrados en vivo), siempre agregado.

## Cómo ejecutarlo

Requisitos: Node 18 o superior, y el back corriendo (`npm start` en `ruta-academica-back`, puerto 3000).

```
npm install
npm run dev     # http://localhost:5173 (el proxy de Vite envía /api al puerto 3000)
npm run build   # versión estática en dist/
```

Si el back está en otra dirección, compila con `VITE_API_URL=https://dirección-del-back npm run build`, y en el back configura `ORIGEN` con la dirección del front.

## Estructura

```
src/
  App.jsx          pestañas, estado compartido y carga del catálogo
  datos.js         único punto de acceso a la API
  Ruta.jsx         cálculo de la ruta y panel del camino
  Grafo.jsx        dibujo del grafo (SVG)
  Pasaporte.jsx    perfil del estudiante (los niveles llegan calculados desde el back)
  Tablero.jsx      indicadores institucionales (agregados del back)
  styles.css       identidad institucional
```

La documentación del proyecto (decisiones, fórmulas, origen de los datos y límites) está en la carpeta de entrega (Google Drive).

- **Carpeta de entrega (Drive):** https://drive.google.com/drive/folders/1iFhbCyJ8p5k4qNJvTgORcG_g1VKueLxI?usp=sharing
- **Aplicación publicada:** https://35-222-148-12.sslip.io
- **Tablero Kanban (Trello):** https://trello.com/b/tYWI9bCv
- **API y datos:** https://github.com/S4V4CH/ruta-academica-back
