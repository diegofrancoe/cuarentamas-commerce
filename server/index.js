// server/index.js
import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import axios from "axios";
import crypto from "node:crypto";
import { verifyTurnstile } from "./turnstile.js";
import { buildSafeOutputFields, cleanString } from "./experience-security.js";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 4000;

const EXPERIENCE_WEBHOOK_URL = process.env.EXPERIENCE_WEBHOOK_URL;
const EXPERIENCE_WEBHOOK_TOKEN = process.env.EXPERIENCE_WEBHOOK_TOKEN;
const PUBLIC_SITE_URL = (process.env.PUBLIC_SITE_URL || "https://cuarentamas.com").replace(/\/+$/, "");
const ALLOWED_ORIGINS = (
  process.env.ALLOWED_ORIGINS ||
  "http://localhost:5173,http://127.0.0.1:5173,http://localhost:4177,http://127.0.0.1:4177"
).split(",").map((origin) => origin.trim()).filter(Boolean);
const experienceRequestBuckets = new Map();
const RATE_LIMIT_WINDOW_MS = 60 * 60 * 1000;
const RATE_LIMIT_MAX_REQUESTS = 5;

const getClientIp = (req) =>
  cleanString(req.headers["x-forwarded-for"]).split(",")[0] ||
  cleanString(req.socket?.remoteAddress) ||
  "unknown";
const isExperienceRateLimited = (key) => {
  const now = Date.now();

  if (experienceRequestBuckets.size > 1000) {
    for (const [bucketKey, bucketValue] of experienceRequestBuckets) {
      if (bucketValue.resetAt <= now) experienceRequestBuckets.delete(bucketKey);
    }
  }

  const bucket = experienceRequestBuckets.get(key);

  if (!bucket || bucket.resetAt <= now) {
    experienceRequestBuckets.set(key, {
      count: 1,
      resetAt: now + RATE_LIMIT_WINDOW_MS,
    });
    return false;
  }

  bucket.count += 1;
  return bucket.count > RATE_LIMIT_MAX_REQUESTS;
};

// ----------------- Middlewares -----------------
app.use(
  cors({
    origin(origin, callback) {
      if (!origin || ALLOWED_ORIGINS.includes(origin)) return callback(null, true);
      return callback(new Error("Origen no permitido por CORS."));
    },
  })
);
app.use((req, res, next) => {
  res.setHeader("X-Content-Type-Options", "nosniff");
  res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
  res.setHeader("X-Frame-Options", "SAMEORIGIN");
  res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.setHeader("X-Permitted-Cross-Domain-Policies", "none");
  if (req.path.startsWith("/api/")) {
    res.setHeader("Cache-Control", "no-store");
    res.setHeader("X-Robots-Tag", "noindex, nofollow");
  }
  next();
});
app.use(express.json({ limit: "32kb" }));

// --------------------------------------------------------
//  Health check
// --------------------------------------------------------
app.get("/api/health", (req, res) => {
  res.json({
    status: "ok",
    message: "API de Cuarentamas funcionando ✅",
  });
});

