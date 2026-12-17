<<<<<<< HEAD
# rappi-availability-intelligence

Dashboard de análisis para `synthetic_monitoring_visible_stores` con zona horaria `America/Bogota` y asistente conversacional basado en Gemini.

## Chat con Gemini

1. Copia `.env.example` a `.env.local`.
2. Configura `GOOGLE_GENERATIVE_AI_API_KEY` en `.env.local`. La clave solo se usa en el endpoint del servidor `POST /api/chat`; no uses el prefijo `NEXT_PUBLIC_`.
3. Ejecuta `npm run dev` y abre la aplicación. El asistente usa `gemini-3.5-flash-lite` y estadísticas calculadas por las herramientas determinísticas del servidor.

El asistente recibe el rango seleccionado en el dashboard, valida los rangos explícitos dentro del periodo disponible y no envía las filas del CSV al modelo.

## Comandos

- `npm run lint`
- `npm test`
- `npm run build`
- `npm audit`
=======
# Rappi Availability Intelligence

Prueba técnica para Rappi Engineering (2026): base de análisis de observaciones históricas de `synthetic_monitoring_visible_stores`, con validación del CSV y cálculos estadísticos reproducibles.

[![Next.js declarado](https://img.shields.io/badge/Next.js-14.2.35-000000?logo=next.js)](https://nextjs.org/) [![React declarado](https://img.shields.io/badge/React-18-149eca?logo=react)](https://react.dev/) [![TypeScript](https://img.shields.io/badge/TypeScript-5-3178c6?logo=typescript)](https://www.typescriptlang.org/) [![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-3.4-06b6d4?logo=tailwindcss)](https://tailwindcss.com/) [![Zod](https://img.shields.io/badge/Zod-4-3068b7)](https://zod.dev/) [![Vitest declarado](https://img.shields.io/badge/Vitest-2.1.9-6e9f18?logo=vitest)](https://vitest.dev/)

- **Aplicación desplegada:** (https://rappi-availability-intelligence-uan9.vercel.app/)
- **Repositorio:** [github.com/jmosquera37/rappi-availability-intelligence](https://github.com/jmosquera37/rappi-availability-intelligence)

> **Estado del checkout inspeccionado:** esta rama contiene la base técnica de la Fase 1. No contiene el dashboard interactivo ni el chatbot descritos como objetivo del proyecto. Este README diferencia capacidades presentes de las previstas.

## Índice

1. [Descripción](#descripción-del-proyecto)
2. [Funcionalidades y estado](#funcionalidades-principales-y-estado)
3. [Demostración](#demostración)
4. [Datos y metodología](#datos-y-metodología)
5. [Arquitectura](#arquitectura)
6. [Herramientas de IA](#herramientas-de-ia)
7. [Tecnologías](#tecnologías-utilizadas)
8. [Instalación y ejecución](#instalación-y-ejecución-local)
9. [Variables de entorno](#variables-de-entorno)
10. [Despliegue](#despliegue-en-vercel)
11. [Estructura](#estructura-del-proyecto)
12. [Pruebas y calidad](#pruebas-y-calidad)
13. [Limitaciones y trabajo futuro](#limitaciones-y-trabajo-futuro)
14. [Autoría y contexto](#autoría-y-contexto)

## Descripción del proyecto

Las métricas de monitoreo sintético permiten estudiar cómo cambia una observación en el tiempo, pero requieren contexto estadístico y una interpretación cuidadosa de los datos disponibles. El objetivo del proyecto es analizar el histórico de una métrica asociada a disponibilidad mediante una interfaz visual y, como evolución prevista, un asistente conversacional.

En el checkout actual, la página principal carga el CSV en el servidor y presenta un resumen técnico con conteos de calidad, mínimo, máximo, promedio, mediana, timestamps extremos e intervalos detectados. La visualización interactiva y el chatbot no están implementados en esta revisión del repositorio.

## Funcionalidades principales y estado

| Capacidad | Estado en el código inspeccionado |
|---|---|
| Resumen estadístico del dataset | Implementado en `src/app/page.tsx`, renderizado desde el servidor. |
| KPIs: mínimo, máximo, promedio y mediana | Implementados en la capa de analítica y presentados en el resumen. |
| Validación y conteo de filas inválidas y timestamps duplicados | Implementados en el cargador del CSV; el resumen muestra los conteos. |
| Agregación temporal y diaria | Funciones determinísticas implementadas; no se muestran como gráficos en la página actual. |
| Filtros interactivos por fecha | No implementados en la interfaz actual. |
| Gráficos temporales con Recharts | No implementados; Recharts no está declarado en `package.json`. |
| Vista detallada/listado de intervalos sin observaciones | Se calcula el conteo; no existe una tabla interactiva en la página actual. |
| Chatbot semántico y streaming | No implementados en este checkout. |
| Herramientas estadísticas invocables por un LLM | No implementadas en este checkout. |

## Demostración

No se encontraron capturas de pantalla en los archivos del repositorio. Cuando estén disponibles, se pueden agregar en `docs/screenshots/` y enlazar desde esta sección. El directorio y las imágenes no forman parte del checkout inspeccionado.

## Datos y metodología

### Fuente y alcance

- **Archivo:** `data/availability_clean.csv`.
- **Observaciones válidas:** 67.141, según las pruebas del CSV real.
- **Periodo calendario en Colombia:** del 1 al 11 de febrero de 2026.
- **Primer timestamp del archivo:** `2026-02-01T06:11:20-05:00`.
- **Último timestamp del archivo:** `2026-02-11T15:00:00-05:00`.
- **Métrica:** `synthetic_monitoring_visible_stores`.
- **Columnas consumidas:** `timestamp` y `value`.

### Validación y cálculos

`src/lib/data/load-availability.ts` lee el CSV desde una ruta del proyecto, valida las filas con Zod, descarta filas inválidas, conserva la primera fila cuando encuentra timestamps duplicados y ordena las observaciones cronológicamente. Las pruebas sobre el CSV comprueban 67.141 observaciones válidas, cero filas inválidas, cero duplicados y cero valores negativos para este archivo.

La capa `src/lib/analytics/` ofrece cálculos determinísticos de estadística básica, KPIs, agregación por intervalos y por día, filtrado temporal y detección de gaps. Un gap se define en `src/lib/analytics/gaps.ts` como una diferencia estrictamente mayor a 60 segundos entre dos observaciones consecutivas. Se reportan los timestamps extremos y la duración; no se deduce una causa.

### Zona horaria e interpretación

Los timestamps del archivo incluyen el offset `-05:00`; el código usa `America/Bogota` para presentar fechas, agrupar observaciones por día y etiquetar buckets temporales.

> **Limitación semántica:** el dataset no contiene identificadores individuales de tiendas, nombres, ciudades ni estados online/offline. `value` es el valor observado de la métrica: no debe presentarse como una cantidad confirmada de tiendas y el archivo no documenta una unidad de medida. La ausencia de observaciones tampoco demuestra una caída del servicio ni una interrupción programada.

## Arquitectura

La implementación actual es una aplicación Next.js con App Router y una página de servidor:

```text
Navegador
   │
   ▼
Next.js App Router ──► src/app/page.tsx
                            │
              ┌─────────────┴─────────────┐
              ▼                           ▼
     Capa de datos                 Capa de analítica
  load-availability.ts        basic-stats, kpis,
  schema.ts + Zod             aggregate, gaps,
  CSV local                   time-series
              └─────────────┬─────────────┘
                            ▼
                 Resumen renderizado por React
```

La página carga el CSV en el servidor, llama a `computeDataQuality` y compone el resumen. React renderiza la interfaz; TypeScript y las funciones de `src/lib/analytics/` realizan los cálculos. No hay un endpoint `/api/metrics` ni `/api/chat` en el árbol actual de `src/app/`.

### Arquitectura conversacional prevista

El patrón propuesto para una futura integración es **“LLM as orchestrator, TypeScript as calculator”**: el modelo interpretaría la pregunta y elegiría una herramienta; las funciones determinísticas de TypeScript calcularían las cifras y devolverían resultados acotados. Ese flujo no está conectado en el checkout actual: no se encontraron dependencias de Vercel AI SDK o Google Gemini, endpoint de chat, componentes conversacionales ni herramientas de IA.

## Herramientas de IA

No hay herramientas de IA implementadas en esta revisión. Los siguientes nombres describen el alcance solicitado para una futura fase; no son funciones disponibles actualmente:

| Herramienta prevista | Responsabilidad propuesta | Estado |
|---|---|---|
| `getOverview` | Resumen estadístico del rango: promedio, mediana, mínimo, máximo, último valor y observaciones. | No implementada |
| `getDailySummary` | Promedio, mínimo, máximo y conteo agrupados por día. | No implementada |
| `getTrend` | Evolución y variaciones dentro de un rango temporal. | No implementada |
| `getDataQuality` | Conteos de registros, inválidos, duplicados y gaps. | No implementada |
| `getGaps` | Inicio, fin y duración de intervalos sin observaciones. | No implementada |

Por la misma razón, este checkout no ejecuta Gemini, no ofrece streaming conversacional ni Tool Calling, y no tiene esquemas Zod para validar entradas de herramientas de un modelo. Zod sí se usa para validar las filas del CSV.

## Tecnologías utilizadas

Las versiones de la columna **Declarado** provienen de `package.json`. El estado del entorno instalado se detalla en [Pruebas y calidad](#pruebas-y-calidad).

| Tecnología | Declarado en el proyecto | Responsabilidad/estado |
|---|---:|---|
| Next.js | `14.2.35` | App Router, página de servidor y compilación. |
| React / React DOM | `^18` | Componentes de interfaz. |
| TypeScript | `^5` | Tipado de aplicación y analítica. |
| Tailwind CSS | `^3.4.1` | Estilos de la página. |
| Zod | `^4.4.3` | Validación de filas del CSV. |
| Vitest | `^2.1.9` | Pruebas unitarias. |
| Recharts | No declarado | No se encontró uso en el código inspeccionado. |
| Lucide React | No declarado | No se encontró uso en el código inspeccionado. |
| Vercel AI SDK / Google Gemini | No declarados | No hay integración de IA en este checkout. |
| GitHub | Remoto configurado | Repositorio de origen: [jmosquera37/rappi-availability-intelligence](https://github.com/jmosquera37/rappi-availability-intelligence). |
| Vercel | Sin configuración encontrada | No se encontró `vercel.json`, metadatos de proyecto ni URL desplegada verificable. `next.config.mjs` incluye el CSV en el tracing de salida. |

## Instalación y ejecución local

### Requisitos previos

- Git.
- Node.js y npm. `package.json` no declara una versión mínima de Node.js.

### Clonar e instalar

```bash
git clone https://github.com/jmosquera37/rappi-availability-intelligence.git
cd rappi-availability-intelligence
npm install
```

La aplicación actual no requiere una clave de Gemini para ejecutarse: no contiene el endpoint ni la integración del chatbot. Inicia el servidor de desarrollo con el script definido en `package.json`:

```bash
npm run dev
```

Abre la URL local que muestra Next.js. Comandos adicionales de validación: `npm run lint`, `npm test`, `npm run build` y `npm audit`.

## Tecnologías

- Next.js 16.5.3 con App Router y React 19.
- TypeScript y Tailwind CSS.
- Recharts para los gráficos y Lucide React para los iconos.
- Zod para validar datos y solicitudes.
- Vercel AI SDK 7 (`ai`, `@ai-sdk/react`) y `@ai-sdk/google`.
- Google Gemini, modelo `gemini-3.5-flash-lite`.

## Configurar Gemini

1. Copia `.env.example` a `.env.local`.
2. En `.env.local`, configura una clave válida de Google AI Studio:

   ```env
   GOOGLE_GENERATIVE_AI_API_KEY=tu_clave_de_google
   ```

3. Reinicia el servidor de desarrollo para cargar la variable.

La clave se utiliza solo en el servidor por `POST /api/chat`. No la incluyas en el código del navegador ni uses el prefijo `NEXT_PUBLIC_`.

## Arquitectura

El dashboard consulta `GET /api/metrics`. La capa de datos lee y valida `data/availability_clean.csv`; las funciones existentes de `src/lib/analytics` calculan KPIs, agregaciones, series temporales, calidad de datos e intervalos sin observaciones de forma determinística.

El asistente de `src/components/chat/availability-chat.tsx` usa `useChat` para enviar mensajes y recibir respuestas en streaming. Cada solicitud incluye el rango de fechas seleccionado en el dashboard. `POST /api/chat` valida el tamaño e historial de mensajes y el rango temporal, limita la ejecución de herramientas y llama a Gemini desde el servidor.

Las herramientas `getOverview`, `getDailySummary`, `getTrend`, `getDataQuality` y `getGaps` reutilizan las funciones existentes de datos y analítica. Al modelo se envían resultados estadísticos compactos, no las filas del CSV. Las fechas se interpretan en `America/Bogota`; el dataset no contiene identificadores de tiendas, ciudades ni estados online/offline, y los intervalos sin observaciones no se atribuyen a una causa.
