import { useEffect, useState } from "react";
import { ShieldCheck, TriangleAlert, OctagonX, CircleHelp, Plus, X, Loader2 } from "lucide-react";

const LEVEL = {
  SAFE: ["No problem found", ShieldCheck, "bg-green-100 text-green-900 border-green-700"],
  CAUTION: ["Caution", TriangleAlert, "bg-amber-100 text-amber-900 border-amber-600"],
  AVOID: ["Avoid", OctagonX, "bg-red-100 text-red-900 border-red-700"],
  UNKNOWN: ["Unknown", CircleHelp, "bg-slate-200 text-slate-800 border-slate-500"],
};
const GROUP = { infant:"Infant", child:"Child", adult:"Adult", elderly:"Senior", t1:"Pregnancy, 1st trimester",
  t2:"Pregnancy, 2nd trimester", t3:"Pregnancy, 3rd trimester", lactation:"Breastfeeding", kidney:"Kidney caution",
  liver:"Liver caution", infants:"Infants", children:"Children", pregnant:"Pregnant women", breastfeeding:"Breastfeeding" };

function Badge({ level }) {
  const [label, Icon, style] = LEVEL[level];
  return <span className={`inline-flex items-center gap-1 rounded border px-2 py-0.5 text-sm ${style}`}><Icon size={14} />{label}</span>;
}

