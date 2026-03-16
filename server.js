const express = require("express");
const cors = require("cors");
require("dotenv").config();

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors({ origin: "*" }));
app.use(express.json());

// Test route
app.get("/", (req, res) => {
  res.json({ message: "DressRight server is running! 🎉" });
});

// Outfit recommendations route
app.post("/api/outfits", async (req, res) => {
  const { bodyShape, gender, workplace, season } = req.body;

  if (!bodyShape || !gender || !workplace || !season) {
    return res.status(400).json({ error: "Missing required fields" });
  }

  try {
    const genderContext = gender === "masculine" ? "a man who prefers masculine clothing" : gender === "androgynous" ? "a person who prefers gender-neutral/androgynous clothing" : "a woman who prefers feminine clothing";
    const prompt = `You are a professional personal stylist. Give outfit advice for ${genderContext} going to work.
Profile: body shape: ${bodyShape}, workplace: ${workplace}, season: ${season}.
Make sure all outfit suggestions are appropriate for ${gender === "masculine" ? "men" : gender === "androgynous" ? "all genders" : "women"}.
Respond ONLY with valid JSON, no markdown, no backticks:
{"outfits":[{"title":"","top":"","bottom":"","shoes":"","accessory":"","colors":""},{"title":"","top":"","bottom":"","shoes":"","accessory":"","colors":""},{"title":"","top":"","bottom":"","shoes":"","accessory":"","colors":""}],"tips":"2-3 styling tips.","avoid":"One thing to avoid and why."}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${process.env.GEMINI_KEY}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ contents: [{ parts: [{ text: prompt }] }] }),
      }
    );

    const data = await response.json();
    const text = data.candidates?.[0]?.content?.parts?.[0]?.text || "";
    const clean = text.replace(/```json|```/g, "").trim();

    const jsonMatch = clean.match(/\{[\s\S]*\}/);
    if (!jsonMatch) throw new Error("No JSON found in response");
    const parsed = JSON.parse(jsonMatch[0]);

    res.json(parsed);
  } catch (error) {
    console.error("Error:", error);
    res.status(500).json({ error: "Something went wrong. Please try again." });
  }
});

// Image generation route using Pollinations
app.post("/api/image", async (req, res) => {
  const { prompt, seed } = req.body;

  try {
    const encodedPrompt = encodeURIComponent(prompt);
    const imageUrl = `https://gen.pollinations.ai/image/${encodedPrompt}?width=400&height=520&nologo=true&seed=${seed || 42}&model=flux&key=${process.env.POLLINATIONS_KEY}`;

    const imageResponse = await fetch(imageUrl);

    if (!imageResponse.ok) {
      const errorText = await imageResponse.text();
      console.error("Pollinations error:", errorText);
      throw new Error("Image generation failed");
    }

    const imageBuffer = await imageResponse.arrayBuffer();
    const base64 = Buffer.from(imageBuffer).toString("base64");
    const dataUrl = `data:image/jpeg;base64,${base64}`;
    res.json({ imageUrl: dataUrl });
  } catch (error) {
    console.error("Image error:", error);
    res.status(500).json({ error: "Image generation failed" });
  }
});

app.listen(PORT, () => {
  console.log(`✦ DressRight server running on http://localhost:${PORT}`);
});
