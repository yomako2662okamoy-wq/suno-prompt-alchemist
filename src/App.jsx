import { useState, useRef, useEffect } from "react";

const PHASE_LABELS = {
  idle: null,
  analyzing: "核を抽出中...",
  comparing: "対立と共通を探索中...",
  generating: "新プロンプト錬成中...",
  reframing: "別角度から再構成中...",
  done: "完了",
};

function PulseOrb({ phase }) {
  const isActive = phase !== "idle" && phase !== "done";
  return (
    <div style={{
      width: 14, height: 14, borderRadius: "50%",
      background: isActive
        ? "radial-gradient(circle, #f0c040 0%, #e07020 60%, #901010 100%)"
        : phase === "done"
          ? "radial-gradient(circle, #40e080 0%, #109050 100%)"
          : "radial-gradient(circle, #555 0%, #333 100%)",
      boxShadow: isActive ? "0 0 12px #f0a030, 0 0 24px #e0702066" : "none",
      animation: isActive ? "pulse 1.2s ease-in-out infinite" : "none",
      transition: "all 0.4s",
    }} />
  );
}

export default function App() {
  const [prompts, setPrompts] = useState(["", "", "", ""]);
  const [promptCount, setPromptCount] = useState(4);
  const [phase, setPhase] = useState("idle");
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);
  const [direction, setDirection] = useState("");
  const [reframeDirection, setReframeDirection] = useState("");
  const [copyFeedback, setCopyFeedback] = useState(null);
  const resultRef = useRef(null);

  const updatePrompt = (i, val) => {
    const next = [...prompts];
    next[i] = val;
    setPrompts(next);
  };

  const addPrompt = () => {
    if (promptCount < 6) {
      setPromptCount(promptCount + 1);
      setPrompts([...prompts, ""]);
    }
  };

  const removePrompt = () => {
    if (promptCount > 2) {
      setPromptCount(promptCount - 1);
      setPrompts(prompts.slice(0, -1));
    }
  };

  const filledPrompts = prompts.slice(0, promptCount).filter((p) => p.trim());

  const runAlchemy = async () => {
    if (filledPrompts.length < 2) {
      setError("最低2つのプロンプトを入力してください");
      return;
    }
    setError(null);
    setResult(null);

    const promptList = filledPrompts
      .map((p, i) => `【プロンプト${i + 1}】\n${p}`)
      .join("\n\n");

    setPhase("analyzing");
    try {
      // STEP 1: Analyze cores
      const analysisPrompt = `あなたはSuno AI音楽生成のプロンプト分析の専門家です。

以下のSunoプロンプトを分析してください：

${promptList}

【タスク】
それぞれのプロンプトについて「核となるポイント」を1〜2文で抽出してください。
核とは、そのプロンプトが音楽的に最も重視している要素（ジャンル、ムード、楽器編成、テンポ感、歌詞のテーマなど）のことです。

JSONのみで回答してください。マークダウンのバッククォートは不要です。
形式: {"cores": [{"prompt_index": 1, "core": "..."}, ...]}`;

      const r1 = await callClaude(analysisPrompt);
      const cores = parseJSON(r1);

      // STEP 2: Find conflicts & commons
      setPhase("comparing");
      const comparePrompt = `あなたはSuno AI音楽生成のプロンプト分析の専門家です。

以下はSunoプロンプトの核分析です：
${JSON.stringify(cores, null, 2)}

元のプロンプト：
${promptList}

【タスク】
これらのプロンプト間の「対立ポイント」を3つ、「共通ポイント」を3つ見つけてください。
対立とは、方向性やアプローチが異なる部分。共通とは、根底で共有している音楽的志向です。

JSONのみで回答してください。マークダウンのバッククォートは不要です。
形式: {"conflicts": ["...", "...", "..."], "commons": ["...", "...", "..."]}`;

      const r2 = await callClaude(comparePrompt);
      const comparison = parseJSON(r2);

      // STEP 3: Generate new prompt
      setPhase("generating");
      const directionInstruction = direction.trim()
        ? `\n\n【ユーザー指定の方向性】\n${direction.trim()}\nこの方向性を最優先で反映してください。ジャンル、ムード、楽器編成など、ユーザーの指定に沿ったプロンプトを生成してください。`
        : "";
      const genPrompt = `あなたはSuno AI音楽生成のプロンプト職人です。

【分析結果】
核: ${JSON.stringify(cores)}
対立ポイント: ${JSON.stringify(comparison.conflicts)}
共通ポイント: ${JSON.stringify(comparison.commons)}

元のプロンプト：
${promptList}${directionInstruction}

【タスク】
上記の分析（共通点を活かしつつ、対立点を創造的に融合する）をもとに、新しいSunoプロンプトを1つ生成してください。
既存のどのプロンプトとも違うが、すべてのエッセンスが感じられるものにしてください。${direction.trim() ? "ただし、ユーザー指定の方向性を最優先で反映すること。" : ""}

JSONのみで回答してください。マークダウンのバッククォートは不要です。
形式: {"new_prompt": "...", "concept": "このプロンプトのコンセプト説明"}`;

      const r3 = await callClaude(genPrompt);
      const generated = parseJSON(r3);

      // STEP 4: Reframe from another angle
      setPhase("reframing");
      const reframeDirectionInstruction = reframeDirection.trim()
        ? `\n\n【ユーザー指定の別角度方向性】\n${reframeDirection.trim()}\nこの方向性に沿って再構成してください。`
        : "";
      const reframePrompt = `あなたはSuno AI音楽生成の実験的プロンプトクリエイターです。

先ほど以下のプロンプトが生成されました：
${generated.new_prompt}

コンセプト: ${generated.concept}

元の分析：
核: ${JSON.stringify(cores)}
対立: ${JSON.stringify(comparison.conflicts)}
共通: ${JSON.stringify(comparison.commons)}${reframeDirectionInstruction}

【タスク】
「さらに別の角度からプロンプトを構成するなら？」という問いに答えてください。
先ほどのプロンプトとは全く異なるアプローチで、同じ素材から別の音楽的可能性を引き出す新しいプロンプトを1つ作ってください。
${reframeDirection.trim() ? "ユーザーの指定する方向性を最優先で反映しつつ、" : ""}予想外の組み合わせや、逆転の発想を歓迎します。

JSONのみで回答してください。マークダウンのバッククォートは不要です。
形式: {"alt_prompt": "...", "alt_concept": "このプロンプトのコンセプト説明", "twist": "どんな別角度を取ったか"}`;

      const r4 = await callClaude(reframePrompt);
      const reframed = parseJSON(r4);

      setResult({ cores, comparison, generated, reframed });
      setPhase("done");

      setTimeout(() => {
        resultRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
      }, 200);
    } catch (e) {
      setError("エラーが発生しました: " + e.message);
      setPhase("idle");
    }
  };

  const callClaude = async (prompt) => {
    const res = await fetch("/api/claude", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        model: "claude-sonnet-4-20250514",
        max_tokens: 1000,
        messages: [{ role: "user", content: prompt }],
      }),
    });
    if (!res.ok) {
      const errData = await res.json().catch(() => ({}));
      throw new Error(errData.error?.message || `API error: ${res.status}`);
    }
    const data = await res.json();
    return data.content.map((c) => c.text || "").join("");
  };

  const parseJSON = (text) => {
    const cleaned = text.replace(/```json|```/g, "").trim();
    return JSON.parse(cleaned);
  };

  const copyToClipboard = (text, id) => {
    navigator.clipboard.writeText(text);
    setCopyFeedback(id);
    setTimeout(() => setCopyFeedback(null), 1500);
  };

  const isRunning = phase !== "idle" && phase !== "done";

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=IBM+Plex+Mono:wght@300;400;500;600&family=Noto+Sans+JP:wght@300;400;500;700&family=Space+Mono:wght@400;700&display=swap');
        *, *::before, *::after { margin: 0; padding: 0; box-sizing: border-box; }
        html, body { background: #0a0a0a; }
        @keyframes pulse {
          0%, 100% { transform: scale(1); opacity: 1; }
          50% { transform: scale(1.3); opacity: 0.7; }
        }
        @keyframes slideUp {
          from { opacity: 0; transform: translateY(20px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes shimmer {
          0% { background-position: -200% center; }
          100% { background-position: 200% center; }
        }
        textarea:focus, input:focus {
          outline: none;
          border-color: #f0a030 !important;
          box-shadow: 0 0 0 1px #f0a03044, 0 0 20px #f0a03011;
        }
        .result-card { animation: slideUp 0.5s ease-out both; }
        .copy-btn { opacity: 0; transition: all 0.2s; }
        .prompt-output:hover .copy-btn { opacity: 1; }
        .phase-step { transition: all 0.4s ease; }

        @media (max-width: 600px) {
          .conflicts-commons-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div style={{
        minHeight: "100vh",
        background: "linear-gradient(160deg, #0a0a0a 0%, #111 40%, #0d0d0d 100%)",
        color: "#e8e0d4",
        fontFamily: "'IBM Plex Mono', 'Courier New', monospace",
        position: "relative",
        overflow: "hidden",
      }}>
        {/* Grain */}
        <div style={{
          position: "fixed", inset: 0, pointerEvents: "none", zIndex: 0,
          background: "url(\"data:image/svg+xml,%3Csvg viewBox='0 0 256 256' xmlns='http://www.w3.org/2000/svg'%3E%3Cfilter id='n'%3E%3CfeTurbulence type='fractalNoise' baseFrequency='0.9' numOctaves='4' stitchTiles='stitch'/%3E%3C/filter%3E%3Crect width='100%25' height='100%25' filter='url(%23n)' opacity='0.04'/%3E%3C/svg%3E\")",
          opacity: 0.6,
        }} />

        <div style={{
          maxWidth: 800, margin: "0 auto", padding: "40px 20px 80px",
          position: "relative", zIndex: 1,
        }}>
          {/* Header */}
          <header style={{ marginBottom: 48, textAlign: "center" }}>
            <div style={{
              fontSize: 11, letterSpacing: 6, textTransform: "uppercase",
              color: "#f0a030", marginBottom: 12,
              fontFamily: "'Space Mono', monospace",
            }}>
              SUNO PROMPT
            </div>
            <h1 style={{
              fontSize: "clamp(28px, 6vw, 36px)", fontWeight: 700, margin: 0,
              fontFamily: "'Noto Sans JP', sans-serif",
              background: "linear-gradient(135deg, #f0c040, #e07020, #f0a030)",
              WebkitBackgroundClip: "text",
              WebkitTextFillColor: "transparent",
              letterSpacing: 2,
            }}>
              錬 成 所
            </h1>
            <p style={{
              color: "#777", fontSize: 12, marginTop: 12,
              fontFamily: "'IBM Plex Mono', monospace",
              letterSpacing: 1,
            }}>
              プロンプトを分解し、対立と共通から新しい音を錬り出す
            </p>
          </header>

          {/* Input prompts */}
          <section style={{ marginBottom: 32 }}>
            <div style={{
              display: "flex", alignItems: "center", justifyContent: "space-between",
              marginBottom: 16,
            }}>
              <div style={{
                fontSize: 11, letterSpacing: 3, textTransform: "uppercase",
                color: "#888",
              }}>
                INPUT PROMPTS ({filledPrompts.length}/{promptCount})
              </div>
              <div style={{ display: "flex", gap: 8 }}>
                <button onClick={removePrompt} disabled={promptCount <= 2}
                  style={{
                    background: "none", border: "1px solid #333", color: "#888",
                    width: 28, height: 28, borderRadius: 4, cursor: "pointer",
                    fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center",
                    opacity: promptCount <= 2 ? 0.3 : 1,
                  }}>−</button>
                <button onClick={addPrompt} disabled={promptCount >= 6}
                  style={{
                    background: "none", border: "1px solid #333", color: "#888",
                    width: 28, height: 28, borderRadius: 4, cursor: "pointer",
                    fontSize: 16, display: "flex", alignItems: "center", justifyContent: "center",
                    opacity: promptCount >= 6 ? 0.3 : 1,
                  }}>+</button>
              </div>
            </div>

            {prompts.slice(0, promptCount).map((p, i) => (
              <div key={i} style={{ marginBottom: 12, position: "relative" }}>
                <div style={{
                  position: "absolute", left: 12, top: 12,
                  fontSize: 10, color: "#555", fontFamily: "'Space Mono', monospace",
                  letterSpacing: 2,
                }}>
                  {String(i + 1).padStart(2, "0")}
                </div>
                <textarea
                  value={p}
                  onChange={(e) => updatePrompt(i, e.target.value)}
                  placeholder={`Sunoプロンプト ${i + 1} を貼り付け...`}
                  disabled={isRunning}
                  rows={3}
                  style={{
                    width: "100%", boxSizing: "border-box",
                    background: "#141414", border: "1px solid #252525",
                    borderRadius: 8, color: "#e8e0d4",
                    padding: "12px 16px 12px 40px", fontSize: 13,
                    fontFamily: "'IBM Plex Mono', monospace",
                    lineHeight: 1.7, resize: "vertical",
                    transition: "border-color 0.3s",
                  }}
                />
              </div>
            ))}
          </section>

          {/* Direction section */}
          <section style={{
            marginBottom: 32, padding: 20,
            background: "#0e0e0e", border: "1px solid #1a1a1a", borderRadius: 10,
          }}>
            <div style={{
              fontSize: 11, letterSpacing: 3, textTransform: "uppercase",
              color: "#888", marginBottom: 16,
            }}>
              DIRECTION — 錬成の方向性（任意）
            </div>

            <div style={{ marginBottom: 16 }}>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#f0a030" }} />
                <label style={{ fontSize: 11, color: "#aaa", fontFamily: "'Noto Sans JP', sans-serif" }}>
                  錬成プロンプトの方向性
                </label>
                <span style={{ fontSize: 10, color: "#555" }}>— STEP 03 に反映</span>
              </div>
              <input
                type="text"
                value={direction}
                onChange={(e) => setDirection(e.target.value)}
                placeholder="例: エレクトロニカ寄りに / ジャズの要素を入れて / ダークアンビエント風に"
                disabled={isRunning}
                style={{
                  width: "100%", boxSizing: "border-box",
                  background: "#141414", border: "1px solid #252525",
                  borderRadius: 6, color: "#e8e0d4",
                  padding: "10px 14px", fontSize: 13,
                  fontFamily: "'IBM Plex Mono', monospace",
                  transition: "border-color 0.3s",
                }}
              />
            </div>

            <div>
              <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 8 }}>
                <div style={{ width: 6, height: 6, borderRadius: "50%", background: "#6080e0" }} />
                <label style={{ fontSize: 11, color: "#aaa", fontFamily: "'Noto Sans JP', sans-serif" }}>
                  別角度の再構成方向
                </label>
                <span style={{ fontSize: 10, color: "#555" }}>— STEP 04 に反映</span>
              </div>
              <input
                type="text"
                value={reframeDirection}
                onChange={(e) => setReframeDirection(e.target.value)}
                placeholder="例: ボサノバに変換 / 8bitチップチューン風 / オーケストラアレンジ"
                disabled={isRunning}
                style={{
                  width: "100%", boxSizing: "border-box",
                  background: "#141414", border: "1px solid #252525",
                  borderRadius: 6, color: "#e8e0d4",
                  padding: "10px 14px", fontSize: 13,
                  fontFamily: "'IBM Plex Mono', monospace",
                  transition: "border-color 0.3s",
                }}
              />
            </div>

            <div style={{ fontSize: 10, color: "#444", marginTop: 12, fontStyle: "italic" }}>
              空欄の場合はAIが自由に方向性を決めます
            </div>
          </section>

          {/* Process indicator */}
          {isRunning && (
            <div style={{
              display: "flex", gap: 24, justifyContent: "center",
              marginBottom: 32, padding: "20px 0", flexWrap: "wrap",
            }}>
              {["analyzing", "comparing", "generating", "reframing"].map((step) => {
                const stepIdx = ["analyzing", "comparing", "generating", "reframing"].indexOf(step);
                const currentIdx = ["analyzing", "comparing", "generating", "reframing"].indexOf(phase);
                const isActive = step === phase;
                const isDone = stepIdx < currentIdx;
                return (
                  <div key={step} className="phase-step" style={{
                    display: "flex", flexDirection: "column", alignItems: "center", gap: 8,
                    opacity: isDone ? 0.4 : isActive ? 1 : 0.2,
                  }}>
                    <PulseOrb phase={isActive ? phase : isDone ? "done" : "idle"} />
                    <span style={{
                      fontSize: 10, letterSpacing: 1,
                      color: isActive ? "#f0a030" : "#666",
                      fontFamily: "'Noto Sans JP', sans-serif",
                    }}>
                      {PHASE_LABELS[step]}
                    </span>
                  </div>
                );
              })}
            </div>
          )}

          {/* Action button */}
          <div style={{ textAlign: "center", marginBottom: 48 }}>
            <button
              onClick={runAlchemy}
              disabled={isRunning || filledPrompts.length < 2}
              style={{
                background: isRunning
                  ? "linear-gradient(90deg, #333, #444, #333)"
                  : "linear-gradient(135deg, #e07020, #f0a030)",
                backgroundSize: isRunning ? "200% 100%" : "100% 100%",
                animation: isRunning ? "shimmer 2s linear infinite" : "none",
                border: "none",
                color: isRunning ? "#888" : "#0a0a0a",
                padding: "14px 48px", fontSize: 14, fontWeight: 600,
                fontFamily: "'Noto Sans JP', sans-serif",
                letterSpacing: 3, borderRadius: 6,
                cursor: isRunning ? "wait" : filledPrompts.length < 2 ? "not-allowed" : "pointer",
                opacity: filledPrompts.length < 2 && !isRunning ? 0.4 : 1,
                transition: "all 0.3s",
              }}
            >
              {isRunning ? "錬成中..." : "錬 成 開 始"}
            </button>
          </div>

          {error && (
            <div style={{
              background: "#1a0a0a", border: "1px solid #401010",
              borderRadius: 8, padding: "12px 16px",
              color: "#e04040", fontSize: 13, marginBottom: 24,
            }}>
              {error}
            </div>
          )}

          {/* Results */}
          {result && (
            <div ref={resultRef} style={{ display: "flex", flexDirection: "column", gap: 24 }}>

              {/* Step 1: Cores */}
              <div className="result-card" style={{
                background: "#111", border: "1px solid #1e1e1e",
                borderRadius: 10, padding: 24, animationDelay: "0s",
              }}>
                <div style={{
                  fontSize: 10, letterSpacing: 4, color: "#f0a030",
                  marginBottom: 16, textTransform: "uppercase",
                }}>STEP 01 — 核の抽出</div>
                {result.cores.cores?.map((c, i) => (
                  <div key={i} style={{
                    marginBottom: 12, padding: "10px 14px",
                    background: "#0d0d0d", borderRadius: 6,
                    borderLeft: "2px solid #f0a03055",
                  }}>
                    <div style={{ fontSize: 10, color: "#666", marginBottom: 4 }}>
                      プロンプト {c.prompt_index}
                    </div>
                    <div style={{ fontSize: 13, lineHeight: 1.7, color: "#ccc" }}>
                      {c.core}
                    </div>
                  </div>
                ))}
              </div>

              {/* Step 2: Conflicts & Commons */}
              <div className="result-card" style={{
                background: "#111", border: "1px solid #1e1e1e",
                borderRadius: 10, padding: 24, animationDelay: "0.15s",
              }}>
                <div style={{
                  fontSize: 10, letterSpacing: 4, color: "#f0a030",
                  marginBottom: 16, textTransform: "uppercase",
                }}>STEP 02 — 対立と共通</div>

                <div className="conflicts-commons-grid" style={{
                  display: "grid", gridTemplateColumns: "1fr 1fr", gap: 16,
                }}>
                  <div>
                    <div style={{ fontSize: 11, color: "#e05040", marginBottom: 10, letterSpacing: 2 }}>
                      ⚡ 対立ポイント
                    </div>
                    {result.comparison.conflicts?.map((c, i) => (
                      <div key={i} style={{
                        fontSize: 12, color: "#bbb", marginBottom: 8,
                        padding: "8px 10px", background: "#0d0a0a",
                        borderRadius: 4, borderLeft: "2px solid #e0504033",
                        lineHeight: 1.6,
                      }}>{c}</div>
                    ))}
                  </div>
                  <div>
                    <div style={{ fontSize: 11, color: "#40b080", marginBottom: 10, letterSpacing: 2 }}>
                      ◎ 共通ポイント
                    </div>
                    {result.comparison.commons?.map((c, i) => (
                      <div key={i} style={{
                        fontSize: 12, color: "#bbb", marginBottom: 8,
                        padding: "8px 10px", background: "#0a0d0a",
                        borderRadius: 4, borderLeft: "2px solid #40b08033",
                        lineHeight: 1.6,
                      }}>{c}</div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Step 3: Generated */}
              <div className="result-card prompt-output" style={{
                background: "#111", border: "1px solid #f0a03022",
                borderRadius: 10, padding: 24, position: "relative",
                animationDelay: "0.3s",
              }}>
                <div style={{
                  fontSize: 10, letterSpacing: 4, color: "#f0a030",
                  marginBottom: 6, textTransform: "uppercase",
                }}>STEP 03 — 錬成プロンプト</div>
                <div style={{
                  fontSize: 11, color: "#777", marginBottom: 14, fontStyle: "italic",
                }}>{result.generated.concept}</div>
                <div style={{
                  background: "#0a0a0a", borderRadius: 8, padding: 16,
                  fontSize: 14, lineHeight: 1.8, color: "#f0e0c0",
                  fontFamily: "'Noto Sans JP', sans-serif",
                  border: "1px solid #252525",
                }}>
                  {result.generated.new_prompt}
                </div>
                <button
                  className="copy-btn"
                  onClick={() => copyToClipboard(result.generated.new_prompt, "gen")}
                  style={{
                    position: "absolute", top: 20, right: 20,
                    background: "#222", border: "1px solid #333",
                    color: copyFeedback === "gen" ? "#f0a030" : "#999",
                    borderRadius: 4, padding: "4px 10px", fontSize: 10,
                    cursor: "pointer", letterSpacing: 1,
                  }}
                >{copyFeedback === "gen" ? "COPIED!" : "COPY"}</button>
              </div>

              {/* Step 4: Reframed */}
              <div className="result-card prompt-output" style={{
                background: "#0d0d11", border: "1px solid #3040a022",
                borderRadius: 10, padding: 24, position: "relative",
                animationDelay: "0.45s",
              }}>
                <div style={{
                  fontSize: 10, letterSpacing: 4, color: "#6080e0",
                  marginBottom: 6, textTransform: "uppercase",
                }}>STEP 04 — 別角度からの再構成</div>
                <div style={{
                  fontSize: 11, color: "#777", marginBottom: 4, fontStyle: "italic",
                }}>{result.reframed.alt_concept}</div>
                <div style={{
                  fontSize: 11, color: "#6080e0", marginBottom: 14,
                  padding: "6px 10px", background: "#0a0a14",
                  borderRadius: 4, display: "inline-block",
                }}>
                  🔀 {result.reframed.twist}
                </div>
                <div style={{
                  background: "#0a0a10", borderRadius: 8, padding: 16,
                  fontSize: 14, lineHeight: 1.8, color: "#c0d0f0",
                  fontFamily: "'Noto Sans JP', sans-serif",
                  border: "1px solid #202030",
                }}>
                  {result.reframed.alt_prompt}
                </div>
                <button
                  className="copy-btn"
                  onClick={() => copyToClipboard(result.reframed.alt_prompt, "alt")}
                  style={{
                    position: "absolute", top: 20, right: 20,
                    background: "#1a1a28", border: "1px solid #2a2a40",
                    color: copyFeedback === "alt" ? "#6080e0" : "#8888bb",
                    borderRadius: 4, padding: "4px 10px", fontSize: 10,
                    cursor: "pointer", letterSpacing: 1,
                  }}
                >{copyFeedback === "alt" ? "COPIED!" : "COPY"}</button>
              </div>
            </div>
          )}

          {/* Footer */}
          <footer style={{
            marginTop: 64, paddingTop: 24,
            borderTop: "1px solid #1a1a1a", textAlign: "center",
          }}>
            <div style={{ fontSize: 10, color: "#333", letterSpacing: 2 }}>
              SUNO PROMPT 錬成所 — Powered by Claude
            </div>
          </footer>
        </div>
      </div>
    </>
  );
}
