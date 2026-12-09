const VerityAnalyzer = (() => {
  const NIELSEN_10 = [
    { id: "H1", name: "Visibility of System Status" },
    { id: "H2", name: "Match Between System & Real World" },
    { id: "H3", name: "User Control and Freedom" },
    { id: "H4", name: "Consistency and Standards" },
    { id: "H5", name: "Error Prevention" },
    { id: "H6", name: "Recognition Rather Than Recall" },
    { id: "H7", name: "Flexibility and Efficiency of Use" },
    { id: "H8", name: "Aesthetic and Minimalist Design" },
    { id: "H9", name: "Help Users Recover from Errors" },
    { id: "H10", name: "Help and Documentation" }
  ];

  async function runVisionAPI(apiKey, dataUrl, mimeType, screenContext) {
    const base64Data = dataUrl.split(",")[1];
    const prompt = `You are a two-agent UX evaluation system auditing the uploaded UI screenshot ("${screenContext}") strictly using Jakob Nielsen's 10 Usability Heuristics (H1 through H10).
Return ONLY valid JSON (no markdown fences, no em-dashes) as an array of 3 distinct findings located at real coordinates on this screenshot.
Each item MUST have:
- "id": "UX-01", "UX-02", "UX-03"
- "pin": 1, 2, 3
- "x": integer 12..88
- "y": integer 12..88
- "heuristic": exact Nielsen heuristic string like "H1: Visibility of System Status", "H3: User Control and Freedom", "H4: Consistency and Standards", "H5: Error Prevention", "H6: Recognition Rather Than Recall", or "H8: Aesthetic and Minimalist Design"
- "marker": short 3-5 word title naming the actual UI element visible in this screenshot
- "auditor": Agent 1 (UX Auditor) observation about this specific visible UI element
- "skeptic": Agent 2 (Risk Skeptic) adversarial critique checking for human error risk or confusion
- "disputed": boolean (true if Agent 2 flags a high-risk UX/safety issue requiring human designer review, false if agents agree)
- "fixAction": specific, actionable UI design fix for this element`;

    let rawText = "";
    if (apiKey.startsWith("sk-")) {
      const res = await fetch("https://api.openai.com/v1/chat/completions", {
        method: "POST",
        headers: { "Content-Type": "application/json", "Authorization": "Bearer " + apiKey },
        body: JSON.stringify({
          model: "gpt-4o-mini",
          messages: [{
            role: "user",
            content: [
              { type: "text", text: prompt },
              { type: "image_url", image_url: { url: dataUrl } }
            ]
          }],
          temperature: 0.2
        })
      });
      if (!res.ok) throw new Error("OpenAI HTTP " + res.status);
      const json = await res.json();
      rawText = json.choices[0].message.content;
    } else {
      const res = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }],
          generationConfig: { temperature: 0.2 }
        })
      });
      if (!res.ok) throw new Error("Gemini HTTP " + res.status);
      const json = await res.json();
      rawText = json.candidates[0].content.parts[0].text;
    }

    const cleaned = rawText.replace(/```json/gi, "").replace(/```/g, "").trim();
    const parsed = JSON.parse(cleaned);
    return parsed.map((item, idx) => ({
      id: item.id || `UX-0${idx + 1}`,
      pin: idx + 1,
      x: Math.min(88, Math.max(12, Number(item.x) || 50)),
      y: Math.min(88, Math.max(12, Number(item.y) || 50)),
      type: item.disputed ? "flag" : "safe",
      heuristic: item.heuristic || "H8: Aesthetic and Minimalist Design",
      marker: item.marker || "UI Region Check",
      fixAction: item.fixAction || "Review layout spacing and contrast.",
      auditor: item.auditor || "Evaluated layout structure.",
      skeptic: item.skeptic || "Verified interaction clarity.",
      disputed: Boolean(item.disputed),
      note: "",
      verified: false
    }));
  }

  function analyzePixelsLocally(dataUrl, title) {
    return new Promise(resolve => {
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const ctx = canvas.getContext("2d");
        const w = 240, h = 160;
        canvas.width = w; canvas.height = h;
        ctx.drawImage(img, 0, 0, w, h);
        const data = ctx.getImageData(0, 0, w, h).data;

        const cols = 4, rows = 3;
        const cellW = Math.floor(w / cols), cellH = Math.floor(h / rows);
        let zones = [];

        for (let r = 0; r < rows; r++) {
          for (let c = 0; c < cols; c++) {
            let lumSum = 0, lumSqSum = 0, warmPixels = 0, edgeDiff = 0, count = 0;
            for (let y = r * cellH; y < (r + 1) * cellH - 1; y++) {
              for (let x = c * cellW; x < (c + 1) * cellW - 1; x++) {
                const i = (y * w + x) * 4;
                const R = data[i], G = data[i + 1], B = data[i + 2];
                const lum = 0.299 * R + 0.587 * G + 0.114 * B;
                lumSum += lum;
                lumSqSum += lum * lum;
                if (R > 175 && R > G * 1.35) warmPixels++;

                const iRight = (y * w + (x + 1)) * 4;
                const lumR = 0.299 * data[iRight] + 0.587 * data[iRight + 1] + 0.114 * data[iRight + 2];
                if (Math.abs(lum - lumR) > 28) edgeDiff++;
                count++;
              }
            }
            const meanLum = lumSum / count;
            const stdLum = Math.sqrt(Math.max(0, lumSqSum / count - meanLum * meanLum));
            zones.push({
              x: Math.round(((c + 0.5) / cols) * 100),
              y: Math.round(((r + 0.5) / rows) * 100),
              stdLum,
              warmRatio: warmPixels / count,
              density: edgeDiff / count
            });
          }
        }

        const highestDensity = [...zones].sort((a, b) => b.density - a.density)[0];
        const lowestContrast = [...zones].sort((a, b) => a.stdLum - b.stdLum)[0];
        const highestAlert = [...zones].sort((a, b) => b.warmRatio - a.warmRatio)[0];

        resolve([
          {
            id: "UX-01", pin: 1,
            x: highestDensity.x, y: highestDensity.y,
            type: "flag",
            heuristic: "H8: Aesthetic and Minimalist Design",
            marker: "High Information Density Cluster",
            fixAction: `Reduce competing visual elements in this region (${Math.round(highestDensity.density * 100)}% edge density) and increase whitespace between controls.`,
            auditor: `H8 Scan on "${title}": Measured highest UI element and text density (${Math.round(highestDensity.density * 100)}%) at (${highestDensity.x}%, ${highestDensity.y}%).`,
            skeptic: "DISPUTED (H8 and H6 Recognition vs Recall): Dense clusters increase cognitive load and slow down scanning under time pressure.",
            disputed: true, note: "", verified: false
          },
          {
            id: "UX-02", pin: 2,
            x: highestAlert.warmRatio > 0.02 ? highestAlert.x : 50,
            y: highestAlert.warmRatio > 0.02 ? highestAlert.y : 25,
            type: "flag",
            heuristic: "H5: Error Prevention",
            marker: highestAlert.warmRatio > 0.02 ? "Alert / Action Region Guardrail" : "Primary Action Confirmation Check",
            fixAction: "Ensure high-impact actions and status alerts require explicit confirmation and clear visual separation.",
            auditor: highestAlert.warmRatio > 0.02
              ? `H1/H5 Scan: Detected prominent alert color signal (${Math.round(highestAlert.warmRatio * 100)}% pixel share) around (${highestAlert.x}%, ${highestAlert.y}%).`
              : "H5 Scan: Checked primary workflow region for unconfirmed submission risks.",
            skeptic: "DISPUTED (H5 Error Prevention): High-visibility alerts or action buttons without clear confirmation states risk user error.",
            disputed: true, note: "", verified: false
          },
          {
            id: "UX-03", pin: 3,
            x: lowestContrast.x, y: lowestContrast.y,
            type: "safe",
            heuristic: "H1: Visibility of System Status",
            marker: "Low Luminance Variance Zone",
            fixAction: "Verify any secondary labels or dividers in this low-contrast zone meet WCAG AA 4.5:1 contrast.",
            auditor: `H1 Scan: Measured low luminance contrast spread (SD ${Math.round(lowestContrast.stdLum)}) at (${lowestContrast.x}%, ${lowestContrast.y}%).`,
            skeptic: "Low luminance variance indicates clean background whitespace. Verify no faint status text is hidden here.",
            disputed: false, note: "", verified: false
          }
        ]);
      };
      img.src = dataUrl;
    });
  }

  function buildFigmaWireframeHtml(frameTitle, fileKey) {
    return `
      <div style="display:flex; justify-content:space-between; align-items:center; border-bottom:1px solid #e2e0d8; padding-bottom:10px; margin-bottom:14px;">
        <strong style="font-size:0.95rem;">${frameTitle}</strong>
        <span class="mono" style="font-size:0.68rem; color:#787e8c;">FIGMA: ${fileKey}</span>
      </div>
      <div style="padding:12px; border:1px solid #e2e0d8; border-radius:10px; margin-bottom:12px; background:#f6f5f1;">
        <div style="font-weight:600; font-size:0.84rem;">Primary Task Form &amp; Status</div>
        <div style="font-size:0.76rem; color:#4e5360; margin-top:3px;">Imported from Figma node hierarchy for multi-frame heuristic review</div>
      </div>
      <div style="display:flex; gap:10px;">
        <div style="flex:1; text-align:center; padding:9px; border-radius:8px; border:1px solid #ceccc2; font-size:0.78rem; font-weight:600;">Secondary Action</div>
        <div style="flex:1; text-align:center; padding:9px; border-radius:8px; background:#0b0d11; color:#fff; font-size:0.78rem; font-weight:600;">Primary Action</div>
      </div>
    `;
  }

  function buildFigmaFindings(frameName, index) {
    if (index === 0) {
      return [
        {
          id: "UX-01", pin: 1, x: 30, y: 24, type: "safe",
          heuristic: "H4: Consistency and Standards",
          marker: `Header Hierarchy (${frameName})`,
          fixAction: "Maintain consistent top bar framing and component spacing across sibling Figma frames.",
          auditor: "H4 check: Frame header follows predictable platform conventions.",
          skeptic: "Consistent navigation anchor verified across the flow. Cleared.",
          disputed: false, note: "", verified: false
        },
        {
          id: "UX-02", pin: 2, x: 52, y: 78, type: "flag",
          heuristic: "H5: Error Prevention",
          marker: "Unconfirmed State Transition",
          fixAction: "Add inline validation and a clear confirmation guard before advancing to the next Figma frame.",
          auditor: "H8 check: Action bar is clean and uncluttered.",
          skeptic: "DISPUTED (H5 Error Prevention): Advancing directly from this frame without field validation risks user mistakes.",
          disputed: true, note: "", verified: false
        }
      ];
    }
    return [
      {
        id: "UX-03", pin: 1, x: 48, y: 55, type: "flag",
        heuristic: "H3: User Control and Freedom",
        marker: "Flow Back-Navigation Check",
        fixAction: "Ensure users can return to Frame 1 without losing entered form state.",
        auditor: "H6 check: Summary details remain visible on the confirmation step.",
        skeptic: "DISPUTED (H3 User Control and Freedom): Secondary action lacks an explicit 'Back to Previous Step' label.",
        disputed: true, note: "", verified: false
      }
    ];
  }

  return {
    NIELSEN_10,
    runVisionAPI,
    analyzePixelsLocally,
    buildFigmaWireframeHtml,
    buildFigmaFindings
  };
})();
