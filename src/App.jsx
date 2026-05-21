import { useState, useEffect, useRef } from "react";
import {
  collection, doc, getDocs, addDoc, deleteDoc,
  setDoc, getDoc, query, orderBy, writeBatch, updateDoc,
} from "firebase/firestore";
import { db } from "./firebaseClient";

const SENHA_TERAPEUTA = "terapia2026";

const DAYS = [
  { key: "mon", short: "Seg", full: "Segunda-feira" },
  { key: "tue", short: "Ter", full: "Terça-feira"  },
  { key: "wed", short: "Qua", full: "Quarta-feira" },
  { key: "thu", short: "Qui", full: "Quinta-feira" },
  { key: "fri", short: "Sex", full: "Sexta-feira"  },
  { key: "sat", short: "Sáb", full: "Sábado"       },
  { key: "sun", short: "Dom", full: "Domingo"      },
];

const EMOTIONS = [
  { id: "calmo",      label: "Calmo",      emoji: "😊", color: "#52c41a" },
  { id: "feliz",      label: "Feliz",      emoji: "😄", color: "#ffd700" },
  { id: "grato",      label: "Grato",      emoji: "🥰", color: "#ff85c2" },
  { id: "tranquilo",  label: "Tranquilo",  emoji: "😌", color: "#73d13d" },
  { id: "surpreso",   label: "Surpreso",   emoji: "😮", color: "#36cfc9" },
  { id: "preocupado", label: "Preocupado", emoji: "😟", color: "#ffa940" },
  { id: "triste",     label: "Triste",     emoji: "😢", color: "#597ef7" },
  { id: "com_medo",   label: "Com medo",   emoji: "😨", color: "#9254de" },
  { id: "frustrado",  label: "Frustrado",  emoji: "😤", color: "#fa8c16" },
  { id: "irritado",   label: "Irritado",   emoji: "😠", color: "#ff4d4f" },
  { id: "ansioso",    label: "Ansioso",    emoji: "😰", color: "#cf1322" },
  { id: "explodindo", label: "Explodindo", emoji: "🤯", color: "#820014" },
];

const INTENSITY = [
  { v: 0,  emoji: "😊", color: "#52c41a", label: "Calmo"         },
  { v: 1,  emoji: "🙂", color: "#73d13d", label: "Tranquilo"     },
  { v: 2,  emoji: "🙂", color: "#95de64", label: "Tranquilo"     },
  { v: 3,  emoji: "😄", color: "#d4b106", label: "Bem"           },
  { v: 4,  emoji: "😟", color: "#ffa940", label: "Preocupado"    },
  { v: 5,  emoji: "😟", color: "#ff7a45", label: "Preocupado"    },
  { v: 6,  emoji: "😢", color: "#ff4d4f", label: "Triste"        },
  { v: 7,  emoji: "😠", color: "#cf1322", label: "Irritado"      },
  { v: 8,  emoji: "😰", color: "#a8071a", label: "Muito Ansioso" },
  { v: 9,  emoji: "😤", color: "#820014", label: "Desorganizado" },
  { v: 10, emoji: "🤯", color: "#5c0011", label: "Explodindo"    },
];

const STRATEGIES = [
  { emoji: "💨", label: "Respirar fundo"    },
  { emoji: "🧠", label: "Pensar positivo"   },
  { emoji: "🚶", label: "Caminhar"          },
  { emoji: "🎵", label: "Ouvir música"      },
  { emoji: "✏️", label: "Desenhar"          },
  { emoji: "🤗", label: "Pedir abraço"      },
  { emoji: "💬", label: "Falar o que sinto" },
  { emoji: "💧", label: "Beber água"        },
];

