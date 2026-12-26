import { useEffect, useId, useState } from "react";
import {
  ShieldCheck, TriangleAlert, OctagonX, CircleHelp, Plus, X, Loader2,
  Pill, Users, Utensils, Clock3, Stethoscope, Info, Search, Check,
} from "lucide-react";

const LEVEL = {
  SAFE: ["No caution flagged", ShieldCheck, "safe"],
  CAUTION: ["Caution", TriangleAlert, "caution"],
  AVOID: ["Avoid", OctagonX, "avoid"],
  UNKNOWN: ["Unknown", CircleHelp, "unknown"],
};

const RESULT_COPY = {
  SAFE: "No caution or avoid flag was found in this limited dataset. This does not confirm that the combination is safe.",
  CAUTION: "The prototype data includes one or more caution flags. Review the findings with a pharmacist or clinician.",
  AVOID: "The prototype data includes an avoid flag. Review the findings with a pharmacist or clinician; do not use this prototype to make treatment decisions.",
  UNKNOWN: "The available prototype data cannot confirm this combination. Review the findings with a pharmacist or clinician.",
};

const GROUP = {
  t1: "Pregnancy, first trimester",
  t2: "Pregnancy, second trimester",
  t3: "Pregnancy, third trimester",
  lactation: "Breastfeeding",
  kidney: "Kidney caution",
  liver: "Liver caution",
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

function DrugInput({ label, value, onChange, onRemove, required = false }) {
  const [hits, setHits] = useState([]);
  const [open, setOpen] = useState(false);
  const [searchState, setSearchState] = useState("idle");
  const [activeIndex, setActiveIndex] = useState(-1);
  const [selectedValue, setSelectedValue] = useState("");
  const inputId = useId();
  const listId = `${inputId}-suggestions`;
  const helpId = `${inputId}-help`;

  useEffect(() => {
    setHits([]);
    setActiveIndex(-1);
    const query = value.trim();
    if (!open || query.length < 2 || query === selectedValue) {
      setSearchState("idle");
      return undefined;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearchState("loading");
      fetch(`/api/drugs/search?q=${encodeURIComponent(query)}&include_external=false`, { signal: controller.signal })
        .then((response) => {
          if (!response.ok) throw new Error("Medicine search failed");
          return response.json();
        })
        .then((results) => {
          if (!Array.isArray(results)) throw new Error("Medicine search returned an invalid response");
          setHits(results);
          setSearchState(results.length > 0 ? "results" : "empty");
        })
        .catch((error) => {
          if (error.name !== "AbortError") setSearchState("error");
        });
    }, 180);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [value, open, selectedValue]);

  const selectMedicine = (medicine) => {
    setSelectedValue(medicine.name);
    onChange(medicine.name);
    setHits([]);
    setSearchState("idle");
    setActiveIndex(-1);
    setOpen(false);
  };

  const handleKeyDown = (event) => {
    if (event.key === "Escape") {
      setOpen(false);
      setActiveIndex(-1);
      return;
    }
    if (!hits.length) return;
    if (event.key === "ArrowDown") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index + 1) % hits.length);
    } else if (event.key === "ArrowUp") {
      event.preventDefault();
      setOpen(true);
      setActiveIndex((index) => (index <= 0 ? hits.length - 1 : index - 1));
    } else if (event.key === "Enter" && open && activeIndex >= 0) {
      event.preventDefault();
      selectMedicine(hits[activeIndex]);
    }
  };

  return (
    <div className="medicine-field">
      <div className="medicine-label-row">
        <label className="field-label" htmlFor={inputId}>
          {label}
          {required && <span className="required-label" aria-hidden="true">Required</span>}
        </label>
        {onRemove && (
          <button type="button" className="icon-button" aria-label={`Remove ${label}`} onClick={onRemove}>
            <X aria-hidden="true" size={16} />
          </button>
        )}
      </div>
      <div className="suggestion-anchor">
        <div className="medicine-input-wrap">
          <Search aria-hidden="true" className="medicine-search-icon" size={17} />
          <input
            id={inputId}
            className="field medicine-input"
            value={value}
            maxLength={2500}
            autoComplete="off"
            placeholder="Search a brand or active ingredient"
            aria-autocomplete="list"
            aria-controls={listId}
            aria-expanded={open && hits.length > 0}
            aria-activedescendant={open && activeIndex >= 0 ? `${listId}-option-${activeIndex}` : undefined}
            aria-describedby={helpId}
            aria-required={required}
            onChange={(event) => {
              setSelectedValue("");
              setActiveIndex(-1);
              onChange(event.target.value);
              setOpen(true);
            }}
            onKeyDown={handleKeyDown}
            onFocus={() => setOpen(true)}
            onBlur={() => { setOpen(false); setActiveIndex(-1); }}
          />
          {selectedValue === value && value && (
            <span className="selection-indicator" aria-hidden="true">
              <Check aria-hidden="true" size={15} />
            </span>
          )}
        </div>
        <p className="medicine-help" id={helpId}>
          Search by brand or active ingredient, then choose the strength and form that match the package.
        </p>
        {open && hits.length > 0 && (
          <div className="suggestion-panel">
            <p className="suggestion-heading">Medicine matches <span>Choose the exact product</span></p>
            <ul id={listId} className="suggestion-list" role="listbox" aria-label={`${label} matches`}>
              {hits.map((hit, index) => {
                const ingredients = hit.ingredients || [];
                const compositionUnverified = ingredients.some((ingredient) =>
                  ingredient.startsWith("unverified composition:")
                );
                const nameOnlyMatch = hit.match_type === "name_only";
                return (
                  <li
                    id={`${listId}-option-${index}`}
                    key={hit.id}
                    className={`suggestion-option ${activeIndex === index ? "is-active" : ""}`}
                    role="option"
                    aria-selected={activeIndex === index}
                    onMouseDown={(event) => event.preventDefault()}
                    onMouseEnter={() => setActiveIndex(index)}
                    onClick={() => selectMedicine(hit)}
                  >
                    <span className="suggestion-copy">
                      <strong>{hit.name}</strong>
                      <span>
                        {nameOnlyMatch
                          ? "Name match only — verify the exact product and ingredients"
                          : compositionUnverified
                          ? "Composition not verified"
                          : <><b>Active ingredients:</b> {ingredients.join(" + ") || "Not listed"}</>}
                      </span>
                    </span>
                    <span className="suggestion-action">
                      <Check aria-hidden="true" size={15} /> {nameOnlyMatch ? "Use name" : "Select"}
                    </span>
                  </li>
                );
              })}
            </ul>
          </div>
        )}
        {open && searchState === "loading" && (
          <p className="search-feedback" role="status"><Loader2 aria-hidden="true" size={15} /> Searching the medicine catalog…</p>
        )}
        {open && searchState === "empty" && (
          <p className="search-feedback" role="status">No catalog matches. You can enter the name and continue; an optional name lookup will run when you check the combination.</p>
        )}
        {open && searchState === "error" && (
          <p className="search-feedback search-feedback-error" role="alert">
            Catalog search is unavailable. You can still enter a name, but it may not be recognized.
          </p>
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
    ["pregnant", "Pregnancy"],
    ["breastfeeding", "Breastfeeding"],
  ];

  return (
    <div className="result-stack">
      <section className={`verdict-card verdict-${style}`} role="status">
        <div className="verdict-heading">
          <span className="verdict-icon"><Icon aria-hidden="true" size={25} /></span>
          <div>
            <p className="eyebrow">Prototype dataset result</p>
            <h2>{label}</h2>
          </div>
        </div>
        <p className="verdict-summary">
          {RESULT_COPY[data.verdict] || data.summary}
        </p>
        {data.external_matches?.length > 0 && (
          <div className="name-match-note" role="note">
            <Info aria-hidden="true" size={17} />
            <div>
              <p className="eyebrow">Name resolved using RxNorm</p>
              <ul>
                {data.external_matches.map((match, index) => (
                  <li key={`${match.input}-${index}`}>
                    <strong>{match.input}</strong> matched to <strong>{match.name}</strong>
                    {" · Active ingredients: "}{match.ingredients.join(" + ")}
                  </li>
                ))}
              </ul>
              <p>RxNorm provides U.S. medicine names, not safety rules. Confirm the product and ingredients against the package.</p>
            </div>
          </div>
        )}
        <p className="verdict-disclaimer"><Info aria-hidden="true" size={15} /> Interaction and patient-context data are incomplete and not clinically reviewed.</p>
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
            title="Repeated ingredients and medicine classes"
            description="Different products can contain the same ingredient. Review these flags with a pharmacist or clinician."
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
            title="Medicine-pair data"
            description="An unknown result means this pair is missing from the prototype dataset; it does not mean the combination is safe."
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
          title="Selected patient context"
          description="Flags for the selected age and details entered; these are not personalized safety advice."
        />
        <div className="status-list">
          {data.patient.map((p) => (
            <div className="status-row" key={p.group}>
              <span>{p.group === "age" ? `Age: ${p.age} ${p.age === 1 ? "year" : "years"}` : GROUP[p.group] || p.group}</span>
              <Badge level={p.status} />
            </div>
          ))}
        </div>
      </section>

      <section className="result-section">
        <SectionTitle
          icon={Users}
          title="Reference flags for pregnancy and breastfeeding"
          description="Shown for context only; these do not describe the selected patient."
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
    age: 30,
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
            <h2>Medicines &amp; patient context</h2>
            <p>Use the product name, strength and form shown on each package.</p>
          </div>

          <div className="form-content">
            <DrugInput label="Medicine to check" value={primary} onChange={setPrimary} required />
            <div className="medicine-group-heading">
              <div>
                <h3>Other medicines</h3>
                <p>Add at least one other medicine to include in the check.</p>
              </div>
              <span>Up to 10</span>
            </div>
            <div className="medicine-list">
              {others.map((o, i) => (
                <DrugInput
                  key={o.id}
                  label={`Co-medication ${i + 1}`}
                  value={o.name}
                  onChange={(name) => setOthers((list) => list.map((x) => (x.id === o.id ? { ...x, name } : x)))}
                  onRemove={others.length > 1 ? () => setOthers((list) => list.filter((x) => x.id !== o.id)) : undefined}
                />
              ))}
            </div>

            {others.length < 10 && (
              <button type="button" className="add-medicine-button" onClick={() => setOthers((list) => [...list, { id: Date.now(), name: "" }])}>
                <Plus aria-hidden="true" size={17} /> Add another co-medication
              </button>
            )}

            <fieldset className="context-fieldset">
              <legend>Patient context <span>Optional</span></legend>
              <p className="field-help">Select the patient's age and any relevant details to include matching dataset flags. This does not determine whether a medicine or dose is appropriate.</p>

              <div className="context-control">
                <label className="field-label" htmlFor="patient-age">Age (years)</label>
                <select
                  id="patient-age"
                  className="field"
                  value={patient.age}
                  aria-describedby="patient-age-help"
                  onChange={(event) => set("age", Number(event.target.value))}
                >
                  {Array.from({ length: 100 }, (_, index) => index + 1).map((age) => (
                    <option key={age} value={age}>{age} {age === 1 ? "year" : "years"}</option>
                  ))}
                </select>
                <p className="field-help" id="patient-age-help">
                  Age flags use broad data ranges (1, 2–12, 13–64, 65–100 years); they do not provide age-specific dosing advice.
                </p>
              </div>

              <div className="context-control">
                <label className="field-label" htmlFor="pregnancy">Pregnancy status</label>
                <select
                  id="pregnancy"
                  className="field"
                  value={patient.pregnancy}
                  aria-describedby="pregnancy-help"
                  onChange={(event) => set("pregnancy", event.target.value)}
                >
                  <option value="none">Not pregnant / not applicable</option>
                  <option value="t1">First trimester</option>
                  <option value="t2">Second trimester</option>
                  <option value="t3">Third trimester</option>
                  <option value="unsure">Pregnant — trimester unknown</option>
                </select>
                <p className="field-help" id="pregnancy-help">
                  If pregnant or possibly pregnant and unsure of the trimester, select the last option to show flags for all trimesters.
                </p>
              </div>

              <div className="checkbox-list">
                {[
                  ["breastfeeding", "Currently breastfeeding", "Include breastfeeding-related dataset flags."],
                  ["kidney_caution", "Kidney condition or reduced function", "Include kidney-related dataset flags."],
                  ["liver_caution", "Liver condition or reduced function", "Include liver-related dataset flags."],
                ].map(([key, text, description]) => (
                  <label className="checkbox-option" key={key}>
                    <input
                      type="checkbox"
                      aria-label={text}
                      aria-describedby={`${key}-help`}
                      checked={patient[key]}
                      onChange={(e) => set(key, e.target.checked)}
                    />
                    <span className="checkbox-copy">
                      <strong>{text}</strong>
                      <small id={`${key}-help`}>{description}</small>
                    </span>
                  </label>
                ))}
              </div>
            </fieldset>

            <p className="privacy-note"><Info aria-hidden="true" size={15} /> Entries are not saved by this demo.</p>
          </div>
        </section>

        <section className="results-panel">
          <div className="panel-heading result-panel-heading">
            <div>
              <p className="eyebrow">02 <span>/</span> Review</p>
              <h2>Combination overview</h2>
            </div>
            {ready && !current.data && !current.error && <span className="checking-label"><Loader2 aria-hidden="true" size={15} /> Updating</span>}
          </div>

          <main className="assessment-body" aria-live="polite">
            {!ready && (
              <div className="empty-state">
                <span className="empty-icon"><Pill aria-hidden="true" size={24} /></span>
                <h3>Your overview will appear here</h3>
                <p>Select a medicine and at least one co-medication. The overview will update automatically.</p>
              </div>
            )}
            {ready && !current.data && !current.error && (
              <div className="loading-state"><Loader2 aria-hidden="true" size={20} /> Updating the overview…</div>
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
