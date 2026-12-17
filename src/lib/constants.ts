export const METRIC_NAME = "synthetic_monitoring_visible_stores" as const;
export const METRIC_LABEL = "Synthetic monitoring: visible stores";
export const TIME_ZONE = "America/Bogota" as const; // GMT-5 (dataset timestamps include -05:00)
export const UTC_OFFSET = "-05:00" as const;
export const SAMPLE_SECONDS = 10;

export const DATASET_FILE = "data/availability_clean.csv";

export const METRIC_DISCLAIMER =
  "Métrica sintética de monitoreo. El campo 'value' se muestra como el valor observado de la métrica en el tiempo; el dataset no documenta una unidad de medida ni identifica tiendas, ciudades o estados individuales. No debe interpretarse como cantidad confirmada de tiendas.";

export const GAPS_DISCLAIMER =
  "Los gaps se describen únicamente como intervalos sin observaciones en el dataset. No se asume que representen fallos del servicio ni interrupciones programadas.";
