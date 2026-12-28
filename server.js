import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MercadoPagoConfig, Payment } from "mercadopago";

dotenv.config();
const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static(".")); // Sirve tu index.html en http://localhost:3000

// Precios en el servidor (NUNCA confíes en el precio que envía el frontend)
const PRECIOS_AUTOS = {
  1: { modelo: "Porsche 911 Carrera", precio: 150000 },
  2: { modelo: "Ferrari F8 Tributo", precio: 320000 },
  3: { modelo: "Ford Mustang GT", precio: 85000 },
  4: { modelo: "Mercedes-Benz S-Class", precio: 180000 },
  5: { modelo: "BMW Serie 7", precio: 165000 },
  6: { modelo: "Range Rover Autobiography", precio: 210000 },
  7: { modelo: "Toyota Corolla 2024", precio: 28000 },
  8: { modelo: "Honda Civic", precio: 26000 },
  9: { modelo: "Volkswagen Jetta", precio: 24000 },
  10: { modelo: "Fiat Mobi", precio: 12000 },
  11: { modelo: "Renault Kwid", precio: 11500 },
  12: { modelo: "Chevrolet Onix", precio: 15000 },
};

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN,
});
const payment = new Payment(client);

// 1. Endpoint para crear el cobro Pix
app.post("/api/crear-pix", async (req, res) => {
  try {
    const { autoId, email = "cliente@autolux.com" } = req.body;
    const auto = PRECIOS_AUTOS[autoId];

    if (!auto) {
      return res.status(404).json({ error: "Auto no encontrado" });
    }

    const result = await payment.create({
      body: {
        transaction_amount: auto.precio,
        description: `Compra: ${auto.modelo}`,
        payment_method_id: "pix",
        payer: { email },
        // Opcional: expira en 30 minutos
        date_of_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
      },
    });

    const txData = result.point_of_interaction.transaction_data;

    res.json({
      paymentId: result.id,
      qrCode: `data:image/png;base64,${txData.qr_code_base64}`,
      payload: txData.qr_code,
      expiracion: result.date_of_expiration,
    });
  } catch (error) {
    console.error("Error creando Pix:", error);
    res.status(500).json({ error: "No se pudo generar el pago Pix" });
  }
});

// 2. Endpoint para consultar si el cliente ya pagó (Polling)
app.get("/api/estado-pix/:id", async (req, res) => {
  try {
    const result = await payment.get({ id: req.params.id });
    res.json({ status: result.status }); // "pending", "approved", "cancelled"
  } catch (error) {
    res.status(500).json({ error: "Error consultando estado" });
  }
});

// 3. Webhook (Para cuando subas la web a un servidor público con HTTPS)
app.post("/api/webhook-pix", async (req, res) => {
  const { type, data } = req.body;
  if (type === "payment" && data?.id) {
    const result = await payment.get({ id: data.id });
    if (result.status === "approved") {
      console.log(`✅ Pago aprobado para ID ${data.id}`);
      // Aquí actualizas tu base de datos MySQL y marcas el auto como vendido
    }
  }
  res.sendStatus(200);
});

app.listen(process.env.PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${process.env.PORT}`);
}); 