import { useEffect, useId, useState } from "react";
import {
  ShieldCheck, TriangleAlert, OctagonX, CircleHelp, Plus, X, Loader2,
  Pill, Users, Utensils, Clock3, Stethoscope, Info,
} from "lucide-react";

const LEVEL = {
  SAFE: ["No problem found", ShieldCheck, "safe"],
  CAUTION: ["Caution", TriangleAlert, "caution"],
  AVOID: ["Avoid", OctagonX, "avoid"],
  UNKNOWN: ["Unknown", CircleHelp, "unknown"],
};

const GROUP = {
  infant: "Infant",
  child: "Child",
  adult: "Adult",
  elderly: "Senior",
  t1: "Pregnancy, 1st trimester",
  t2: "Pregnancy, 2nd trimester",
  t3: "Pregnancy, 3rd trimester",
  lactation: "Breastfeeding",
  kidney: "Kidney caution",
  liver: "Liver caution",
  infants: "Infants",
  children: "Children",
  pregnant: "Pregnant women",
  breastfeeding: "Breastfeeding",
};

function Badge({ level }) {
  const [label, Icon, style] = LEVEL[level] || LEVEL.UNKNOWN;
  return (
    <span className={`status-badge status-${style}`}>
      <Icon aria-hidden="true" size={15} />
      {label}
    </span>
  );
}

function SectionTitle({ icon: Icon, title, description }) {
  return (
    <div className="section-title">
      <span className="section-icon"><Icon aria-hidden="true" size={18} /></span>
      <div>
        <h3>{title}</h3>
        {description && <p>{description}</p>}
      </div>
    </div>
  );
}

