exports.handler = async function(event) {
  if (event.httpMethod !== "POST") {
    return json(405, { error: "Method not allowed" });
  }

  let body;
  try {
    body = JSON.parse(event.body || "{}");
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  const claim = String(body.claim || "").trim();
  if (!claim) {
    return json(400, { error: "Missing claim" });
  }

  const apiKey = process.env.OPENAI_API_KEY;
  if (!apiKey) {
    return json(500, { error: "OPENAI_API_KEY is not configured in Netlify environment variables." });
  }

  const model = process.env.OPENAI_MODEL || "gpt-4.1-mini";

  const prompt = `
You are a cautious fact-checking assistant.

Task:
Assess the claim below using current web evidence where available.

Claim:
"${claim}"

Return ONLY valid JSON with:
{
  "verdict": "True | False | Misleading | Partial | Unverifiable",
  "confidence": "Low | Medium | High",
  "summary": "brief evidence-based explanation",
  "sources": ["source name or domain 1", "source name or domain 2"],
  "risk": "Low | Medium | High"
}

Rules:
- Do not overstate certainty.
- If the claim is missing date, location, entity, or source context, mark Unverifiable or Partial.
- If evidence is not strong enough, say so.
- Do not defame any person or entity.
- Keep output concise.
`;

  try {
    const response = await fetch("https://api.openai.com/v1/responses", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${apiKey}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model,
        input: prompt,
        tools: [{ type: "web_search_preview" }],
        temperature: 0.2
      })
    });

    const data = await response.json();

    if (!response.ok) {
      return json(response.status, {
        error: data.error?.message || "OpenAI API request failed"
      });
    }

    const outputText =
      data.output_text ||
      extractOutputText(data) ||
      "";

    let parsed;
    try {
      parsed = JSON.parse(outputText);
    } catch {
      parsed = {
        verdict: "Unverifiable",
        confidence: "Low",
        summary: outputText.slice(0, 700) || "AI returned an unreadable response.",
        sources: [],
        risk: "Medium"
      };
    }

    return json(200, parsed);
  } catch (error) {
    return json(500, { error: error.message || "Unknown server error" });
  }
};

function extractOutputText(data) {
  try {
    return data.output
      .flatMap(item => item.content || [])
      .map(content => content.text || "")
      .join("\n")
      .trim();
  } catch {
    return "";
  }
}

function json(statusCode, payload) {
  return {
    statusCode,
    headers: {
      "Content-Type": "application/json",
      "Access-Control-Allow-Origin": "*"
    },
    body: JSON.stringify(payload)
  };
}
