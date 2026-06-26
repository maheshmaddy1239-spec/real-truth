let recognition;
let isListening = false;
let transcriptLines = 0;
let claimsDetected = 0;
let claimsChecked = 0;
const processedClaims = new Set();

const els = {
  startBtn: document.getElementById("startBtn"),
  stopBtn: document.getElementById("stopBtn"),
  clearBtn: document.getElementById("clearBtn"),
  transcript: document.getElementById("transcript"),
  interim: document.getElementById("interim"),
  claims: document.getElementById("claims"),
  results: document.getElementById("results"),
  supportBadge: document.getElementById("supportBadge"),
  listenState: document.getElementById("listenState"),
  liveDot: document.querySelector(".live-dot"),
  transcriptCount: document.getElementById("transcriptCount"),
  claimCount: document.getElementById("claimCount"),
  checkedCount: document.getElementById("checkedCount"),
  apiStatus: document.getElementById("apiStatus"),
  manualClaim: document.getElementById("manualClaim"),
  manualBtn: document.getElementById("manualBtn")
};

const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;

function nowTime() {
  return new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

function clearEmpty(node) {
  if (node.classList.contains("empty")) {
    node.classList.remove("empty");
    node.innerHTML = "";
  }
}

function addTranscriptLine(text) {
  clearEmpty(els.transcript);
  const div = document.createElement("div");
  div.className = "line-card";
  div.innerHTML = `<span class="time">${nowTime()}</span>${escapeHtml(text)}`;
  els.transcript.prepend(div);
  transcriptLines += 1;
  els.transcriptCount.textContent = transcriptLines;
}

function maybeExtractClaim(text) {
  const sentences = text
    .split(/[.!?]/)
    .map(s => s.trim())
    .filter(Boolean);

  const claimSignals = [
    /\b\d+(\.\d+)?\b/,
    /\bpercent\b|\bpercentage\b|\b₹|\$|\brupees\b|\bdollars\b/i,
    /\bincreased\b|\breduced\b|\bdoubled\b|\bhalved\b|\bhighest\b|\blowest\b|\brecord\b/i,
    /\balways\b|\bnever\b|\bevery\b|\ball\b|\bnone\b/i,
    /\bfirst\b|\blast\b|\bonly\b|\bbest\b|\bworst\b/i,
    /\b20\d{2}\b|\b19\d{2}\b/
  ];

  for (const sentence of sentences) {
    const clean = sentence.replace(/\s+/g, " ").trim();
    if (clean.length < 18) continue;
    if (processedClaims.has(clean.toLowerCase())) continue;
    if (claimSignals.some(rx => rx.test(clean))) {
      processedClaims.add(clean.toLowerCase());
      addClaim(clean);
    }
  }
}

function addClaim(claim) {
  clearEmpty(els.claims);
  claimsDetected += 1;
  els.claimCount.textContent = claimsDetected;

  const card = document.createElement("div");
  card.className = "claim-card";
  card.innerHTML = `
    <strong>${escapeHtml(claim)}</strong>
    <button>Check with AI</button>
  `;
  card.querySelector("button").addEventListener("click", () => checkClaim(claim));
  els.claims.prepend(card);

  // Auto-check the first few claims so the live demo feels active.
  if (claimsDetected <= 5) {
    checkClaim(claim);
  }
}

async function checkClaim(claim) {
  clearEmpty(els.results);

  const loading = document.createElement("div");
  loading.className = "result-card";
  loading.innerHTML = `<strong>Checking:</strong> ${escapeHtml(claim)}<p>Searching evidence and preparing assessment...</p>`;
  els.results.prepend(loading);

  try {
    const res = await fetch("/.netlify/functions/check-claim", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ claim })
    });

    const data = await res.json();
    loading.remove();

    if (!res.ok) {
      renderLocalFallback(claim, data.error || "Backend/API not configured.");
      els.apiStatus.textContent = "Demo fallback mode";
      return;
    }

    renderResult({
      claim,
      verdict: data.verdict || "Unverifiable",
      confidence: data.confidence || "Medium",
      summary: data.summary || "Assessment returned without summary.",
      sources: Array.isArray(data.sources) ? data.sources : [],
      risk: data.risk || "Needs review"
    });

    els.apiStatus.textContent = "AI backend connected";
  } catch (error) {
    loading.remove();
    renderLocalFallback(claim, "Live backend is not available in this environment.");
    els.apiStatus.textContent = "Demo fallback mode";
  }
}

