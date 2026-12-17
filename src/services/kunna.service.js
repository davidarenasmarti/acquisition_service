async function getFeatures() {
  const url   = process.env.KUNNA_URL;
  const alias = process.env.KUNNA_ALIAS;
  const token = process.env.TOKEN;

  console.log("KUNNA_URL:", url);
  console.log("KUNNA_ALIAS:", alias);

  // 1) Calcular time_range dinámico: últimas 3 horas
  const ahora = new Date();
  const hace3h = new Date(ahora.getTime() - 3 * 60 * 60 * 1000);

  // 2) Body real de Kunna
  const body = {
    time_range: {
      start: hace3h.toISOString(),
      end: ahora.toISOString()
    },
    aggregation: {
      operations: "sum",
      interval_minutes: 60,   // 1 hora → 3 registros en 3 horas
      group_by: "device_id"
    },
    filters: [
      {
        field: "device_id",
        values: [alias]
      },
      {
        field: "magnitude",
        values: ["electricityfacility"]
      }
    ],
    export_format: "json"
  };

  console.log("Body enviado a Kunna:", JSON.stringify(body, null, 2));

  // 3) Fetch
  const res = await fetch(url, {
    method: "POST",
    headers: {
      "x-token-open-api": token,          // ← ANTES era: "Authorization": `Bearer ${token}`
      "Content-Type": "application/json"
    },
    body: JSON.stringify(body)
  });
  // 4) Log detallado si falla
  if (!res.ok) {
    const errorBody = await res.text();
    console.error("Kunna respondió con status:", res.status, "body:", errorBody);
    const error = new Error(`Kunna API error: ${res.status}`);
    error.code = "BAD_GATEWAY";
    throw error;
  }

  // 5) Parsear respuesta
  const json = await res.json();
  console.log("Respuesta de Kunna:", JSON.stringify(json, null, 2));

  const records = json?.data?.records ?? [];

  if (records.length === 0) {
    console.warn("Kunna devolvió 0 registros");
    // Fallback: devolver ceros para no romper el pipeline
    const hora        = ahora.getHours();
    const dia_semana  = ahora.getDay();
    const mes         = ahora.getMonth() + 1;
    const dia_mes     = ahora.getDate();
    return [0, 0, 0, hora, dia_semana, mes, dia_mes];
  }

  // 6) Ordenar por timestamp descendente (el más reciente primero)
  records.sort((a, b) => new Date(b.timestamp) - new Date(a.timestamp));

  // 7) Extraer consumos
  const consumo_t   = records[0].value ?? 0;
  const consumo_t_1 = records[1]?.value ?? consumo_t;
  const consumo_t_2 = records[2]?.value ?? consumo_t;

  // 8) Construir vector de 7 features
  const hora        = ahora.getHours();
  const dia_semana  = ahora.getDay();        // 0=domingo, 6=sábado
  const mes         = ahora.getMonth() + 1;  // getMonth() es 0-11
  const dia_mes     = ahora.getDate();

  console.log("Features generadas:", [consumo_t, consumo_t_1, consumo_t_2, hora, dia_semana, mes, dia_mes]);

  return [consumo_t, consumo_t_1, consumo_t_2, hora, dia_semana, mes, dia_mes];
}

module.exports = { getFeatures };