import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { MercadoPagoConfig, Payment } from "mercadopago";

dotenv.config();

const app = express();
app.use(cors());
app.use(express.json());
app.use(express.static("."));

const PORT = process.env.PORT || 3000;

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

const mpClient = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN || "",
});
const payment = new Payment(mpClient);

app.post("/api/crear-pago", async (req, res) => {
  try {
    const { autoId, metodo = "pix", email = "cliente@autolux.com" } = req.body;
    const auto = PRECIOS_AUTOS[autoId];
    if (!auto) return res.status(404).json({ error: "Auto no encontrado" });

    if (!process.env.MP_ACCESS_TOKEN) {
      return res.status(503).json({ error: "Falta MP_ACCESS_TOKEN en .env" });
    }

    if (metodo === "pix") {
      const result = await payment.create({
        body: {
          transaction_amount: auto.precio,
          description: `Compra: ${auto.modelo}`,
          payment_method_id: "pix",
          payer: { email },
          date_of_expiration: new Date(Date.now() + 30 * 60 * 1000).toISOString(),
        },
      });
      const tx = result.point_of_interaction?.transaction_data || {};
      return res.json({
        paymentId: result.id,
        status: result.status,
        qrCode: tx.qr_code_base64 ? `data:image/png;base64,${tx.qr_code_base64}` : "",
        payload: tx.qr_code || "",
        expiracion: result.date_of_expiration,
      });
    }

    if (metodo === "boleto") {
      const result = await payment.create({
        body: {
          transaction_amount: auto.precio,
          description: `Compra: ${auto.modelo}`,
          payment_method_id: "bolbradesco",
          payer: { email },
        },
      });
      return res.json({
        paymentId: result.id,
        status: result.status,
        barcode: result.barcode?.content || "",
        ticketUrl: result.transaction_details?.external_resource_url || "",
      });
    }

    return res.status(400).json({
      error: "Para tarjeta usa tokenización de pasarela (no envíes PAN/CVV crudo al servidor).",
    });
  } catch (err) {
    console.error("Error en /api/crear-pago:", err);
    res.status(500).json({ error: "Error procesando el pago" });
  }
});

app.get("/api/estado-pago/:id", async (req, res) => {
  try {
    const result = await payment.get({ id: req.params.id });
    res.json({ status: result.status });
  } catch (err) {
    console.error("Error en /api/estado-pago:", err);
    res.status(500).json({ error: "Error consultando estado" });
  }
});

app.listen(PORT, () => {
  console.log(`Servidor corriendo en http://localhost:${PORT}`);
});