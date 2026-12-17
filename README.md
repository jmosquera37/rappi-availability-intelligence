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

Dashboard para analizar `synthetic_monitoring_visible_stores` con zona horaria `America/Bogota` y consultar los datos mediante un asistente conversacional.

## Ejecutar el proyecto

Requisitos: Node.js y npm.

```bash
npm install
cp .env.example .env.local
```

Configura Gemini como se indica en la siguiente sección y luego inicia el servidor:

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
>>>>>>> ff4c486 (Cambio en el readme)
