const https = require("https");

exports.handler = async (event) => {
  if (event.httpMethod !== "POST") {
    return { statusCode: 405, body: "Method Not Allowed" };
  }

  const ACCESS_TOKEN = process.env.MP_ACCESS_TOKEN;
  if (!ACCESS_TOKEN) {
    return { statusCode: 500, body: JSON.stringify({ error: "MP_ACCESS_TOKEN no configurado" }) };
  }

  let body;
  try {
    body = JSON.parse(event.body);
  } catch {
    return { statusCode: 400, body: JSON.stringify({ error: "Body inválido" }) };
  }

  const { nombre, precio, cantidad = 1 } = body;
  if (!nombre || !precio) {
    return { statusCode: 400, body: JSON.stringify({ error: "Faltan nombre o precio" }) };
  }

  const preference = {
    items: [
      {
        title: nombre,
        quantity: cantidad,
        unit_price: Number(precio),
        currency_id: "ARS",
      },
    ],
    back_urls: {
      success: "https://pertlatcg.netlify.app/?pago=ok",
      failure: "https://pertlatcg.netlify.app/?pago=error",
      pending: "https://pertlatcg.netlify.app/?pago=pendiente",
    },
    auto_return: "approved",
  };

  const data = JSON.stringify(preference);

  return new Promise((resolve) => {
    const options = {
      hostname: "api.mercadopago.com",
      path: "/checkout/preferences",
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${ACCESS_TOKEN}`,
        "Content-Length": Buffer.byteLength(data),
      },
    };

    const req = https.request(options, (res) => {
      let responseData = "";
      res.on("data", (chunk) => (responseData += chunk));
      res.on("end", () => {
        try {
          const parsed = JSON.parse(responseData);
          if (res.statusCode === 201) {
            resolve({
              statusCode: 200,
              headers: { "Access-Control-Allow-Origin": "*" },
              body: JSON.stringify({ init_point: parsed.init_point }),
            });
          } else {
            resolve({
              statusCode: res.statusCode,
              body: JSON.stringify({ error: parsed.message || "Error MP" }),
            });
          }
        } catch {
          resolve({ statusCode: 500, body: JSON.stringify({ error: "Error parseando respuesta MP" }) });
        }
      });
    });

    req.on("error", (e) => {
      resolve({ statusCode: 500, body: JSON.stringify({ error: e.message }) });
    });

    req.write(data);
    req.end();
  });
};
