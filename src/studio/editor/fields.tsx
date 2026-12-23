// Form controls for the editor.
import { useId, useState, type ReactNode } from "react";

const focus = "focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--act)]";
const box = `w-full rounded-lg border border-[var(--line)] bg-[var(--paper)] px-2.5 py-2 text-base text-[var(--ink)] lg:py-1.5 lg:text-[13px] placeholder:text-[var(--ink-3)] focus:border-[var(--act)] focus:outline-none focus:ring-2 focus:ring-[var(--act)]/25`;
export const button = `inline-flex min-h-11 lg:min-h-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg border border-[var(--line)] bg-[var(--paper)] px-3 py-1.5 text-[13px] font-semibold text-[var(--ink)] hover:border-[var(--act)] hover:bg-[var(--sunk)] ${focus} disabled:cursor-not-allowed disabled:opacity-40`;
export const primary = `inline-flex min-h-11 lg:min-h-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--strong)] px-3.5 py-2 text-[13px] font-bold text-white hover:bg-[var(--strong-2)] ${focus} disabled:cursor-not-allowed disabled:opacity-40`;
export const lime = `inline-flex min-h-11 lg:min-h-0 cursor-pointer items-center justify-center gap-1.5 whitespace-nowrap rounded-lg bg-[var(--accent)] px-3.5 py-2 text-[13px] font-bold text-[var(--on-accent)] hover:bg-[var(--accent-2)] ${focus} disabled:cursor-not-allowed disabled:opacity-40`;
export const iconButton = `inline-flex size-11 shrink-0 lg:size-8 cursor-pointer items-center justify-center rounded-lg text-[var(--ink-2)] hover:bg-[var(--sunk-2)] hover:text-[var(--ink)] ${focus} disabled:cursor-not-allowed disabled:opacity-30`;
export const tile = `cursor-pointer rounded-xl border border-[var(--line)] bg-[var(--paper)] text-left hover:border-[var(--act)] hover:bg-[var(--sunk)] ${focus}`;
export const note = "text-xs leading-relaxed text-[var(--ink-2)]";
export const warn = "text-xs leading-relaxed text-[var(--warn)]";

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-xs font-semibold text-[var(--ink-2)]">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export function Section({ title, open = true, children }: { title: string; open?: boolean; children: ReactNode }) {
  return (
    <details open={open} className="group border-t border-[var(--line)] py-3 first:border-t-0">
      <summary className={`flex min-h-10 cursor-pointer lg:min-h-0 list-none items-center justify-between rounded text-[13px] font-bold text-[var(--ink)] ${focus}`}>
        {title}
        <span aria-hidden className="text-[var(--ink-2)] transition-transform group-open:rotate-90">›</span>
      </summary>
      <div className="mt-3 space-y-3">{children}</div>
    </details>
  );
}

export function TextField({ label, value, onChange, rows, placeholder }: { label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string }) {
  return (
    <Field label={label}>
      {(id) =>
        rows ? (
          <textarea id={id} rows={rows} className={box} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        ) : (
          <input id={id} className={box} value={value} placeholder={placeholder} onChange={(e) => onChange(e.target.value)} />
        )
      }
    </Field>
  );
}

// Half-typed numbers ("-", "1.") stay in the box; only values in range reach
// the storyboard.
export function NumberField({ label, value, onChange, min, max, step = 1 }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number }) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && (draft.trim() === "" || !(Number(draft) >= min && Number(draft) <= max));
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id} type="number" inputMode="decimal" className={box + (invalid ? " !border-[#E5383B]" : "")} aria-invalid={invalid} title={`${min} to ${max}`} min={min} max={max} step={step}
          value={draft ?? Math.round(value * 1000) / 1000}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            setDraft(e.target.value);
            const n = Number(e.target.value);
            if (e.target.value.trim() !== "" && n >= min && n <= max) onChange(n);
          }}
        />
      )}
    </Field>
  );
}

