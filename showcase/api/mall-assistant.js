// Vercel serverless function. Adaption credentials stay on the server.
const MALL_DIRECTORY = [
  { name:"Lifestyle Store", category:"department store, fashion and home lifestyle", location:"Far left end of the third-floor map." },
  { name:"Looks Saloon", category:"salon and beauty", location:"Upper-left end, above OnePlus." },
  { name:"OnePlus", category:"phones and electronics", location:"Upper-left shop row, below Looks Saloon." },
  { name:"Samsung", category:"electronics and mobile phones", location:"Upper shop row, left of the optical stores." },
  { name:"GKB Opticals", category:"eyewear and opticals", location:"Upper shop row, just right of Samsung." },
  { name:"Himalaya Opticals", category:"eyewear and opticals", location:"Upper shop row, immediately right of GKB Opticals." },
  { name:"Hamleys", category:"toys and kids", location:"Far right end of the map." },
  { name:"Address Home", category:"home and lifestyle", location:"Right side, just left of Hamleys." },
  { name:"Little Shop", category:"kids and fashion", location:"Lower middle shop row." },
  { name:"Little Tags Luxury", category:"kids and fashion", location:"Lower middle shop row, right of Little Shop." },
  { name:"Bose", category:"audio and electronics", location:"Lower-right side of the map." },
  { name:"Pure Home", category:"home and lifestyle", location:"Lower-right shop row, beside Bose." },
  { name:"UCB Kids", category:"kids wear", location:"Lower-right shop row, right of Pure Home." },
  { name:"Mothercare", category:"baby and kids", location:"Lower-right end, beside UCB Kids." },
  { name:"Mango Kids", category:"kids wear", location:"Lower shop row, near the right-side lift." },
  { name:"Restrooms", category:"facilities", location:"Restroom symbols on the upper shop row, left of the centre." },
  { name:"Level 3 Car Parking", category:"parking", location:"Across the upper section of the map, above the stores." },
  { name:"Lift and escalator areas", category:"facilities", location:"Circular lift or escalator areas near the left-centre and right-centre." }
];
const KEYWORDS = [
  ["OnePlus", /one\s*plus|phone|mobile|smartphone/],
  ["Samsung", /samsung|electronics|electronic|laptop|gadget/],
  ["GKB Opticals", /gkb|optical|glasses|spectacles|eyewear/],
  ["Hamleys", /hamleys|toy|toys/],
  ["Looks Saloon", /salon|beauty/],
  ["Restrooms", /restroom|toilet|washroom/],
  ["Level 3 Car Parking", /parking|car park/],
  ["Lift and escalator areas", /lift|elevator|escalator/],
  ["Bose", /bose|headphones|speaker|audio/],
  ["Address Home", /address home|home decor|homeware/],
  ["Pure Home", /pure home/],
  ["Mothercare", /mothercare|baby product/],
  ["Mango Kids", /mango kids/],
  ["UCB Kids", /ucb kids/]
];
function findLocation(question) {
  const q = question.toLowerCase();
  const exact = MALL_DIRECTORY.find(item => q.includes(item.name.toLowerCase()));
  if (exact) return exact;
  const keyword = KEYWORDS.find(([, pattern]) => pattern.test(q));
  return keyword ? MALL_DIRECTORY.find(item => item.name === keyword[0]) : null;
}
module.exports = async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  if (req.method !== "POST") {
    res.setHeader("Allow", "POST");
    return res.status(405).json({ error: "Method not allowed. Send a POST request." });
  }
  const apiKey = process.env.ADAPTION_API_KEY;
  if (!apiKey) return res.status(503).json({ error: "ADAPTION_API_KEY is missing from Vercel Environment Variables. Add it as a Secret and redeploy." });
  const question = typeof req.body?.question === "string" ? req.body.question.trim() : "";
  if (!question || question.length > 240) return res.status(400).json({ error: "Enter a question of up to 240 characters." });
  const model = process.env.ADAPTION_MODEL || "glm-5.2";
  const matched = findLocation(question);
  const systemPrompt = [
    "You are SENTRIX, a concise and friendly mall wayfinding assistant.",
    "Answer only about the supplied Quest third-floor map. This is a sample map reference, not a live directory.",
    "Use only the stores and facilities in the directory below. Never invent a store, floor, direction, route, distance, entrance, opening hour or facility.",
    "If the user asks about a place not listed, say it is not identifiable on this map. Do not guess.",
    "When relevant, mention the third floor, the approximate map position and the nearest named landmark. Keep replies under 75 words.",
    "The image legend mentions several retail categories, but only name stores that appear in this directory.",
    "Directory: " + JSON.stringify(MALL_DIRECTORY)
  ].join("\n");
  try {
    const upstream = await fetch("https://api.prod.adaptionlabs.ai/api/v1/chat/completions", {
      method:"POST",
      headers:{ "Authorization":"Bearer "+apiKey, "Content-Type":"application/json" },
      body:JSON.stringify({
        model,
        messages:[{role:"system",content:systemPrompt},{role:"user",content:question}],
        max_tokens:180,
        temperature:0.2
      }),
      signal:AbortSignal.timeout(18000)
    });
    const payload = await upstream.json().catch(() => ({}));
    if (!upstream.ok) {
      const providerMessage = payload?.error?.message || payload?.message || "";
      console.error("Adaption API error", upstream.status, providerMessage);
      if (upstream.status === 401 || upstream.status === 403) return res.status(502).json({error:"Adaption rejected the API key. Check that ADAPTION_API_KEY is current and saved as a Secret."});
      if (upstream.status === 404) return res.status(502).json({error:"The selected Adaption model was not found. Check ADAPTION_MODEL against the models enabled for your account."});
      return res.status(502).json({error:"Adaption returned HTTP "+upstream.status+". Check the Vercel function logs for details."});
    }
    const answer = payload?.choices?.[0]?.message?.content;
    if (typeof answer !== "string" || !answer.trim()) {
      console.error("Adaption response had no choices", JSON.stringify(payload).slice(0,1200));
      return res.status(502).json({error:"Adaption returned an empty answer. Check the selected model and Vercel function logs."});
    }
    return res.status(200).json({answer:answer.trim(),location:matched?.name||null,model});
  } catch (error) {
    console.error("Mall assistant request failed", error?.name, error?.message);
    const timedOut = error?.name === "TimeoutError" || error?.name === "AbortError";
    return res.status(502).json({error:timedOut?"Adaption took too long to respond. Please try again.":"Could not connect to Adaption. Check the Vercel function logs and try again."});
  }
};
