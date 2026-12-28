app.post("/api/crear-pago", async (req, res) => {
  try {
    const { autoId, metodo = "pix", email = "cliente@autolux.com", cuotas = 1 } = req.body;
    const auto = PRECIOS_AUTOS[autoId];
    if (!auto) return res.status(404).json({ error: "Auto no encontrado" });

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
      const tx = result.point_of_interaction.transaction_data;
      return res.json({
        paymentId: result.id,
        status: result.status,
        qrCode: `data:image/png;base64,${tx.qr_code_base64}`,
        payload: tx.qr_code,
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

    // Para tarjeta en producción conviene usar Mercado Pago Card Form / Brick (tokenización segura)
    return res.status(400).json({
      error: "Para tarjeta usa tokenización de pasarela (no envíes PAN/CVV crudo al servidor).",
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error procesando el pago" });
  }
});

app.get("/api/estado-pago/:id", async (req, res) => {
  try {
    const result = await payment.get({ id: req.params.id });
    res.json({ status: result.status });
  } catch {
    res.status(500).json({ error: "Error consultando estado" });
  }
});