export function SliderField({ label, value, onChange, min, max, step, show }: { label: string; value: number; onChange: (v: number) => void; min: number; max: number; step: number; show?: (v: number) => string }) {
  return (
    <Field label={`${label}${show ? `: ${show(value)}` : ""}`}>
      {(id) => <input id={id} type="range" className="h-9 w-full cursor-pointer accent-[var(--act-ink)] lg:h-auto" min={min} max={max} step={step} value={value} onChange={(e) => onChange(Number(e.target.value))} />}
    </Field>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <Field label={label}>
      {(id) => (
        <select id={id} className={box} value={value} onChange={(e) => onChange(e.target.value as T)}>
          {options.map(([v, name]) => (
            <option key={v} value={v}>
              {name}
            </option>
          ))}
        </select>
      )}
    </Field>
  );
}

// A row of choices, for short lists that are worth seeing at once.
export function ChoiceField<T extends string>({ label, value, options, onChange }: { label: string; value: T; options: readonly (readonly [T, ReactNode])[]; onChange: (v: T) => void }) {
  return (
    <div role="group" aria-label={label}>
      <div className="mb-1 text-xs font-semibold text-[var(--ink-2)]">{label}</div>
      <div className="flex flex-wrap gap-1.5 lg:gap-1">
        {options.map(([v, name]) => (
          <button key={v} type="button" aria-pressed={v === value} onClick={() => onChange(v)}
            className={`min-h-10 cursor-pointer rounded-lg border px-3 py-1 text-[13px] lg:min-h-0 lg:px-2.5 lg:text-xs font-semibold ${focus} ${v === value ? "border-[var(--strong)] bg-[var(--strong)] text-white" : "border-[var(--line)] bg-[var(--paper)] text-[var(--ink)] hover:bg-[var(--sunk)]"}`}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

// "Theme" keeps the colour following the episode's theme.
export function ColorField({ label, value, onChange, fallback = "#F0BE4E" }: { label: string; value: string | undefined; onChange: (v: string | undefined) => void; fallback?: string }) {
  const hex = value ?? fallback;
  const six = /^#[0-9a-f]{3}$/i.test(hex) ? "#" + [...hex.slice(1)].map((c) => c + c).join("") : hex.slice(0, 7);
  return (
    <Field label={label}>
      {(id) => (
        <div className="flex items-center gap-2">
          <input id={id} type="color" className="h-11 w-14 shrink-0 lg:h-8 lg:w-12 cursor-pointer rounded-lg border border-[var(--line)] bg-[var(--paper)] p-1" value={six} onChange={(e) => onChange(e.target.value)} />
          {value === undefined ? <span className={note}>Theme</span> : (
            <button type="button" className="cursor-pointer text-xs font-semibold text-[var(--act-ink)] underline" onClick={() => onChange(undefined)}>Use theme</button>
          )}
        </div>
      )}
    </Field>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-10 cursor-pointer items-center gap-2 text-[13px] lg:min-h-0 text-[var(--ink)]">
      <input type="checkbox" className="size-5 lg:size-4 accent-[var(--act-ink)]" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function FileButton({ label, accept, onFiles, multiple, className = button, children }: { label: string; accept: string; onFiles: (f: File[]) => void; multiple?: boolean; className?: string; children: ReactNode }) {
  return (
    <label className={className + " relative focus-within:outline-2 focus-within:outline-[var(--act)]"}>
      {children}
      <input
        type="file" className="sr-only" aria-label={label} accept={accept} multiple={multiple}
        onChange={(e) => {
          const files = [...(e.target.files ?? [])];
          e.target.value = ""; // the same file can be chosen again
          if (files.length) onFiles(files);
        }}
      />
    </label>
  );
}

// Edits a list as plain text. Half-typed text (a trailing comma, an empty
// line) stays in the box without reaching the storyboard, until the storyboard
// itself changes from somewhere else. `onChange` returns the list it took, or
// null to refuse it.
export function ListField({ label, separator, value, onChange, placeholder }: { label: string; separator: string; value: string[]; onChange: (v: string[]) => (string | number)[] | null; placeholder?: string }) {
  const stored = value.join(separator);
  const [draft, setDraft] = useState({ text: stored, base: stored });
  const shown = draft.base === stored ? draft.text : stored;
  return (
    <TextField
      label={label} rows={separator === "\n" ? 3 : 1} value={shown} placeholder={placeholder}
      onChange={(text) => {
        const list = text.split(separator === "\n" ? "\n" : ",").map((x) => x.trim()).filter(Boolean);
        setDraft({ text, base: onChange(list)?.join(separator) ?? stored });
      }}
    />
  );
}
