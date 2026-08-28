import { PERSONAS } from "../../data/personas";
import { useDispatch, useStore } from "../../store/StoreProvider";
import type { PersonaId } from "../../store/actions";
import type { DisplayMode, TremorLevel } from "../../types";

const numberFields = [
  ["maxGripTorqueNm", "Grip limit", "Nm", 0.2, 4, 0.1],
  ["maxGraspSpanMm", "Maximum grasp span", "mm", 20, 140, 1],
  ["maxLiftWeightG", "Lifting limit", "g", 100, 8000, 50],
  ["minTextContrastRatio", "Minimum text contrast", ":1", 1, 15, 0.5],
] as const;

const displayOptions: {
  key: keyof DisplayMode;
  label: string;
  values: readonly string[];
}[] = [
  { key: "textScale", label: "Text size", values: ["1", "1.25", "1.5", "2"] },
  { key: "contrast", label: "Contrast", values: ["standard", "high", "inverted"] },
  { key: "density", label: "Spacing", values: ["comfortable", "spacious"] },
  { key: "motion", label: "Motion", values: ["full", "reduced"] },
  { key: "imagery", label: "Product pictures", values: ["shown", "hidden"] },
];

function readable(value: string): string {
  return value.replaceAll("-", " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export function ProfileView() {
  const profile = useStore((s) => s.profile);
  const mode = useStore((s) => s.displayMode);
  const dispatch = useDispatch();

  const setCapability = (key: keyof typeof profile.capabilities, value: unknown) =>
    dispatch({ type: "UPDATE_PROFILE", patch: { capabilities: { [key]: value } }, actor: "human" });

  return (
    <section aria-labelledby="profile-heading">
      <h1 id="profile-heading">Shopper profile</h1>
      <p className="intro">Every product recommendation is checked against this profile. You can change it at any time.</p>

      <section className="profile-section" aria-labelledby="persona-heading">
        <h2 id="persona-heading">Choose a starting profile</h2>
        <div className="persona-grid">
          {Object.values(PERSONAS).map((persona) => (
            <label key={persona.id} className={`persona-card${profile.id === persona.id ? " selected" : ""}`}>
              <input
                type="radio"
                name="persona"
                checked={profile.id === persona.id}
                onChange={() => dispatch({ type: "SELECT_PERSONA", personaId: persona.id as PersonaId, actor: "human" })}
              />
              <span><strong>{persona.label}</strong><small>{persona.id === "ren" ? "Grip and lifting support" : persona.id === "devi" ? "One-handed shopping support" : "Low-vision and screen-reader support"}</small></span>
            </label>
          ))}
        </div>
      </section>

      <section className="profile-section" aria-labelledby="capability-heading">
        <h2 id="capability-heading">Capabilities and preferences</h2>
        <div className="control-grid">
          {numberFields.map(([key, label, unit, min, max, step]) => {
            const value = profile.capabilities[key];
            const numeric = typeof value === "number" ? value : min;
            return (
              <label key={key} className="field-card">
                <span className="field-label">{label}</span>
                <span className="field-value">{value === null ? "Not set" : `${value} ${unit}`}</span>
                <input type="range" min={min} max={max} step={step} value={numeric} onChange={(e) => setCapability(key, Number(e.target.value))} aria-label={label} />
                {value === null && <button type="button" className="text-button" onClick={() => setCapability(key, numeric)}>Set to {numeric} {unit}</button>}
              </label>
            );
          })}
          <label className="field-card"><span className="field-label">One-handed shopping</span><input type="checkbox" checked={profile.capabilities.oneHandedOnly} onChange={(e) => setCapability("oneHandedOnly", e.target.checked)} /> I use one hand</label>
          <label className="field-card"><span className="field-label">Tactile markings</span><input type="checkbox" checked={profile.capabilities.needsTactileMarkings} onChange={(e) => setCapability("needsTactileMarkings", e.target.checked)} /> I need tactile cues</label>
          <label className="field-card"><span className="field-label">Screen reader</span><input type="checkbox" checked={profile.capabilities.usesScreenReader} onChange={(e) => setCapability("usesScreenReader", e.target.checked)} /> I use a screen reader</label>
          <label className="field-card"><span className="field-label">Tremor level</span><select value={profile.capabilities.tremor} onChange={(e) => setCapability("tremor", e.target.value as TremorLevel)}>{(["none", "mild", "moderate", "severe"] as const).map((level) => <option key={level} value={level}>{readable(level)}</option>)}</select></label>
        </div>
        <label className="wide-field">Budget ceiling (£)<input type="number" min="0" step="1" value={profile.preferences.budgetCeiling ?? ""} placeholder="No limit" onChange={(e) => dispatch({ type: "UPDATE_PROFILE", patch: { preferences: { budgetCeiling: e.target.value === "" ? null : Number(e.target.value) } }, actor: "human" })} /></label>
      </section>

      <section className="profile-section" aria-labelledby="display-heading">
        <h2 id="display-heading">Display controls</h2>
        <div className="control-grid display-controls">
          {displayOptions.map(({ key, label, values }) => (
            <label key={key} className="wide-field">{label}<select value={String(mode[key])} onChange={(e) => {
              const raw = e.target.value;
              const value = key === "textScale" ? Number(raw) as DisplayMode["textScale"] : raw as DisplayMode[typeof key];
              dispatch({ type: "SET_DISPLAY_MODE", patch: { [key]: value }, actor: "human" });
            }}>{values.map((value) => <option key={value} value={value}>{readable(value)}</option>)}</select></label>
          ))}
        </div>
      </section>
    </section>
  );
}