function getWeekKey(offsetWeeks = 0) {
  const d = new Date();
  d.setDate(d.getDate() + offsetWeeks * 7);
  const dow = d.getDay() || 7;
  d.setDate(d.getDate() - dow + 1);
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

function weekKeyToRange(key) {
  const mon = new Date(key + "T12:00:00");
  const sun = new Date(key + "T12:00:00");
  sun.setDate(sun.getDate() + 6);
  const fmt = (d) => d.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return `${fmt(mon)} – ${fmt(sun)}`;
}

function TArea({ value, onChange, placeholder, rows = 2 }) {
  return (
    <textarea value={value || ""} onChange={(e) => onChange(e.target.value)} placeholder={placeholder} rows={rows}
      style={{ width: "100%", border: "2px solid #ede0ff", borderRadius: 10, padding: "8px 10px", fontSize: 13, color: "#333", resize: "none", outline: "none", background: "#fafafa", fontFamily: "'Nunito', sans-serif", transition: "border-color 0.2s", lineHeight: 1.5 }}
      onFocus={(e) => (e.target.style.borderColor = "#7c4dff")}
      onBlur={(e)  => (e.target.style.borderColor = "#ede0ff")} />
  );
}

function SCard({ children, style = {} }) {
  return <div style={{ background: "white", borderRadius: 16, padding: 14, marginBottom: 12, boxShadow: "0 2px 10px rgba(0,0,0,0.06)", ...style }}>{children}</div>;
}

function STitle({ icon, text }) {
  return <div style={{ display: "flex", alignItems: "center", gap: 6, fontWeight: 800, fontSize: 13, color: "#4a1b8a", marginBottom: 10 }}><span style={{ fontSize: 16 }}>{icon}</span> {text}</div>;
}

// ── TELA DE LOGIN ────────────────────────────────────────────
function LoginScreen({ onLoginTerapeuta, onLoginPaciente }) {
  const [mode, setMode]   = useState(null); // "terapeuta" | "paciente"
  const [pin, setPin]     = useState("");
  const [erro, setErro]   = useState("");
  const [patients, setPatients] = useState([]);
  const [loading, setLoading]   = useState(false);

  async function entrarTerapeuta() {
    if (pin === SENHA_TERAPEUTA) { onLoginTerapeuta(); }
    else { setErro("Senha incorreta!"); }
  }

  async function entrarPaciente() {
    if (pin.length !== 4) { setErro("Digite 4 números!"); return; }
    setLoading(true);
    try {
      const snap = await getDocs(collection(db, "patients"));
      const found = snap.docs.find(d => d.data().pin === pin);
      if (found) { onLoginPaciente({ id: found.id, ...found.data() }); }
      else { setErro("PIN incorreto!"); }
    } catch { setErro("Erro de conexão."); }
    setLoading(false);
  }

  return (
    <div style={{ minHeight: "100vh", background: "linear-gradient(135deg, #7c4dff 0%, #e040fb 100%)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20 }}>
      <div style={{ background: "white", borderRadius: 24, padding: 32, width: "100%", maxWidth: 360, boxShadow: "0 20px 60px rgba(0,0,0,0.2)" }}>
        <div style={{ textAlign: "center", marginBottom: 28 }}>
          <div style={{ fontSize: 48, marginBottom: 8 }}>🧠</div>
          <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 28, color: "#4a1b8a" }}>Emocionômetro</div>
          <div style={{ fontSize: 13, color: "#9e9e9e", marginTop: 4 }}>TCC — Registro Semanal</div>
        </div>

        {!mode ? (
          <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
            <button onClick={() => setMode("paciente")}
              style={{ background: "linear-gradient(135deg, #7c4dff, #e040fb)", color: "white", border: "none", borderRadius: 14, padding: "16px", fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "Fredoka One, cursive" }}>
              👦 Sou Paciente
            </button>
            <button onClick={() => setMode("terapeuta")}
              style={{ background: "white", color: "#7c4dff", border: "2px solid #ede0ff", borderRadius: 14, padding: "16px", fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "Fredoka One, cursive" }}>
              👩‍⚕️ Sou Terapeuta
            </button>
          </div>
        ) : (
          <div>
            <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 18, color: "#4a1b8a", marginBottom: 16, textAlign: "center" }}>
              {mode === "paciente" ? "👦 Digite seu PIN" : "👩‍⚕️ Senha da Terapeuta"}
            </div>

            <input
              type={mode === "terapeuta" ? "password" : "number"}
              value={pin}
              onChange={(e) => { setPin(e.target.value); setErro(""); }}
              placeholder={mode === "paciente" ? "4 números" : "senha"}
              maxLength={mode === "paciente" ? 4 : 20}
              style={{ width: "100%", border: "2px solid #ede0ff", borderRadius: 12, padding: "14px", fontSize: 24, textAlign: "center", outline: "none", fontFamily: "Fredoka One, cursive", letterSpacing: 8, marginBottom: 8 }}
              onFocus={(e) => (e.target.style.borderColor = "#7c4dff")}
              onBlur={(e)  => (e.target.style.borderColor = "#ede0ff")}
              onKeyDown={(e) => e.key === "Enter" && (mode === "paciente" ? entrarPaciente() : entrarTerapeuta())}
              autoFocus
            />

            {erro && <div style={{ color: "#ff4d4f", fontSize: 13, textAlign: "center", marginBottom: 8 }}>{erro}</div>}

            <button onClick={mode === "paciente" ? entrarPaciente : entrarTerapeuta} disabled={loading}
              style={{ width: "100%", background: "linear-gradient(135deg, #7c4dff, #e040fb)", color: "white", border: "none", borderRadius: 12, padding: 14, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "Fredoka One, cursive", marginBottom: 10 }}>
              {loading ? "Verificando..." : "Entrar →"}
            </button>

            <button onClick={() => { setMode(null); setPin(""); setErro(""); }}
              style={{ width: "100%", background: "none", border: "none", color: "#9e9e9e", cursor: "pointer", fontSize: 13 }}>
              ← Voltar
            </button>
          </div>
        )}
      </div>
    </div>
  );
}

