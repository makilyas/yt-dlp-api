const express = require("express");
const cors = require("cors");
const { execFile } = require("child_process");
const path = require("path");

const app = express();
app.use(cors());
app.use(express.json());

const PORT = process.env.PORT || 3001;

// Health check
app.get("/", (req, res) => {
  res.json({ status: "ok", service: "yt-dlp-api" });
});

// ── Extract direct video URL from YouTube ──
app.post("/api/extract", async (req, res) => {
  const { url } = req.body;

  if (!url || typeof url !== "string") {
    return res.status(400).json({ error: "Missing 'url' parameter." });
  }

  // Validate it's a YouTube URL
  try {
    const u = new URL(url);
    const host = u.hostname.toLowerCase();
    if (!host.includes("youtube.com") && !host.includes("youtu.be")) {
      return res.status(400).json({ error: "Only YouTube URLs are supported." });
    }
  } catch {
    return res.status(400).json({ error: "Invalid URL." });
  }

  console.log("[yt-dlp-api] Extracting URL for:", url);

  try {
    // Use yt-dlp to get the direct video URL (no download)
    const result = await new Promise((resolve, reject) => {
      execFile(
        "yt-dlp",
        [
          "--no-warnings",
          "--no-playlist",
          "-f", "best[height<=720][ext=mp4]/best[ext=mp4]/best",
          "--get-url",
          url,
        ],
        { timeout: 30000 },
        (error, stdout, stderr) => {
          if (error) {
            console.error("[yt-dlp-api] yt-dlp error:", stderr || error.message);
            reject(new Error(stderr || error.message));
            return;
          }
          resolve(stdout.trim());
        }
      );
    });

    // yt-dlp returns the direct URL
    const videoUrl = result;
    if (!videoUrl) {
      throw new Error("yt-dlp returned empty URL");
    }

    console.log("[yt-dlp-api] Success! URL length:", videoUrl.length);
    res.json({ videoUrl, format: "mp4" });

  } catch (err) {
    console.error("[yt-dlp-api] Error:", err.message);
    res.status(500).json({
      error: "Failed to extract video URL: " + err.message,
    });
  }
});

app.listen(PORT, () => {
  console.log(`[yt-dlp-api] Running on port ${PORT}`);
});
