// Small form controls for the studio's editor panel.
import { useId, useState, type ReactNode } from "react";

const box =
  "w-full rounded-md border border-slate-700 bg-slate-900 px-2.5 py-1.5 text-sm text-slate-100 placeholder:text-slate-500 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500";
export const button =
  "inline-flex items-center justify-center gap-1.5 rounded-md border border-slate-700 bg-slate-800 px-3 py-1.5 text-sm font-medium text-slate-100 hover:bg-slate-700 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-40";
export const iconButton =
  "inline-flex size-8 items-center justify-center rounded-md text-slate-400 hover:bg-slate-700 hover:text-slate-100 focus-visible:outline-2 focus-visible:outline-amber-500 disabled:cursor-not-allowed disabled:opacity-30";

function Field({ label, children }: { label: string; children: (id: string) => ReactNode }) {
  const id = useId();
  return (
    <div className="min-w-0 flex-1">
      <label htmlFor={id} className="mb-1 block text-xs font-medium text-slate-400">
        {label}
      </label>
      {children(id)}
    </div>
  );
}

export function TextField({ label, value, onChange, rows, placeholder }: {
  label: string; value: string; onChange: (v: string) => void; rows?: number; placeholder?: string;
}) {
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

// Text typed by the user is kept while it is not yet a valid number ("-", "1."),
// and only values inside the range reach the storyboard.
export function NumberField({ label, value, onChange, min, max, step = 1 }: {
  label: string; value: number; onChange: (v: number) => void; min: number; max: number; step?: number;
}) {
  const [draft, setDraft] = useState<string | null>(null);
  const invalid = draft !== null && (draft.trim() === "" || !(Number(draft) >= min && Number(draft) <= max));
  return (
    <Field label={label}>
      {(id) => (
        <input
          id={id}
          type="number"
          inputMode="decimal"
          className={box + (invalid ? " !border-red-500" : "")}
          aria-invalid={invalid}
          title={`${min} to ${max}`}
          min={min}
          max={max}
          step={step}
          value={draft ?? value}
          onBlur={() => setDraft(null)}
          onChange={(e) => {
            const text = e.target.value;
            setDraft(text);
            const n = Number(text);
            if (text.trim() !== "" && n >= min && n <= max) onChange(n);
          }}
        />
      )}
    </Field>
  );
}

export function SelectField<T extends string>({ label, value, options, onChange }: {
  label: string; value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void;
}) {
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

export function ColorField({ label, value, onChange }: { label: string; value: string; onChange: (v: string) => void }) {
  // The native picker only understands #rrggbb.
  const six = /^#[0-9a-f]{3}$/i.test(value) ? "#" + [...value.slice(1)].map((c) => c + c).join("") : value.slice(0, 7);
  return (
    <div className="w-12 shrink-0">
      <Field label={label}>
        {(id) => (
          <input id={id} type="color" className="h-[34px] w-full cursor-pointer rounded-md border border-slate-700 bg-slate-900 p-1" value={six} onChange={(e) => onChange(e.target.value)} />
        )}
      </Field>
    </div>
  );
}

export function CheckField({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex cursor-pointer items-center gap-2 text-sm text-slate-200">
      <input type="checkbox" className="size-4 accent-amber-500" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      {label}
    </label>
  );
}

export function FileButton({ label, accept, onFile, children }: { label: string; accept: string; onFile: (f: File) => void; children: ReactNode }) {
  return (
    <label className={button + " cursor-pointer focus-within:outline-2 focus-within:outline-amber-500"}>
      {children}
      <input
        type="file"
        className="sr-only"
        aria-label={label}
        accept={accept}
        onChange={(e) => {
          const f = e.target.files?.[0];
          if (f) onFile(f);
          e.target.value = ""; // the same file can be chosen again
        }}
      />
    </label>
  );
}
