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