// ── DAY MODAL ────────────────────────────────────────────────
function DayModal({ dayInfo, data = {}, onUpdate, onClose }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(10,0,40,0.6)", display: "flex", alignItems: "flex-end", backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={{ background: "#fff8f0", width: "100%", maxWidth: 560, margin: "0 auto", borderRadius: "24px 24px 0 0", maxHeight: "92vh", overflowY: "auto", padding: "12px 14px 40px", boxShadow: "0 -4px 40px rgba(124,77,255,0.25)" }}>
        <div style={{ width: 36, height: 4, background: "#ddd0ff", borderRadius: 2, margin: "0 auto 14px" }} />
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 14 }}>
          <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 22, color: "#4a1b8a" }}>{dayInfo?.full}</div>
          <button onClick={onClose} style={{ background: "#f0e8ff", border: "none", borderRadius: "50%", width: 32, height: 32, cursor: "pointer", color: "#7c4dff", fontSize: 16, fontWeight: 900, display: "flex", alignItems: "center", justifyContent: "center" }}>✕</button>
        </div>

        <SCard>
          <STitle icon="🎭" text="Qual emoção predominou?" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7 }}>
            {EMOTIONS.map((e) => (
              <button key={e.id} onClick={() => onUpdate("emotion", data.emotion === e.id ? null : e.id)}
                style={{ background: data.emotion === e.id ? e.color + "22" : "white", border: `2px solid ${data.emotion === e.id ? e.color : "#ede0ff"}`, borderRadius: 12, padding: "8px 3px", cursor: "pointer", textAlign: "center", transition: "all 0.15s", transform: data.emotion === e.id ? "scale(1.06)" : "scale(1)" }}>
                <div style={{ fontSize: 22 }}>{e.emoji}</div>
                <div style={{ fontSize: 9, fontWeight: 700, color: data.emotion === e.id ? e.color : "#aaa", marginTop: 2, lineHeight: 1.2 }}>{e.label}</div>
              </button>
            ))}
          </div>
        </SCard>

        <SCard>
          <STitle icon="📊" text="Intensidade (0 a 10)" />
          <div style={{ display: "flex", gap: 5, flexWrap: "wrap" }}>
            {INTENSITY.map((i) => (
              <button key={i.v} onClick={() => onUpdate("intensity", data.intensity === i.v ? null : i.v)}
                style={{ width: 37, height: 37, border: `2px solid ${data.intensity === i.v ? i.color : "#ede0ff"}`, borderRadius: 9, background: data.intensity === i.v ? i.color : "white", cursor: "pointer", fontWeight: 800, fontSize: 13, color: data.intensity === i.v ? "white" : "#666", transition: "all 0.12s", transform: data.intensity === i.v ? "scale(1.12)" : "scale(1)" }}>
                {i.v}
              </button>
            ))}
          </div>
          {data.intensity != null && (
            <div style={{ marginTop: 9, display: "flex", alignItems: "center", gap: 7 }}>
              <span style={{ fontSize: 20 }}>{INTENSITY[data.intensity].emoji}</span>
              <span style={{ fontWeight: 700, color: INTENSITY[data.intensity].color, fontSize: 13 }}>{INTENSITY[data.intensity].label}</span>
            </div>
          )}
        </SCard>

        <SCard>
          <STitle icon="💭" text="O que aconteceu?" />
          <TArea value={data.event} onChange={(v) => onUpdate("event", v)} placeholder="O que foi mais marcante no dia?" />
        </SCard>

        <SCard>
          <STitle icon="🛠️" text="O que eu fiz para me ajudar?" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 10 }}>
            {STRATEGIES.map((s, i) => {
              const sel = (data.strategies || []).includes(s.label);
              return (
                <button key={i} onClick={() => { const cur = data.strategies || []; onUpdate("strategies", sel ? cur.filter((x) => x !== s.label) : [...cur, s.label]); }}
                  style={{ background: sel ? "#7c4dff" : "white", border: `2px solid ${sel ? "#7c4dff" : "#ede0ff"}`, borderRadius: 20, padding: "5px 10px", cursor: "pointer", fontSize: 12, fontWeight: 700, color: sel ? "white" : "#666", transition: "all 0.12s", display: "flex", alignItems: "center", gap: 4 }}>
                  {s.emoji} {s.label}
                </button>
              );
            })}
          </div>
          <TArea value={data.helped} onChange={(v) => onUpdate("helped", v)} placeholder="Qual estratégia ou atitude você usou?" />
        </SCard>

        <SCard>
          <STitle icon="⭐" text="O que funcionou melhor?" />
          <TArea value={data.worked} onChange={(v) => onUpdate("worked", v)} placeholder="O que mais te ajudou nesse dia?" />
        </SCard>

        <SCard>
          <STitle icon="💜" text="Como estou me sentindo agora?" />
          <div style={{ display: "grid", gridTemplateColumns: "repeat(4, 1fr)", gap: 7 }}>
            {EMOTIONS.map((e) => (
              <button key={e.id} onClick={() => onUpdate("nowEmotion", data.nowEmotion === e.id ? null : e.id)}
                style={{ background: data.nowEmotion === e.id ? e.color + "22" : "white", border: `2px solid ${data.nowEmotion === e.id ? e.color : "#ede0ff"}`, borderRadius: 12, padding: "8px 3px", cursor: "pointer", textAlign: "center", transition: "all 0.15s", transform: data.nowEmotion === e.id ? "scale(1.06)" : "scale(1)" }}>
                <div style={{ fontSize: 22 }}>{e.emoji}</div>
                <div style={{ fontSize: 9, fontWeight: 700, color: data.nowEmotion === e.id ? e.color : "#aaa", marginTop: 2, lineHeight: 1.2 }}>{e.label}</div>
              </button>
            ))}
          </div>
        </SCard>

        <button onClick={onClose} style={{ width: "100%", background: "linear-gradient(135deg, #7c4dff 0%, #e040fb 100%)", color: "white", border: "none", borderRadius: 14, padding: 14, fontSize: 16, fontWeight: 800, cursor: "pointer", fontFamily: "Fredoka One, cursive" }}>
          ✅ Salvar e Fechar
        </button>
      </div>
    </div>
  );
}

