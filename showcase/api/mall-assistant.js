// Vercel serverless function. Keep Adaption credentials on the server.
const MALL_DIRECTORY = [
  { name: "Food Court", stores: ["Spice Route", "Green Bowl"], location: "East side of Level 1, opposite Fashion Avenue." },
  { name: "Fashion Avenue", stores: ["Style District", "Urban Threads"], location: "West side of Level 1, across the main corridor from the Food Court." },
  { name: "Tech Hub", stores: ["Tech Point", "Gadget Gallery"], location: "South-west side of Level 1, below Fashion Avenue on the sample map." },
  { name: "Central Atrium", stores: ["Daily Needs"], location: "Central-eastern part of Level 1, beside the main corridor." },
  { name: "Main Entrance", stores: ["Customer Desk"], location: "Centre of the south entrance side of Level 1." }
];

module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed." });
  }

  const apiKey = process.env.ADAPTION_API_KEY;
  if (!apiKey) {
    return res.status(503).json({ error: "Adaption API key is not configured." });
  }

  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (!question || question.length > 240) {
    return res.status(400).json({ error: "Enter a question of up to 240 characters." });
  }

  const model = process.env.ADAPTION_MODEL || "glm-5.2";
  const systemPrompt = [
    "You are SENTRIX, a concise and helpful mall wayfinding assistant.",
    "You are answering questions about a fictional sample mall named Sentrix Central Mall.",
    "Use ONLY the mall directory supplied below. Never invent stores, floors, entrances, routes, facilities, distances, opening hours, or live crowd information.",
    "If the user asks about a store, category, or facility that is not in the directory, say it is not listed in this sample mall and suggest the closest relevant listed option if one exists.",
    "Give the floor, section, nearby landmark, and relevant stores when available. Keep the answer natural and under 90 words.",
    "Clearly say this is a sample map if the user asks whether the location is real.",
    "Sample directory: " + JSON.stringify(MALL_DIRECTORY)
  ].join("\n");

  try {
    const upstream = await fetch("https://api.prod.adaptionlabs.ai/api/v1/chat/completions", {
      method: "POST",
      headers: {
        "Authorization": "Bearer " + apiKey,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: question }
        ],
        max_tokens: 220
      })
    });

    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      console.error("Adaption request failed:", upstream.status, payload?.error?.message || "upstream error");
      return res.status(502).json({ error: "The AI service could not answer right now. Check the Adaption model setting and API key." });
    }

    const answer = payload?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      return res.status(502).json({ error: "The AI service returned an empty answer. Please try again." });
    }

    const normalized = question.toLowerCase();
    const matched = MALL_DIRECTORY.find((entry) =>
      normalized.includes(entry.name.toLowerCase()) ||
      entry.stores.some((store) => normalized.includes(store.toLowerCase())) ||
      (entry.name === "Food Court" && /food|dining|restaurant|eat/.test(normalized)) ||
      (entry.name === "Tech Hub" && /electronic|gadget|phone|laptop/.test(normalized)) ||
      (entry.name === "Fashion Avenue" && /fashion|clothes|clothing|apparel/.test(normalized)) ||
      (entry.name === "Main Entrance" && /entrance|customer desk|help desk|information desk/.test(normalized)) ||
      (entry.name === "Central Atrium" && /atrium|grocery|groceries|daily needs/.test(normalized))
    );

    return res.status(200).json({
      answer: answer.trim(),
      location: matched?.name || null,
      model
    });
  } catch (error) {
    console.error("Mall assistant request failed:", error?.message || "unknown error");
    return res.status(502).json({ error: "Could not reach the AI service. Please try again." });
  }
};
