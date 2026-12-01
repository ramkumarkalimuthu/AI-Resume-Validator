import "dotenv/config";
import { createRequire } from "node:module";
import express from "express";
import cors from "cors";
import cookieParser from "cookie-parser";
import helmet from "helmet";
import multer from "multer";
import rateLimit from "express-rate-limit";
import mongoose from "mongoose";
import mammoth from "mammoth";
import { validateResumeWithGemini } from "./services/ai.js";
import authRoutes from "./routes/auth.js";
import { requireAuth, requireCsrf } from "./middleware/session.js";
import User from "./models/User.js";

const require = createRequire(import.meta.url);
const pdfParse = require("pdf-parse");

const app = express();
const PORT = Number(process.env.PORT || 5000);
const allowedOrigins = [...new Set(
  (process.env.CLIENT_ORIGIN || "http://localhost:5173")
    .split(",")
    .map(value => value.trim())
    .filter(Boolean)
    .map(value => {
      let url;
      try {
        url = new URL(value);
      } catch {
        throw new Error("CLIENT_ORIGIN must contain valid frontend origins.");
      }
      if (!["http:", "https:"].includes(url.protocol)) {
        throw new Error("CLIENT_ORIGIN must use HTTP or HTTPS.");
      }
      return url.origin;
    })
)];

/*const allowedOrigins = [
  "https://ai-resume-validator-1.onrender.com",
  "http://localhost:5173"
];*/



if (!process.env.JWT_SECRET || process.env.JWT_SECRET.length < 32) {
  throw new Error("JWT_SECRET must be configured with at least 32 characters.");
}
if (!process.env.MONGO_URI) {
  throw new Error("MONGO_URI is missing. Configure MongoDB in backend/.env.");
}
if (process.env.NODE_ENV === "production" && allowedOrigins.some(origin => origin.includes("localhost"))) {
  throw new Error("Set CLIENT_ORIGIN to your production frontend URL before deploying.");
}

app.disable("x-powered-by");
app.set("trust proxy", process.env.TRUST_PROXY === "1" ? 1 : false);
app.use(cookieParser());
app.use(helmet({
  crossOriginResourcePolicy: { policy: "same-site" },
  referrerPolicy: { policy: "no-referrer" }
}));
const corsOptions = app.use(cors({
  origin(origin, callback) {
    // Allow server-to-server/CLI requests without an Origin header.
    if (!origin || allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Origin not allowed by CORS."));
  },
  methods: ["GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"],
  allowedHeaders: [
    "Content-Type",
    "Authorization",
    "X-CSRF-Token"
  ],
  credentials: true,
  maxAge: 600
}));
app.use(cors(corsOptions));
app.use(helmet());
app.use(express.json({ limit: "32kb", strict: true }));
app.use(express.urlencoded({ extended: true }));

// Remove MongoDB operator keys from request objects to reduce NoSQL injection risk.
function sanitize(value) {
  if (Array.isArray(value)) return value.map(sanitize);
  if (value && typeof value === "object") {
    const clean = {};
    for (const [key, item] of Object.entries(value)) {
      if (key.startsWith("$") || key.includes(".")) continue;
      clean[key] = sanitize(item);
    }
    return clean;
  }
  return value;
}
app.use((req, _res, next) => {
  if (req.body && typeof req.body === "object") req.body = sanitize(req.body);
  next();
});

const generalLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 120,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many requests. Please try again later." }
});
const analyzeLimiter = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Analysis limit reached. Please try again later." }
});
app.use("/api", generalLimiter, (_req, res, next) => { res.set("Cache-Control", "no-store"); next(); });

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 1, fields: 1, parts: 2 },
  fileFilter: (_req, file, cb) => {
    const name = file.originalname.toLowerCase();
    const isPdf = name.endsWith(".pdf") && file.mimetype === "application/pdf";
    const isDocx = name.endsWith(".docx") &&
      file.mimetype === "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
    if (!isPdf && !isDocx) return cb(new Error("Only PDF or DOCX files are accepted."));
    cb(null, true);
  }
});