// --------------------------------------------------------
//  Experiencia 40+ – contacto y solicitud del e-book Ritual 40+
// --------------------------------------------------------
app.post("/api/experiencia", async (req, res) => {
  if (!req.is("application/json")) {
    return res.status(415).json({ error: "El contenido debe enviarse como JSON." });
  }

  const {
    requestId,
    nombre,
    email,
    celular = "",
    ciudad = "",
    experiencia,
    consentimiento,
    autorizacionTestimonio = false,
    sitioWeb = "",
    iniciadoEn,
    turnstileToken,
  } = req.body || {};
  const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  const cleanName = cleanString(nombre);
  const cleanEmail = cleanString(email).toLowerCase();
  const cleanExperience = cleanString(experiencia);
  const elapsed = Date.now() - Number(iniciadoEn);

  if (cleanString(sitioWeb) || !Number.isFinite(elapsed) || elapsed < 1500) {
    return res.json({ ok: true, message: "Experiencia recibida." });
  }

  const turnstile = await verifyTurnstile({
    token: turnstileToken,
    remoteIp: getClientIp(req),
  });
  if (!turnstile.success) {
    const statusCode = turnstile.code === "not-configured" ? 503 : 403;
    return res.status(statusCode).json({
      error:
        statusCode === 503
          ? "El formulario está temporalmente en configuración. Inténtalo más tarde."
          : "No pudimos validar la verificación de seguridad. Inténtalo de nuevo.",
    });
  }

  if (isExperienceRateLimited(getClientIp(req))) {
    res.setHeader("Retry-After", "3600");
    return res.status(429).json({
      error: "Has realizado varios intentos. Espera un momento antes de volver a enviar.",
    });
  }

  if (!cleanName || !cleanEmail || !cleanExperience || consentimiento !== true) {
    return res.status(400).json({
      error: "Completa los campos obligatorios y autoriza el envío del e-book.",
    });
  }

  if (!emailPattern.test(cleanEmail)) {
    return res.status(400).json({ error: "Ingresa un correo electrónico válido." });
  }

  if (cleanExperience.length < 20) {
    return res.status(400).json({
      error: "Cuéntanos un poco más sobre tu experiencia con 40+.",
    });
  }

  if (
    cleanName.length > 120 ||
    cleanEmail.length > 254 ||
    cleanString(celular).length > 30 ||
    cleanString(ciudad).length > 100 ||
    cleanExperience.length > 2000
  ) {
    return res.status(400).json({ error: "Uno de los campos supera la longitud permitida." });
  }

  if (!EXPERIENCE_WEBHOOK_URL || !EXPERIENCE_WEBHOOK_TOKEN) {
    console.error("❌ Falta configurar de forma completa el webhook de experiencias.");
    return res.status(500).json({
      error: "El formulario no está disponible en este momento. Inténtalo más tarde.",
    });
  }

  try {
    const ebookPath = "/downloads/ebook-ritual-40.pdf";
    const payload = {
      submissionId: /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(cleanString(requestId))
        ? cleanString(requestId)
        : crypto.randomUUID(),
      source: "web-experiencia-ritual-40",
      formVersion: "2026-08-31",
      nombre: cleanName,
      email: cleanEmail,
      celular: cleanString(celular),
      ciudad: cleanString(ciudad),
      direccion: "",
      mensaje: cleanExperience,
      experiencia: cleanExperience,
      consentimiento: true,
      autorizacionTestimonio: autorizacionTestimonio === true,
      politicaDatosVersion: "2026-08-31",
      ebook: "Ritual 40+",
      ebookRequested: true,
      ebookPath,
      ebookUrl: `${PUBLIC_SITE_URL}${ebookPath}`,
      contactEmail: "contacto@cuarentamas.com",
      submittedAt: new Date().toISOString(),
      pageUrl: req.headers.referer || "",
      safe: buildSafeOutputFields({
        nombre: cleanName,
        email: cleanEmail,
        celular,
        ciudad,
        experiencia: cleanExperience,
        pageUrl: req.headers.referer || "",
      }),
    };

    const headers = {
      "Content-Type": "application/json",
      "x-make-apikey": EXPERIENCE_WEBHOOK_TOKEN,
    };

    await axios.post(EXPERIENCE_WEBHOOK_URL, payload, {
      headers,
      timeout: 15000,
    });

    console.log("📩 Experiencia 40+ enviada al servicio configurado.");
    return res.json({ ok: true, message: "Experiencia enviada correctamente." });
  } catch (error) {
    console.error(
      "❌ Error al enviar la experiencia al servicio configurado:",
      error.message,
    );
    return res.status(500).json({
      error: "No pudimos enviar tu experiencia en este momento. Inténtalo de nuevo.",
    });
  }
});

// --------------------------------------------------------
//  Arranque del servidor
// --------------------------------------------------------
app.listen(PORT, () => {
  console.log(`🚀 API de Cuarentamas escuchando en http://localhost:${PORT}`);
});
