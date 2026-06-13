import express from "express";
import cors from "cors";
import Groq from "groq-sdk";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";
import multer from "multer";
import fs from "fs";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
app.use(cors());
app.use(express.json());

const groq = new Groq({ apiKey: process.env.GROQ_API_KEY });
const upload = multer({ dest: "uploads/", limits: { fileSize: 10 * 1024 * 1024 } });

app.get("/", (req, res) => {
  res.sendFile(path.join(__dirname, "index.html"));
});

app.post("/caption", upload.single("image"), async (req, res) => {
  try {
    if (!req.file) return res.status(400).json({ error: "No image uploaded" });

    const imageBuffer = fs.readFileSync(req.file.path);
    const base64Image = imageBuffer.toString("base64");
    const mimeType = req.file.mimetype;

    const style = req.body.style || "descriptive";

    const stylePrompts = {
      descriptive: "Describe this image in vivid detail. Be accurate and thorough.",
      social: "Write a catchy social media caption for this image. Keep it engaging, under 150 characters, with relevant hashtags.",
      professional: "Write a professional alt-text description for this image suitable for business or accessibility use.",
      creative: "Write a creative, poetic caption for this image. Be imaginative and evocative.",
    };

    const response = await groq.chat.completions.create({
      messages: [
        {
          role: "user",
          content: [
            {
              type: "image_url",
              image_url: { url: `data:${mimeType};base64,${base64Image}` },
            },
            { type: "text", text: stylePrompts[style] },
          ],
        },
      ],
      model: "meta-llama/llama-4-scout-17b-16e-instruct",
      max_tokens: 300,
    });

    fs.unlinkSync(req.file.path);

    const caption = response.choices[0]?.message?.content || "Could not generate caption.";
    res.json({ caption });
  } catch (err) {
    if (req.file?.path && fs.existsSync(req.file.path)) fs.unlinkSync(req.file.path);
    console.error(err);
    res.status(500).json({ error: err.message || "Something went wrong" });
  }
});

app.listen(process.env.PORT || 3000, () => {
  console.log("Server running on port", process.env.PORT || 3000);
});