function DrugInput({ label, value, onChange, onRemove }) {
  const [hits, setHits] = useState([]);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    setHits([]);
    if (value.trim().length < 2) return;
    const ctl = new AbortController();
    fetch(`/api/drugs/search?q=${encodeURIComponent(value)}`, { signal: ctl.signal })
      .then((r) => (r.ok ? r.json() : [])).then(setHits).catch(() => {});
    return () => ctl.abort();
  }, [value]);
  return (
    <div className="relative">
      <label className="text-sm">{label}
        <div className="mt-1 flex gap-2">
          <input className="field" value={value} maxLength={80} autoComplete="off" placeholder="Brand or generic name"
            onChange={(e) => { onChange(e.target.value); setOpen(true); }}
            onFocus={() => setOpen(true)} onBlur={() => setOpen(false)} />
          {onRemove && <button type="button" aria-label={`Remove ${label}`} onClick={onRemove}><X /></button>}
        </div>
      </label>
      {open && hits.length > 0 && (
        <ul className="absolute z-20 mt-1 w-full rounded border border-teal-800 bg-white">
          {hits.map((h) => (
            <li key={h.id}>
              <button type="button" className="w-full px-3 py-2 text-left hover:bg-teal-50 focus:bg-teal-50"
                onMouseDown={(e) => e.preventDefault()} onClick={() => { onChange(h.name); setOpen(false); }}>
                <b>{h.name}</b> <span className="text-sm text-slate-600">{h.ingredients.join(" + ")}</span>
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function Timeline({ rule }) {
  const [time, setTime] = useState("07:00");
  const [h, m] = (time || "07:00").split(":").map(Number);
  const at = h + m / 60;
  const wrap = (x) => (x + 24) % 24;
  const clock = (x) => { const t = Math.round(wrap(x) * 60) % 1440; return `${String(Math.floor(t / 60)).padStart(2, "0")}:${String(t % 60).padStart(2, "0")}`; };
  const start = wrap(at - rule.hours_before), length = rule.hours_before + rule.hours_after;
  const parts = [[start, Math.min(length, 24 - start)], [0, Math.max(0, start + length - 24)]];
  return (
    <div className="mb-5">
      <p>{rule.text}</p>
      <label className="my-2 flex items-center gap-2 text-sm">I take {rule.other} at
        <input type="time" className="field !w-auto" value={time} onChange={(e) => setTime(e.target.value)} />
      </label>
      <div className="relative h-8 overflow-hidden rounded bg-teal-100" role="img"
        aria-label={`Do not take ${rule.drug} between ${clock(start)} and ${clock(at + rule.hours_after)}`}>
        {parts.map(([left, width], i) => <div key={i} className="absolute h-full bg-amber-400" style={{ left: `${(left / 24) * 100}%`, width: `${(width / 24) * 100}%` }} />)}
        <div className="absolute h-full w-1 bg-teal-950" style={{ left: `${(at / 24) * 100}%` }} />
      </div>
      <div className="flex justify-between text-xs"><span>00:00</span><span>06:00</span><span>12:00</span><span>18:00</span><span>24:00</span></div>
      <p className="mt-1 text-sm">Keep {rule.drug} out of the amber window: {clock(start)} to {clock(at + rule.hours_after)}. The dark line is {rule.other}.</p>
    </div>
  );
}

function Result({ data }) {
  const [label, Icon, style] = LEVEL[data.verdict];
  return (
    <div className="space-y-6">
      <div className={`rounded-lg border-2 p-5 ${style}`}>
        <p className="flex items-center gap-3 text-3xl font-bold"><Icon size={36} />{label}</p>
        <p className="mt-2">{data.summary}</p>
      </div>
      {data.unresolved.map((u) => (
        <p key={u.input} role="alert">“{u.input}” was not recognised, so it was not checked.
          {u.suggestions.length > 0 && ` Similar names: ${u.suggestions.join(", ")}. Check the pack, then select the right one.`}</p>
      ))}
      {data.duplicates.map((d, i) => (
        <p key={i} className="flex gap-2"><Badge level={d.severity} /> Duplicate {d.type}: {d.value} is in both {d.inputs.join(" and ")}.</p>
      ))}
      {data.spacing.length > 0 && <section><h2>Spacing over 24 hours</h2>
        {data.spacing.map((r) => <Timeline key={r.drug + r.other} rule={r} />)}
        <p className="text-sm">Each bar covers one pair and one dose. Check repeat doses with your pharmacist.</p></section>}
      {data.interactions.length > 0 && <section><h2>Interactions</h2>
        {data.interactions.map((r) => (
          <div key={r.a + r.b} className="border-t border-slate-300 py-2">
            <Badge level={r.severity} /> <b>{r.a} + {r.b}</b><p>{r.message}</p>
            {r.source && <p className="break-all text-xs text-slate-600">Source (unreviewed): {r.source.startsWith("https://") ? <a className="underline" href={r.source} target="_blank" rel="noreferrer">{r.source}</a> : r.source}, {r.as_of_date}</p>}
          </div>))}</section>}
      <section><h2>This patient</h2>
        {data.patient.map((p) => <p key={p.group} className="flex justify-between py-1">{GROUP[p.group]}<Badge level={p.status} /></p>)}</section>
      <section><h2>Who can take these ingredients</h2>
        <p className="mb-1 text-sm">Each group on its own, before counting interactions.</p>
        {Object.entries(data.who_can_consume).map(([g, v]) => <p key={g} className="flex justify-between py-1">{GROUP[g]}<Badge level={v} /></p>)}</section>
      <section><h2>Food guidance</h2>
        {Object.entries(data.food_guidance).map(([k, v]) => <p key={k}><b>{k}:</b> {v}</p>)}</section>
      <section><h2>Questions to ask your doctor or pharmacist</h2>
        <ul className="list-disc pl-5">{data.questions.map((q) => <li key={q}>{q}</li>)}</ul></section>
      <p className="text-sm">Ingredients checked: {data.normalized_ingredients_checked.join(", ") || "none"}</p>
    </div>
  );
}

export default function App() {
  const [primary, setPrimary] = useState("");
  const [others, setOthers] = useState([{ id: 1, name: "" }]);
  const [patient, setPatient] = useState({ age_group: "adult", pregnancy: "none", breastfeeding: false, kidney_caution: false, liver_caution: false });
  const co = others.map((o) => o.name.trim()).filter(Boolean);
  const ready = primary.trim() && co.length;
  const body = ready ? JSON.stringify({ primary: primary.trim(), co_medications: co, patient }) : "";
  // Results are tied to the exact request, so an old verdict is never shown for new input.
  const [reply, setReply] = useState({});
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    setReply({});
    if (!body) return;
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
    <div className="mx-auto max-w-5xl p-4">
      <p role="note" className="mb-4 rounded border border-amber-600 bg-amber-50 p-3 text-sm">
        Not medical advice or a diagnosis. The data has not been reviewed by a clinician and doses are not checked. In an emergency, get medical help now.</p>
      <h1 className="mb-5 text-3xl font-bold text-teal-900">MedPair SafeCheck</h1>
      <div className="grid items-start gap-8 md:grid-cols-[2fr_3fr]">
        <div className="space-y-4">
          <DrugInput label="Primary medicine" value={primary} onChange={setPrimary} />
          {others.map((o, i) => (
            <DrugInput key={o.id} label={`Other medicine ${i + 1}`} value={o.name}
              onChange={(name) => setOthers((list) => list.map((x) => (x.id === o.id ? { ...x, name } : x)))}
              onRemove={others.length > 1 ? () => setOthers((list) => list.filter((x) => x.id !== o.id)) : undefined} />))}
          {others.length < 10 && <button type="button" className="flex items-center gap-1 text-teal-800 underline"
            onClick={() => setOthers((l) => [...l, { id: Date.now(), name: "" }])}><Plus size={16} />Add medicine</button>}
          <fieldset><legend className="font-bold">Age group</legend>
            <div className="mt-1 grid grid-cols-4 gap-1">{["infant", "child", "adult", "elderly"].map((a) => (
              <button type="button" key={a} aria-pressed={patient.age_group === a} onClick={() => set("age_group", a)}
                className={`rounded border border-teal-800 py-2 ${patient.age_group === a ? "bg-teal-800 text-white" : "bg-white"}`}>{GROUP[a]}</button>))}</div></fieldset>
          <label className="block text-sm">Pregnancy
            <select className="field mt-1" value={patient.pregnancy} onChange={(e) => set("pregnancy", e.target.value)}>
              <option value="none">Not pregnant</option><option value="t1">1st trimester</option><option value="t2">2nd trimester</option>
              <option value="t3">3rd trimester</option><option value="unsure">Unsure</option></select></label>
          {[["breastfeeding", "Breastfeeding"], ["kidney_caution", "Kidney caution"], ["liver_caution", "Liver caution"]].map(([k, text]) => (
            <label key={k} className="flex gap-2"><input type="checkbox" checked={patient[k]} onChange={(e) => set(k, e.target.checked)} />{text}</label>))}
        </div>
        <main aria-live="polite">
          {!ready && <p>Enter a primary medicine and at least one other medicine to check them.</p>}
          {ready && !current.data && !current.error && <p className="flex gap-2"><Loader2 className="animate-spin" />Checking…</p>}
          {current.error && <div role="alert"><p>The check did not run. Make sure the backend server is running on port 8000.</p>
            <button type="button" className="mt-2 underline" onClick={() => setRetry((n) => n + 1)}>Check again</button></div>}
          {current.data && <Result key={body} data={current.data} />}
        </main>
      </div>
    </div>
  );
}