// ── MODAL NOVO PACIENTE ──────────────────────────────────────
function NewPatientModal({ form, onChange, onAdd, onClose, saving }) {
  return (
    <div style={{ position: "fixed", inset: 0, zIndex: 200, background: "rgba(10,0,40,0.6)", display: "flex", alignItems: "center", justifyContent: "center", padding: 20, backdropFilter: "blur(4px)" }}
      onClick={(e) => e.target === e.currentTarget && onClose()}>
      <div style={{ background: "white", borderRadius: 20, padding: 24, width: "100%", maxWidth: 380, boxShadow: "0 20px 60px rgba(124,77,255,0.3)" }}>
        <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 22, color: "#4a1b8a", marginBottom: 18 }}>👤 Novo Paciente</div>
        {[
          { key: "name",      label: "Nome *",                         ph: "Nome completo",        focus: true },
          { key: "objective", label: "Objetivo da semana (opcional)",  ph: "Ex: Reduzir ansiedade" },
        ].map((f) => (
          <div key={f.key} style={{ marginBottom: 14 }}>
            <div style={{ fontSize: 12, fontWeight: 700, color: "#666", marginBottom: 5 }}>{f.label}</div>
            <input value={form[f.key]} onChange={(e) => onChange({ ...form, [f.key]: e.target.value })} placeholder={f.ph} autoFocus={f.focus}
              style={{ width: "100%", border: "2px solid #ede0ff", borderRadius: 10, padding: "10px 12px", fontSize: 14, outline: "none", fontFamily: "'Nunito', sans-serif" }}
              onFocus={(e) => (e.target.style.borderColor = "#7c4dff")}
              onBlur={(e)  => (e.target.style.borderColor = "#ede0ff")} />
          </div>
        ))}

        {/* PIN */}
        <div style={{ marginBottom: 18 }}>
          <div style={{ fontSize: 12, fontWeight: 700, color: "#666", marginBottom: 5 }}>PIN de acesso (4 números) *</div>
          <input value={form.pin || ""} onChange={(e) => onChange({ ...form, pin: e.target.value.replace(/\D/g,"").slice(0,4) })}
            placeholder="Ex: 1234" type="number" maxLength={4}
            style={{ width: "100%", border: "2px solid #ede0ff", borderRadius: 10, padding: "10px 12px", fontSize: 22, outline: "none", fontFamily: "Fredoka One, cursive", textAlign: "center", letterSpacing: 8 }}
            onFocus={(e) => (e.target.style.borderColor = "#7c4dff")}
            onBlur={(e)  => (e.target.style.borderColor = "#ede0ff")} />
          <div style={{ fontSize: 11, color: "#9e9e9e", marginTop: 4 }}>O paciente usa esse PIN para entrar no app</div>
        </div>

        <div style={{ display: "flex", gap: 10 }}>
          <button onClick={onClose} style={{ flex: 1, background: "#f5f5f5", border: "none", borderRadius: 12, padding: 12, cursor: "pointer", fontWeight: 700, fontSize: 14, color: "#757575" }}>Cancelar</button>
          <button onClick={onAdd} disabled={!form.name.trim() || (form.pin || "").length !== 4 || saving}
            style={{ flex: 2, background: form.name.trim() && (form.pin||"").length === 4 ? "linear-gradient(135deg, #7c4dff 0%, #e040fb 100%)" : "#e0e0e0", border: "none", borderRadius: 12, padding: 12, cursor: "pointer", fontFamily: "Fredoka One, cursive", fontSize: 16, color: "white" }}>
            {saving ? "Salvando..." : "Adicionar"}
          </button>
        </div>
      </div>
    </div>
  );
}

