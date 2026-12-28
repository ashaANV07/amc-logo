import express from "express";
import cors from "cors";
import path from "path";
import fs from "fs";
import { fileURLToPath } from "url";

// ES module __dirname
const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const HOST = "0.0.0.0";
const PORT = Number(process.env.PORT) || 5050;

// Image type configuration
const IMAGE_CONFIG = {
  amc: {
    dir: path.join(__dirname, "images"),
    route: "/images",
    extensions: [".png", ".jpg", ".jpeg"],
  },
  bank: {
    dir: path.join(__dirname, "bank-images"),
    route: "/bank-images",
    extensions: [".svg", ".webp", ".jpeg", ".jpg"],
  },
  usLogos: {
    dir: path.join(__dirname, "us-logos"),
    route: "/us-logos",
    extensions: [".svg"],
  },
};

const app = express();

// Middleware
app.use(cors());
app.use(express.json());

// Helper: check if a file has an allowed extension
function isAllowedImage(filename, allowedExtensions) {
  const ext = path.extname(filename).toLowerCase();
  return allowedExtensions.includes(ext);
}

// Helper: safely list image files from a directory
function listImages(dir, allowedExtensions, baseUrl) {
  if (!fs.existsSync(dir)) {
    console.warn(`Directory does not exist: ${dir}`);
    return [];
  }

  try {
    return fs
      .readdirSync(dir)
      .filter((file) => isAllowedImage(file, allowedExtensions))
      .map((file) => ({
        name: file,
        url: `${baseUrl}${encodeURIComponent(file)}`,
      }))
      .sort((a, b) => a.name.localeCompare(b.name));
  } catch (err) {
    console.error(`Failed to read directory ${dir}:`, err.message);
    return [];
  }
}

// Serve static assets with proper caching headers
Object.values(IMAGE_CONFIG).forEach(({ dir, route }) => {
  if (fs.existsSync(dir)) {
    app.use(
      route,
      express.static(dir, {
        maxAge: "7d",
        etag: true,
        lastModified: true,
      })
    );
  } else {
    console.warn(`Static directory missing, skipping route ${route}: ${dir}`);
  }
});

// Root: list available images
app.get("/", (req, res) => {
  const base = `http://localhost:${PORT}`;

  const amcImages = listImages(
    IMAGE_CONFIG.amc.dir,
    IMAGE_CONFIG.amc.extensions,
    `${base}${IMAGE_CONFIG.amc.route}/`
  );

  const bankImages = listImages(
    IMAGE_CONFIG.bank.dir,
    IMAGE_CONFIG.bank.extensions,
    `${base}${IMAGE_CONFIG.bank.route}/`
  );
  const usLogos = listImages(
    IMAGE_CONFIG.usLogos.dir,
    IMAGE_CONFIG.usLogos.extensions,
    `${base}${IMAGE_CONFIG.usLogos.route}/`
  );

  res.json({
    message: "AMC, Bank, and US Logo Static Image Server",
    total: {
      amcImages: amcImages.length,
      bankImages: bankImages.length,
      usLogos: usLogos.length,
    },
    amcBaseUrl: `${base}${IMAGE_CONFIG.amc.route}/`,
    amcImages,
    bankBaseUrl: `${base}${IMAGE_CONFIG.bank.route}/`,
    bankImages,
    usLogosBaseUrl: `${base}${IMAGE_CONFIG.usLogos.route}/`,
    usLogos,
  });
});

// Health check
app.get("/health", (req, res) => {
  const dirs = Object.fromEntries(
    Object.entries(IMAGE_CONFIG).map(([key, cfg]) => [
      key,
      fs.existsSync(cfg.dir),
    ])
  );

  res.json({
    status: "ok",
    port: PORT,
    directories: dirs,
  });
});

// 404 fallback
app.use((req, res) => {
  res.status(404).json({ error: "Not found" });
});

// Start server
app.listen(PORT, HOST, () => {
  console.log("===========================================");
  console.log(`  AMC, Bank, and US Logo Server`);
  console.log(`  Listening on ${HOST}:${PORT}`);
  console.log(`  Base URL : http://localhost:${PORT}`);
  console.log(`  AMC      : http://localhost:${PORT}/images/<file>`);
  console.log(`  Bank     : http://localhost:${PORT}/bank-images/<file>`);
  console.log(`  US Logos : http://localhost:${PORT}/us-logos/<file>`);
  console.log(`  List     : http://localhost:${PORT}/`);
  console.log("===========================================");
});