async function extractText(file) {
  const name = file.originalname.toLowerCase();
  if (name.endsWith(".pdf")) {
    if (file.buffer.subarray(0, 5).toString() !== "%PDF-") {
      throw new Error("The uploaded file is not a valid PDF.");
    }
    const parsed = await pdfParse(file.buffer);
    return parsed.text || "";
  }
  if (name.endsWith(".docx")) {
    // DOCX is a ZIP container; Mammoth then validates and extracts its document XML.
    if (file.buffer[0] !== 0x50 || file.buffer[1] !== 0x4b) {
      throw new Error("The uploaded file is not a valid DOCX.");
    }
    const parsed = await mammoth.extractRawText({ buffer: file.buffer });
    return parsed.value || "";
  }
  throw new Error("Unsupported file type.");
}

app.get("/api/health", (_req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({
    success: true,
    service: "Gemini AI Resume Validator",
    configured: { gemini: Boolean(process.env.GEMINI_API_KEY), database: mongoose.connection.readyState === 1 }
  });
});

app.use("/api/auth", authRoutes);

app.post(
  "/api/resume/analyze",
  requireCsrf,
  requireAuth,
  analyzeLimiter,
  upload.single("resume"),
  async (req, res, next) => {
    try {
      if (!process.env.GEMINI_API_KEY) {
        return res.status(503).json({ success: false, message: "Resume analysis is temporarily unavailable." });
      }
      if (!req.file) {
        return res.status(400).json({ success: false, message: "Please select a PDF or DOCX resume." });
      }

      const jobDescription = String(req.body.jobDescription || "").trim();
      if (jobDescription.length > 12000) {
        return res.status(400).json({ success: false, message: "Job description must be 12,000 characters or fewer." });
      }

      const resumeText = (await extractText(req.file)).trim();
      if (resumeText.length < 80) {
        return res.status(422).json({
          success: false,
          message: "Not enough text could be extracted. Scanned PDFs need OCR before upload."
        });
      }

      const analysis = await validateResumeWithGemini({
        resumeText: resumeText.slice(0, 30000),
        jobDescription
      });

      const updatedUser = await User.findByIdAndUpdate(
        req.user._id,
        { $inc: { resumeCount: 1 } },
        { new: true, runValidators: true }
      ).select("name email resumeCount");

      res.set("Cache-Control", "no-store");
      return res.json({
        success: true,
        fileName: req.file.originalname.replace(/[\\r\\n]/g, "").slice(0, 150),
        extractedCharacters: resumeText.length,
        resumeCount: updatedUser.resumeCount,
        user: {
          id: updatedUser._id.toString(),
          name: updatedUser.name,
          email: updatedUser.email,
          resumeCount: updatedUser.resumeCount
        },
        data: analysis
      });
    } catch (error) {
      return next(error);
    }
  }
);

app.use((error, _req, res, _next) => {
  // Log details server-side; do not expose stack traces or provider/database internals.
  console.error("Request failed:", error.message);
  if (res.headersSent) return;
  if (error instanceof multer.MulterError) {
    const status = error.code === "LIMIT_FILE_SIZE" ? 413 : 400;
    return res.status(status).json({
      success: false,
      message: error.code === "LIMIT_FILE_SIZE" ? "File is too large. Maximum size is 5 MB." : "Invalid upload request."
    });
  }
  if (error.message === "Origin not allowed by CORS.") {
    return res.status(403).json({ success: false, message: "This origin is not allowed." });
  }
  if (/Only PDF|valid PDF|valid DOCX|Unsupported file/.test(error.message)) {
    return res.status(400).json({ success: false, message: error.message });
  }
  return res.status(500).json({ success: false, message: "Something went wrong. Please try again." });
});

async function start() {
  await mongoose.connect(process.env.MONGO_URI, {
    serverSelectionTimeoutMS: 10000
  });
  console.log("Connected to MongoDB.");
  app.listen(PORT, () => console.log(`API running on port ${PORT}`));
}

start().catch(error => {
  console.error("Startup failed:", error.message);
  process.exit(1);
});