function DrugInput({ label, value, onChange, onRemove }) {
  const [hits, setHits] = useState([]);
  const [open, setOpen] = useState(false);
  const inputId = useId();
  const listId = `${inputId}-suggestions`;

  useEffect(() => {
    setHits([]);
    if (value.trim().length < 2) return undefined;
    const ctl = new AbortController();
    fetch(`/api/drugs/search?q=${encodeURIComponent(value)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : []))
      .then(setHits)
      .catch(() => {});
    return () => ctl.abort();
  }, [value]);

  return (
    <div className="medicine-field">
      <div className="medicine-label-row">
        <label className="field-label" htmlFor={inputId}>{label}</label>
        {onRemove && (
          <button type="button" className="icon-button" aria-label={`Remove ${label}`} onClick={onRemove}>
            <X aria-hidden="true" size={16} />
          </button>
        )}
      </div>
      <div className="suggestion-anchor">
        <input
          id={inputId}
          className="field"
          value={value}
          maxLength={80}
          autoComplete="off"
          placeholder="Search a brand or generic name"
          aria-autocomplete="list"
          aria-controls={listId}
          aria-expanded={open && hits.length > 0}
          onChange={(e) => { onChange(e.target.value); setOpen(true); }}
          onFocus={() => setOpen(true)}
          onBlur={() => setOpen(false)}
        />
        {open && hits.length > 0 && (
          <ul id={listId} className="suggestion-list" role="listbox" aria-label={`${label} suggestions`}>
            {hits.map((h) => (
              <li key={h.id} role="presentation">
                <button
                  type="button"
                  className="suggestion-option"
                  role="option"
                  aria-selected="false"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => { onChange(h.name); setOpen(false); }}
                >
                  <span className="suggestion-copy">
                    <strong>{h.name}</strong>
                    <span>{h.ingredients.join(" + ")}</span>
                  </span>
                  <span className="suggestion-action">Select</span>
                </button>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

function Timeline({ rule }) {
  const [time, setTime] = useState("07:00");
  const [h, m] = (time || "07:00").split(":").map(Number);
  const at = h + m / 60;
  const wrap = (x) => (x + 24) % 24;
  const clock = (x) => {
    const t = Math.round(wrap(x) * 60) % 1440;
    return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`;
  };
  const start = wrap(at - rule.hours_before);
  const length = rule.hours_before + rule.hours_after;
  const parts = [[start, Math.min(length, 24 - start)], [0, Math.max(0, start + length - 24)]];

  return (
    <article className="timing-card">
      <div className="timing-card-header">
        <div>
          <p className="eyebrow">Suggested spacing window</p>
          <h4>{rule.drug} <span>and</span> {rule.other}</h4>
        </div>
        <Clock3 aria-hidden="true" size={19} />
      </div>
      <p className="timing-instruction">{rule.text}</p>
      <label className="time-input-label">
        I take <strong>{rule.other}</strong> at
        <input type="time" className="field time-field" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <div
        className="timeline-track"
        role="img"
        aria-label={`Keep ${rule.drug} out of the amber window from ${clock(start)} to ${clock(at + rule.hours_after)}`}
      >
        {parts.map(([left, width], i) => (
          <div
            key={i}
            className="timeline-window"
            style={{ left: `${(left / 24) * 100}%`, width: `${(width / 24) * 100}%` }}
          />
        ))}
        <div className="timeline-dose" style={{ left: `${(at / 24) * 100}%` }} />
      </div>
      <div className="timeline-legend">
        <span><i className="legend-window" /> Spacing window: {clock(start)}–{clock(at + rule.hours_after)}</span>
        <span><i className="legend-dose" /> {rule.other} dose</span>
      </div>
    </article>
  );
}

function Result({ data }) {
  const [label, Icon, style] = LEVEL[data.verdict] || LEVEL.UNKNOWN;
  const groups = [
    ["infants", "Infants"],
    ["children", "Children"],
    ["pregnant", "Pregnancy"],
    ["breastfeeding", "Breastfeeding"],
    ["elderly", "Older adults"],
  ];

  return (
    <div className="result-stack">
      <section className={`verdict-card verdict-${style}`} role="status">
        <div className="verdict-heading">
          <span className="verdict-icon"><Icon aria-hidden="true" size={25} /></span>
          <div>
            <p className="eyebrow">Starter dataset result</p>
            <h2>{label}</h2>
          </div>
        </div>
        <p className="verdict-summary">{data.summary}</p>
        <p className="verdict-disclaimer"><Info aria-hidden="true" size={15} /> This result is based on unreviewed starter data.</p>
      </section>

      {data.unresolved.length > 0 && (
        <section className="finding-card finding-unknown" aria-label="Unrecognized medicines">
          <SectionTitle icon={CircleHelp} title="Could not confirm a medicine" description="Unrecognized medicines were not checked." />
          <div className="finding-list">
            {data.unresolved.map((u) => (
              <div className="finding-row" key={u.input}>
                <div>
                  <strong className="finding-name">{u.input}</strong>
                  <p>This name was not recognized, so it was not included in the check.</p>
                  {u.suggestions.length > 0 && (
                    <div className="similar-names">
                      <span>Similar catalog names</span>
                      <div className="chip-list">
                        {u.suggestions.map((name) => <span className="name-chip" key={name}>{name}</span>)}
                      </div>
                      <p>Verify the medicine and ingredients against the package before relying on a match.</p>
                    </div>
                  )}
                </div>
                <Badge level="UNKNOWN" />
              </div>
            ))}
          </div>
        </section>
      )}

      {data.duplicates.length > 0 && (
        <section className="result-section">
          <SectionTitle
            icon={TriangleAlert}
            title="Duplicate and class findings"
            description="Review these flags with a pharmacist or clinician."
          />
          <div className="finding-list">
            {data.duplicates.map((d, i) => (
              <article className="finding-card finding-danger" key={`${d.type}-${d.value}-${i}`}>
                <Badge level={d.severity} />
                <div>
                  <h4>{d.type === "ingredient" ? "Repeated ingredient" : "Same medicine class"}</h4>
                  <p>
                    <strong>{d.value}</strong>
                    {d.type === "ingredient" ? " appears in " : " is shared by "}
                    {d.inputs.join(" and ")}.
                  </p>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {data.spacing.length > 0 && (
        <section className="result-section">
          <SectionTitle
            icon={Clock3}
            title="Timing information"
            description="Spacing notes from the starter dataset; confirm a schedule with a professional."
          />
          <div className="timing-list">
            {data.spacing.map((r) => <Timeline key={`${r.drug}-${r.other}`} rule={r} />)}
          </div>
        </section>
      )}

      {data.interactions.length > 0 && (
        <section className="result-section">
          <SectionTitle
            icon={Pill}
            title="Medicine pair details"
            description="Each pair is shown with its dataset rating and source, when available."
          />
          <div className="interaction-list">
            {data.interactions.map((r) => (
              <article className="interaction-card" key={`${r.a}-${r.b}`}>
                <div className="interaction-heading">
                  <div>
                    <p className="eyebrow">Medicine pair</p>
                    <h4>{r.a} <span>+</span> {r.b}</h4>
                  </div>
                  <Badge level={r.severity} />
                </div>
                <p className="interaction-message">{r.message}</p>
                {r.source && (
                  <p className="source-note">
                    Source (unreviewed):{" "}
                    {r.source.startsWith("https://")
                      ? <a href={r.source} target="_blank" rel="noreferrer">{r.source}</a>
                      : r.source}
                    {r.as_of_date && ` · ${r.as_of_date}`}
                  </p>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section className="result-section">
        <SectionTitle
          icon={Users}
          title="Patient context"
          description="Dataset flags only; these are not an individual risk assessment."
        />
        <div className="status-list">
          {data.patient.map((p) => (
            <div className="status-row" key={p.group}>
              <span>{GROUP[p.group] || p.group}</span>
              <Badge level={p.status} />
            </div>
          ))}
        </div>
      </section>

      <section className="result-section">
        <SectionTitle
          icon={Users}
          title="Population dataset flags"
          description="Each group is shown on its own, before pair interactions."
        />
        <div className="status-list">
          {groups.map(([key, title]) => (
            <div className="status-row" key={key}>
              <span>{title}</span>
              <Badge level={data.who_can_consume[key]} />
            </div>
          ))}
        </div>
      </section>

      {Object.keys(data.food_guidance).length > 0 && (
        <section className="result-section">
          <SectionTitle
            icon={Utensils}
            title="Food guidance"
            description="General notes from the unreviewed starter data."
          />
          <div className="food-list">
            {Object.entries(data.food_guidance).map(([name, text]) => (
              <div className="food-row" key={name}>
                <strong>{name}</strong>
                <p>{text}</p>
              </div>
            ))}
          </div>
        </section>
      )}

      <section className="professional-note">
        <Stethoscope aria-hidden="true" size={19} />
        <div>
          <h3>Questions for your pharmacist or clinician</h3>
          <ul>{data.questions.map((q) => <li key={q}>{q}</li>)}</ul>
        </div>
      </section>

      <p className="ingredients-note">
        Ingredients checked: {data.normalized_ingredients_checked.join(", ") || "none"}
      </p>
    </div>
  );
}

export default function App() {
  const [primary, setPrimary] = useState("");
  const [others, setOthers] = useState([{ id: 1, name: "" }]);
  const [patient, setPatient] = useState({
    age_group: "adult",
    pregnancy: "none",
    breastfeeding: false,
    kidney_caution: false,
    liver_caution: false,
  });
  const co = others.map((o) => o.name.trim()).filter(Boolean);
  const ready = Boolean(primary.trim() && co.length);
  const body = ready
    ? JSON.stringify({ primary: primary.trim(), co_medications: co, patient })
    : "";
  const [reply, setReply] = useState({});
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    setReply({});
    if (!body) return undefined;
    const ctl = new AbortController();
    const timer = setTimeout(() => {
      fetch("/api/check", { method: "POST", headers: { "Content-Type": "application/json" }, body, signal: ctl.signal })
        .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
        .then((data) => setReply({ body, data }))
        .catch((e) => { if (e.name !== "AbortError") setReply({ body, error: true }); });
    }, 500);
    return () => { clearTimeout(timer); ctl.abort(); };
  }, [body, retry]);

  const set = (k, v) => setPatient((p) => ({ ...p, [k]: v }));
  const current = reply.body === body ? reply : {};

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="brand-lockup">
          <span className="brand-mark"><ShieldCheck aria-hidden="true" size={24} /></span>
          <div>
            <p className="brand-kicker">Medication information prototype</p>
            <h1>MedPair <span>SafeCheck</span></h1>
          </div>
        </div>
        <span className="prototype-label">Demo · unreviewed data</span>
      </header>

      <aside className="disclaimer-banner" role="note">
        <TriangleAlert aria-hidden="true" size={20} />
        <div>
          <strong>For demonstration only — not medical advice.</strong>
          <p>The dataset has not been reviewed by a clinician, doses are not checked, and results must not guide treatment. In an emergency, get medical help now.</p>
        </div>
      </aside>

      <div className="workspace">
        <section className="input-panel">
          <div className="panel-heading">
            <p className="eyebrow">01 <span>/</span> Enter details</p>
            <h2>Medicines &amp; context</h2>
            <p>Add the medicines exactly as shown on their packages.</p>
          </div>

          <div className="form-content">
            <DrugInput label="Primary medicine" value={primary} onChange={setPrimary} />
            <div className="medicine-list">
              {others.map((o, i) => (
                <DrugInput
                  key={o.id}
                  label={`Other medicine ${i + 1}`}
                  value={o.name}
                  onChange={(name) => setOthers((list) => list.map((x) => (x.id === o.id ? { ...x, name } : x)))}
                  onRemove={others.length > 1 ? () => setOthers((list) => list.filter((x) => x.id !== o.id)) : undefined}
                />
              ))}
            </div>

            {others.length < 10 && (
              <button type="button" className="add-medicine-button" onClick={() => setOthers((list) => [...list, { id: Date.now(), name: "" }])}>
                <Plus aria-hidden="true" size={17} /> Add another medicine
              </button>
            )}

            <fieldset className="context-fieldset">
              <legend>Patient context <span>Optional</span></legend>
              <p className="field-help">Context changes which unreviewed dataset flags are shown.</p>

              <div className="context-control">
                <span className="field-label">Age group</span>
                <div className="age-options">
                  {["infant", "child", "adult", "elderly"].map((age) => (
                    <button
                      type="button"
                      key={age}
                      aria-pressed={patient.age_group === age}
                      onClick={() => set("age_group", age)}
                      className={`age-option ${patient.age_group === age ? "is-selected" : ""}`}
                    >
                      {GROUP[age]}
                    </button>
                  ))}
                </div>
              </div>

              <label className="context-control field-label" htmlFor="pregnancy">
                Pregnancy
                <select id="pregnancy" className="field" value={patient.pregnancy} onChange={(e) => set("pregnancy", e.target.value)}>
                  <option value="none">Not pregnant</option>
                  <option value="t1">1st trimester</option>
                  <option value="t2">2nd trimester</option>
                  <option value="t3">3rd trimester</option>
                  <option value="unsure">Unsure</option>
                </select>
              </label>

              <div className="checkbox-list">
                {[
                  ["breastfeeding", "Breastfeeding"],
                  ["kidney_caution", "Kidney caution"],
                  ["liver_caution", "Liver caution"],
                ].map(([key, text]) => (
                  <label className="checkbox-option" key={key}>
                    <input type="checkbox" checked={patient[key]} onChange={(e) => set(key, e.target.checked)} />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
            </fieldset>

            <p className="privacy-note"><Info aria-hidden="true" size={15} /> This demo does not save your entries.</p>
          </div>
        </section>

        <section className="results-panel">
          <div className="panel-heading result-panel-heading">
            <div>
              <p className="eyebrow">02 <span>/</span> Review</p>
              <h2>Combination overview</h2>
            </div>
            {ready && !current.data && !current.error && <span className="checking-label"><Loader2 aria-hidden="true" size={15} /> Checking</span>}
          </div>

          <main className="assessment-body" aria-live="polite">
            {!ready && (
              <div className="empty-state">
                <span className="empty-icon"><Pill aria-hidden="true" size={24} /></span>
                <h3>Your overview will appear here</h3>
                <p>Enter a primary medicine and at least one other medicine to view the starter-dataset results.</p>
              </div>
            )}
            {ready && !current.data && !current.error && (
              <div className="loading-state"><Loader2 aria-hidden="true" size={20} /> Checking the starter dataset…</div>
            )}
            {current.error && (
              <div className="error-state" role="alert">
                <TriangleAlert aria-hidden="true" size={22} />
                <div>
                  <h3>The check could not be completed</h3>
                  <p>Make sure the backend is running on port 8000, then try again.</p>
                  <button type="button" className="retry-button" onClick={() => setRetry((n) => n + 1)}>Try again</button>
                </div>
              </div>
            )}
            {current.data && <Result key={body} data={current.data} />}
          </main>
        </section>
      </div>

      <footer className="app-footer">
        <ShieldCheck aria-hidden="true" size={15} />
        <span>Prototype only. Confirm all medication questions with a licensed healthcare professional.</span>
      </footer>
    </div>
  );
}
