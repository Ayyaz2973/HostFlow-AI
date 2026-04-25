import express from "express";
import { createServer as createViteServer } from "vite";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import Stripe from "stripe";
import { GoogleGenAI } from "@google/genai";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Initialize Stripe and Gemini lazily
  let stripe: Stripe | null = null;
  let ai: GoogleGenAI | null = null;

  if (process.env.STRIPE_SECRET_KEY) {
    stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
  }

  if (process.env.GEMINI_API_KEY) {
    ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY });
  }

  app.use(express.json());

  // Gemini Proxy Endpoints
  app.post("/api/gemini/generate", async (req, res) => {
    if (!ai) return res.status(500).json({ error: "Gemini not configured on server" });
    try {
      const { prompt, model, config } = req.body;
      const modelName = model || "gemini-3-flash-preview";
      const result = await ai.models.generateContent({
        model: modelName,
        contents: prompt,
        config
      });
      res.json({ text: result.text });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  app.post("/api/gemini/generate-image", async (req, res) => {
    if (!ai) return res.status(500).json({ error: "Gemini not configured on server" });
    try {
      const { prompt, config } = req.body;
      const modelName = "gemini-2.5-flash-image";
      const result = await ai.models.generateContent({
        model: modelName,
        contents: [{ parts: [{ text: prompt }] }],
        config
      });
      
      let imageData = null;
      for (const part of result.candidates?.[0]?.content?.parts || []) {
        if (part.inlineData) {
          imageData = `data:${part.inlineData.mimeType};base64,${part.inlineData.data}`;
          break;
        }
      }
      res.json({ imageUrl: imageData });
    } catch (error: any) {
      res.status(500).json({ error: error.message });
    }
  });

  // API Route to check key status
  app.get("/api/config-status", (req, res) => {
    res.json({
      geminiConnected: !!process.env.GEMINI_API_KEY,
      stripeSecretConnected: !!process.env.STRIPE_SECRET_KEY,
      stripePublicConnected: !!process.env.VITE_STRIPE_PUBLISHABLE_KEY,
    });
  });

  // Example payment endpoint
  app.post("/api/create-checkout-session", async (req, res) => {
    if (!stripe) {
      return res.status(500).json({ error: "Stripe not configured" });
    }

    try {
      const { planName, price, credits } = req.body;
      
      // In a real app, you'd calculate price on server based on plan ID
      const session = await stripe.checkout.sessions.create({
        payment_method_types: ["card"],
        line_items: [
          {
            price_data: {
              currency: "usd",
              product_data: {
                name: `${planName} - ${credits} Credits`,
              },
              unit_amount: Math.round(parseFloat(price) * 100),
            },
            quantity: 1,
          },
        ],
        mode: "payment",
        success_url: `${req.headers.origin}/?payment=success&credits=${credits}`,
        cancel_url: `${req.headers.origin}/?payment=cancelled`,
      });

      res.json({ id: session.id, url: session.url });
    } catch (error: any) {
      res.status(400).json({ error: error.message });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running on http://localhost:${PORT}`);
  });
}

startServer().catch(console.error);