// ── HOME (TERAPEUTA) ─────────────────────────────────────────
function HomeView({ patients, onSelect, onDelete, onAdd, onLogout }) {
  return (
    <div>
      <div style={{ background: "linear-gradient(135deg, #7c4dff 0%, #e040fb 100%)", padding: "44px 20px 32px", color: "white" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
          <div>
            <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 32, lineHeight: 1 }}>🧠 Emocionômetro</div>
            <div style={{ fontSize: 13, opacity: 0.8, marginTop: 6 }}>Painel da Terapeuta</div>
          </div>
          <button onClick={onLogout} style={{ background: "rgba(255,255,255,0.2)", border: "none", borderRadius: 20, padding: "6px 14px", color: "white", fontSize: 12, cursor: "pointer", fontWeight: 700 }}>Sair</button>
        </div>
      </div>
      <div style={{ padding: "20px 16px 32px" }}>
        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 16 }}>
          <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 20, color: "#4a1b8a" }}>Pacientes {patients.length > 0 && `(${patients.length})`}</div>
          <button onClick={onAdd} style={{ background: "linear-gradient(135deg, #7c4dff, #e040fb)", color: "white", border: "none", borderRadius: 20, padding: "8px 18px", fontWeight: 800, fontSize: 13, cursor: "pointer" }}>+ Novo</button>
        </div>
        {patients.length === 0 ? (
          <div style={{ textAlign: "center", padding: "56px 20px", color: "#9e9e9e" }}>
            <div style={{ fontSize: 64, marginBottom: 14 }}>👥</div>
            <div style={{ fontWeight: 800, fontSize: 18, color: "#c9b3ff", marginBottom: 8 }}>Nenhum paciente ainda</div>
            <div style={{ fontSize: 14 }}>Clique em "+ Novo" para começar</div>
          </div>
        ) : (
          patients.map((p) => (
            <div key={p.id} onClick={() => onSelect(p)}
              style={{ background: "white", borderRadius: 16, padding: "14px 16px", marginBottom: 10, cursor: "pointer", boxShadow: "0 2px 12px rgba(0,0,0,0.07)", display: "flex", alignItems: "center", gap: 12, transition: "all 0.2s", border: "2px solid transparent" }}
              onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-2px)"; e.currentTarget.style.borderColor = "#ede0ff"; }}
              onMouseLeave={(e) => { e.currentTarget.style.transform = ""; e.currentTarget.style.borderColor = "transparent"; }}>
              <div style={{ width: 50, height: 50, borderRadius: "50%", background: "linear-gradient(135deg, #7c4dff, #e040fb)", display: "flex", alignItems: "center", justifyContent: "center", fontSize: 22, color: "white", fontFamily: "Fredoka One, cursive", flexShrink: 0 }}>
                {p.name.charAt(0).toUpperCase()}
              </div>
              <div style={{ flex: 1 }}>
                <div style={{ fontWeight: 800, fontSize: 16, color: "#1a1a2e" }}>{p.name}</div>
                {p.objective && <div style={{ fontSize: 12, color: "#7c4dff", marginTop: 2, fontWeight: 600 }}>🎯 {p.objective}</div>}
                <div style={{ fontSize: 11, color: "#bdbdbd", marginTop: 3 }}>PIN: <b>{p.pin}</b> · Desde {new Date(p.since).toLocaleDateString("pt-BR")}</div>
              </div>
              <div style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <span style={{ color: "#c9b3ff", fontSize: 24 }}>›</span>
                <button onClick={(e) => { e.stopPropagation(); onDelete(p.id); }}
                  style={{ background: "none", border: "none", cursor: "pointer", color: "#e0e0e0", fontSize: 20, lineHeight: 1, padding: "4px 6px", borderRadius: 6, transition: "all 0.15s" }}
                  onMouseEnter={(e) => { e.currentTarget.style.color = "#ff4d4f"; e.currentTarget.style.background = "#fff0f0"; }}
                  onMouseLeave={(e) => { e.currentTarget.style.color = "#e0e0e0"; e.currentTarget.style.background = "none"; }}>×</button>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

// ── WEEK VIEW ────────────────────────────────────────────────
function WeekView({ patient, weekKey, weekOff, onWeekChange, weekData, onOpenDay, onUpdateReflection, onBack, saving, isTerapeuta }) {
  const range  = weekKeyToRange(weekKey);
  const ref    = weekData.reflection || {};
  const filled = DAYS.filter((d) => weekData[d.key]?.emotion).length;

  return (
    <div>
      <div style={{ background: "linear-gradient(135deg, #7c4dff 0%, #e040fb 100%)", padding: "20px 16px 16px", color: "white" }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10, marginBottom: 12 }}>
          <button onClick={onBack} style={{ background: "rgba(255,255,255,0.2)", border: "none", borderRadius: "50%", width: 36, height: 36, cursor: "pointer", color: "white", fontSize: 22, display: "flex", alignItems: "center", justifyContent: "center" }}>‹</button>
          <div style={{ flex: 1 }}>
            <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 20 }}>{patient.name}</div>
            {patient.objective && <div style={{ fontSize: 12, opacity: 0.8, marginTop: 1 }}>🎯 {patient.objective}</div>}
          </div>
          {saving && <div style={{ fontSize: 11, opacity: 0.7, fontStyle: "italic" }}>💾 salvando...</div>}
        </div>
        <div style={{ background: "rgba(255,255,255,0.15)", borderRadius: 12, padding: "9px 12px", display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 10 }}>
          <button onClick={() => onWeekChange(-1)} style={{ background: "none", border: "none", cursor: "pointer", color: "white", fontSize: 26, padding: "0 4px", lineHeight: 1 }}>‹</button>
          <div style={{ textAlign: "center" }}>
            <div style={{ fontWeight: 800, fontSize: 14 }}>{weekOff === 0 ? "✨ Esta semana" : weekOff === -1 ? "Semana passada" : `${Math.abs(weekOff)} semanas atrás`}</div>
            <div style={{ fontSize: 12, opacity: 0.75, marginTop: 1 }}>{range}</div>
          </div>
          <button onClick={() => onWeekChange(1)} disabled={weekOff >= 0} style={{ background: "none", border: "none", cursor: weekOff >= 0 ? "not-allowed" : "pointer", color: weekOff >= 0 ? "rgba(255,255,255,0.25)" : "white", fontSize: 26, padding: "0 4px", lineHeight: 1 }}>›</button>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
          <div style={{ flex: 1, height: 6, background: "rgba(255,255,255,0.2)", borderRadius: 3, overflow: "hidden" }}>
            <div style={{ height: "100%", background: "white", width: `${(filled / 7) * 100}%`, borderRadius: 3, transition: "width 0.5s ease" }} />
          </div>
          <div style={{ fontSize: 12, opacity: 0.8 }}>{filled}/7 dias</div>
        </div>
      </div>

      <div style={{ padding: "14px 12px 40px" }}>
        <div style={{ fontFamily: "Fredoka One, cursive", fontSize: 17, color: "#4a1b8a", marginBottom: 10 }}>📅 Registro Diário</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(7, 1fr)", gap: 6, marginBottom: 14 }}>
          {DAYS.map((day) => {
            const d = weekData[day.key] || {};
            const emo = EMOTIONS.find((e) => e.id === d.emotion);
            const inten = d.intensity != null ? INTENSITY[d.intensity] : null;
            const hasAny = !!d.emotion || d.intensity != null;
            return (
              <div key={day.key} onClick={() => onOpenDay(day.key)}
                style={{ background: hasAny ? "white" : "#f5f0ff", border: `2px solid ${inten ? inten.color + "99" : hasAny ? "#c9b3ff" : "#e8e0ff"}`, borderRadius: 12, padding: "8px 3px", cursor: "pointer", textAlign: "center", transition: "all 0.15s", boxShadow: hasAny ? `0 2px 8px ${(inten?.color || "#7c4dff")}25` : "none" }}
                onMouseEnter={(e) => { e.currentTarget.style.transform = "translateY(-3px)"; }}
                onMouseLeave={(e) => { e.currentTarget.style.transform = ""; }}>
                <div style={{ fontSize: 10, fontWeight: 700, color: "#9e9e9e", marginBottom: 5 }}>{day.short}</div>
                <div style={{ fontSize: emo ? 22 : 16 }}>{emo ? emo.emoji : "＋"}</div>
                {inten != null ? <div style={{ fontSize: 12, fontWeight: 800, color: inten.color, marginTop: 3 }}>{d.intensity}</div>
                  : <div style={{ fontSize: 9, color: "#c9b3ff", marginTop: 3 }}>{hasAny ? "" : "vazio"}</div>}
              </div>
            );
          })}
        </div>

        {filled > 0 && (
          <SCard>
            <STitle icon="📊" text="Intensidade na Semana" />
            <div style={{ display: "flex", gap: 4, alignItems: "flex-end", height: 72 }}>
              {DAYS.map((day) => {
                const d = weekData[day.key] || {};
                const inten = d.intensity != null ? INTENSITY[d.intensity] : null;
                const barH = d.intensity != null ? Math.max((d.intensity / 10) * 56, 4) : 0;
                return (
                  <div key={day.key} style={{ flex: 1, display: "flex", flexDirection: "column", alignItems: "center", gap: 4 }}>
                    {d.intensity != null && <div style={{ fontSize: 10, fontWeight: 800, color: inten?.color }}>{d.intensity}</div>}
                    <div style={{ flex: 1, display: "flex", alignItems: "flex-end", width: "100%" }}>
                      <div style={{ width: "100%", height: barH, background: inten ? `linear-gradient(180deg, ${inten.color}bb, ${inten.color})` : "#f0e8ff", borderRadius: "4px 4px 2px 2px", transition: "height 0.5s ease" }} />
                    </div>
                    <div style={{ fontSize: 9, color: "#9e9e9e" }}>{day.short}</div>
                  </div>
                );
              })}
            </div>
          </SCard>
        )}

        <SCard>
          <STitle icon="💪" text="Estratégias que Posso Usar" />
          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            {STRATEGIES.map((s, i) => (
              <div key={i} style={{ display: "flex", alignItems: "center", gap: 5, background: "#f3e5ff", borderRadius: 20, padding: "5px 11px" }}>
                <span style={{ fontSize: 14 }}>{s.emoji}</span>
                <span style={{ fontSize: 12, fontWeight: 700, color: "#7c4dff" }}>{s.label}</span>
              </div>
            ))}
          </div>
        </SCard>

        <SCard>
          <STitle icon="🌟" text="Reflexão da Semana" />
          {[
            { key: "good", label: "O que foi bom esta semana?",                    emoji: "✅" },
            { key: "hard", label: "O que foi difícil?",                             emoji: "💪" },
            { key: "next", label: "O que quero fazer diferente na próxima semana?", emoji: "🎯" },
          ].map((q) => (
            <div key={q.key} style={{ marginBottom: 12 }}>
              <div style={{ fontSize: 12, fontWeight: 700, color: "#555", marginBottom: 5 }}>{q.emoji} {q.label}</div>
              <textarea value={ref[q.key] || ""} onChange={(e) => onUpdateReflection(q.key, e.target.value)} placeholder="Escreva aqui..." rows={2}
                style={{ width: "100%", border: "2px solid #ede0ff", borderRadius: 10, padding: "8px 10px", fontSize: 13, color: "#333", resize: "none", outline: "none", background: "#fafafa", fontFamily: "'Nunito', sans-serif", lineHeight: 1.5 }}
                onFocus={(e) => (e.target.style.borderColor = "#7c4dff")}
                onBlur={(e)  => (e.target.style.borderColor = "#ede0ff")} />
            </div>
          ))}
        </SCard>

        <div style={{ textAlign: "center", padding: "8px 0", fontSize: 13, color: "#9e9e9e" }}>
          💜 Todas as emoções são importantes!
        </div>
      </div>
    </div>
  );
}