function renderLocalFallback(claim, reason) {
  const heuristics = [
    ["Unverifiable", "The app detected a checkable claim, but real source verification needs the backend API key and trusted source search enabled."],
    ["Partial", "The claim appears factual, but it requires context, date range and source comparison before a reliable verdict can be assigned."],
    ["Misleading", "The claim may be overstated or missing context. Treat this as a review flag, not a final verdict."]
  ];
  const pick = heuristics[Math.floor(Math.random() * heuristics.length)];

  renderResult({
    claim,
    verdict: pick[0],
    confidence: "Low",
    summary: `${pick[1]} Technical note: ${reason}`,
    sources: ["Backend not configured", "Add OPENAI_API_KEY in Netlify", "Use trusted-source whitelist"],
    risk: "Human review required"
  });
}

function renderResult(item) {
  clearEmpty(els.results);
  const verdictClass = String(item.verdict).split(" ")[0].replace(/[^a-zA-Z]/g, "") || "Unverifiable";

  const card = document.createElement("div");
  card.className = "result-card";
  card.innerHTML = `
    <div class="result-top">
      <div>
        <span class="time">${nowTime()}</span>
        <strong>${escapeHtml(item.claim)}</strong>
      </div>
      <span class="verdict ${verdictClass}">${escapeHtml(item.verdict)}</span>
    </div>
    <p>${escapeHtml(item.summary)}</p>
    <p><strong>Confidence:</strong> ${escapeHtml(String(item.confidence))} · <strong>Risk:</strong> ${escapeHtml(String(item.risk))}</p>
    <div class="sources">${(item.sources || []).map(s => `<span>${escapeHtml(String(s))}</span>`).join("")}</div>
  `;
  els.results.prepend(card);

  claimsChecked += 1;
  els.checkedCount.textContent = claimsChecked;
}

function startListening() {
  if (!SpeechRecognition) {
    els.supportBadge.textContent = "Speech recognition not supported";
    alert("Speech recognition is not supported in this browser. Use Chrome desktop.");
    return;
  }

  if (isListening) return;

  recognition = new SpeechRecognition();
  recognition.continuous = true;
  recognition.interimResults = true;
  recognition.lang = "en-IN";

  recognition.onstart = () => {
    isListening = true;
    els.listenState.textContent = "Listening live";
    els.liveDot.classList.add("on");
    els.supportBadge.textContent = "Live speech recognition active";
  };

  recognition.onresult = (event) => {
    let interimText = "";
    for (let i = event.resultIndex; i < event.results.length; i++) {
      const transcript = event.results[i][0].transcript.trim();
      if (event.results[i].isFinal) {
        addTranscriptLine(transcript);
        maybeExtractClaim(transcript);
      } else {
        interimText += transcript + " ";
      }
    }
    els.interim.textContent = interimText.trim() || "Listening...";
  };

  recognition.onerror = (event) => {
    els.supportBadge.textContent = `Speech error: ${event.error}`;
  };

  recognition.onend = () => {
    if (isListening) {
      // Restart for continuous listening. Some browsers stop automatically.
      try { recognition.start(); } catch (e) {}
    } else {
      els.listenState.textContent = "Not listening";
      els.liveDot.classList.remove("on");
    }
  };

  try {
    recognition.start();
  } catch (error) {
    els.supportBadge.textContent = "Could not start recognition";
  }
}

function stopListening() {
  isListening = false;
  if (recognition) recognition.stop();
  els.listenState.textContent = "Not listening";
  els.liveDot.classList.remove("on");
  els.interim.textContent = "Stopped.";
}

function clearAll() {
  transcriptLines = 0;
  claimsDetected = 0;
  claimsChecked = 0;
  processedClaims.clear();

  els.transcriptCount.textContent = "0";
  els.claimCount.textContent = "0";
  els.checkedCount.textContent = "0";

  els.transcript.className = "feed empty";
  els.claims.className = "feed empty";
  els.results.className = "results empty";

  els.transcript.textContent = "Transcript will appear here.";
  els.claims.textContent = "Detected claims will appear here.";
  els.results.textContent = "Verdicts will appear here.";
  els.interim.textContent = "Waiting for speech...";
  els.apiStatus.textContent = "Backend not tested yet";
}

function escapeHtml(str) {
  return String(str).replace(/[&<>"']/g, (m) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#039;"
  }[m]));
}

els.startBtn.addEventListener("click", startListening);
els.stopBtn.addEventListener("click", stopListening);
els.clearBtn.addEventListener("click", clearAll);
els.manualBtn.addEventListener("click", () => {
  const claim = els.manualClaim.value.trim();
  if (!claim) return;
  processedClaims.add(claim.toLowerCase());
  addClaim(claim);
  checkClaim(claim);
  els.manualClaim.value = "";
});

if (SpeechRecognition) {
  els.supportBadge.textContent = "Supported in this browser";
} else {
  els.supportBadge.textContent = "Use Chrome desktop";
}