// ── MAIN APP ─────────────────────────────────────────────────
export default function App() {
  const [role,     setRole]     = useState(null); // null | "terapeuta" | "paciente"
  const [patients, setPatients] = useState([]);
  const [patient,  setPatient]  = useState(null);
  const [weekOff,  setWeekOff]  = useState(0);
  const [weekData, setWeekData] = useState({});
  const [openDay,  setOpenDay]  = useState(null);
  const [showAdd,  setShowAdd]  = useState(false);
  const [form,     setForm]     = useState({ name: "", objective: "", pin: "" });
  const [ready,    setReady]    = useState(false);
  const [saving,   setSaving]   = useState(false);
  const [view,     setView]     = useState("home");

  const saveTimer  = useRef(null);
  const patientRef = useRef(null);
  const weekKeyRef = useRef(null);
  const weekKey    = getWeekKey(weekOff);

  useEffect(() => { patientRef.current = patient; }, [patient]);
  useEffect(() => { weekKeyRef.current = weekKey;  }, [weekKey]);

  useEffect(() => {
    if (role === "terapeuta") {
      (async () => {
        const snap = await getDocs(query(collection(db, "patients"), orderBy("since", "asc")));
        setPatients(snap.docs.map((d) => ({ id: d.id, ...d.data() })));
        setReady(true);
      })();
    } else if (role === "paciente" && patient) {
      setReady(true);
    }
  }, [role]);

  useEffect(() => {
    if (!patient) return;
    (async () => {
      const snap = await getDoc(doc(db, "patients", patient.id, "weeks", weekKey));
      setWeekData(snap.exists() ? snap.data().payload : {});
    })();
  }, [patient?.id, weekKey]);

  function saveWD(newData) {
    setWeekData(newData);
    if (saveTimer.current) clearTimeout(saveTimer.current);
    setSaving(true);
    saveTimer.current = setTimeout(async () => {
      const p = patientRef.current; const wk = weekKeyRef.current;
      if (!p) return;
      await setDoc(doc(db, "patients", p.id, "weeks", wk), { payload: newData, updated_at: new Date().toISOString() }, { merge: true });
      setSaving(false);
    }, 800);
  }

  async function addPatient() {
    if (!form.name.trim() || form.pin.length !== 4) return;
    setSaving(true);
    const ref = await addDoc(collection(db, "patients"), { name: form.name.trim(), objective: form.objective.trim(), pin: form.pin, since: new Date().toISOString() });
    setPatients((prev) => [...prev, { id: ref.id, name: form.name.trim(), objective: form.objective.trim(), pin: form.pin, since: new Date().toISOString() }]);
    setForm({ name: "", objective: "", pin: "" });
    setShowAdd(false);
    setSaving(false);
  }

  async function delPatient(id) {
    if (!confirm("Excluir este paciente?")) return;
    const weeksSnap = await getDocs(collection(db, "patients", id, "weeks"));
    const batch = writeBatch(db);
    weeksSnap.docs.forEach((d) => batch.delete(d.ref));
    batch.delete(doc(db, "patients", id));
    await batch.commit();
    setPatients((prev) => prev.filter((p) => p.id !== id));
  }

  function updateDay(dayKey, field, val) {
    saveWD({ ...weekData, [dayKey]: { ...(weekData[dayKey] || {}), [field]: val } });
  }

  function updateReflection(field, val) {
    saveWD({ ...weekData, reflection: { ...(weekData.reflection || {}), [field]: val } });
  }

  // Não logado
  if (!role) {
    return (
      <>
        <style>{`@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Fredoka+One&display=swap'); * { box-sizing: border-box; } body { margin: 0; } input, textarea, button { font-family: 'Nunito', sans-serif; }`}</style>
        <LoginScreen
          onLoginTerapeuta={() => { setRole("terapeuta"); }}
          onLoginPaciente={(p) => { setRole("paciente"); setPatient(p); setView("week"); }}
        />
      </>
    );
  }

  if (!ready) return <div style={{ display: "flex", alignItems: "center", justifyContent: "center", height: "100vh", fontFamily: "'Nunito', sans-serif", fontSize: 20, color: "#7c4dff" }}>💜 Carregando...</div>;

  return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Nunito:wght@400;600;700;800;900&family=Fredoka+One&display=swap'); * { box-sizing: border-box; } body { margin: 0; background: #ede0ff; } input, textarea, button { font-family: 'Nunito', sans-serif; } ::-webkit-scrollbar { width: 4px; } ::-webkit-scrollbar-thumb { background: #c9b3ff; border-radius: 4px; }`}</style>

      <div style={{ fontFamily: "'Nunito', sans-serif", background: "#fff8f0", minHeight: "100vh", maxWidth: 560, margin: "0 auto", boxShadow: "0 0 48px rgba(0,0,0,0.12)" }}>

        {role === "terapeuta" && view === "home" && (
          <HomeView patients={patients} onSelect={(p) => { setPatient(p); setWeekOff(0); setView("week"); }} onDelete={delPatient} onAdd={() => setShowAdd(true)} onLogout={() => { setRole(null); setPatient(null); setView("home"); }} />
        )}

        {view === "week" && patient && (
          <WeekView patient={patient} weekKey={weekKey} weekOff={weekOff} onWeekChange={(d) => setWeekOff((o) => o + d)} weekData={weekData} onOpenDay={setOpenDay} onUpdateReflection={updateReflection}
            onBack={() => { if (role === "terapeuta") { setView("home"); setPatient(null); setWeekData({}); } else { setRole(null); setPatient(null); setView("home"); } }}
            saving={saving} isTerapeuta={role === "terapeuta"} />
        )}

        {openDay && (
          <DayModal dayInfo={DAYS.find((d) => d.key === openDay)} data={weekData[openDay] || {}} onUpdate={(f, v) => updateDay(openDay, f, v)} onClose={() => setOpenDay(null)} />
        )}

        {showAdd && (
          <NewPatientModal form={form} onChange={setForm} onAdd={addPatient} onClose={() => setShowAdd(false)} saving={saving} />
        )}
      </div>
    </>
  );
}
