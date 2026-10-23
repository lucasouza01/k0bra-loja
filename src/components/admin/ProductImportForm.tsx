"use client";

import { useActionState } from "react";
import {
  importProductsAction,
  type ImportState,
} from "@/app/[locale]/(admin)/admin/(dash)/products/actions";

const field =
  "border border-line-strong bg-card px-3 py-2 text-sm text-ink focus:outline-none focus-visible:outline-2 focus-visible:outline-ink";

export function ProductImportForm() {
  const [state, action, pending] = useActionState<ImportState, FormData>(importProductsAction, {
    error: null,
    imported: 0,
    errors: [],
  });

  return (
    <form action={action} className="grid gap-5">
      <label className="flex flex-col gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">CSV file</span>
        <input type="file" name="file" accept=".csv,text/csv" className={field} />
      </label>

      <div className="flex items-center gap-3">
        <span className="h-px flex-1 bg-line" />
        <span className="font-mono text-[10px] uppercase tracking-[0.14em] text-faint">or paste</span>
        <span className="h-px flex-1 bg-line" />
      </div>

      <label className="flex flex-col gap-2">
        <span className="font-mono text-[11px] uppercase tracking-[0.12em] text-mute">Paste CSV</span>
        <textarea name="csv" rows={6} placeholder="slug,title,team,category,..." className={`${field} font-mono text-[12px]`} />
      </label>

      <label className="flex items-start gap-2 border border-dashed border-line-strong bg-cloud p-3 text-sm text-ink">
        <input type="checkbox" name="replace" className="mt-0.5 accent-ink" />
        <span>
          <span className="font-semibold">Replace the whole catalog</span> — delete all current products first, then
          import. Use this to swap the demo jerseys for your own. Orders are kept. This cannot be undone.
        </span>
      </label>

      <button
        type="submit"
        disabled={pending}
        className="flex h-11 w-fit items-center bg-ink px-6 font-mono text-[11px] uppercase tracking-[0.14em] text-on-ink transition-colors hover:opacity-90 disabled:opacity-50"
      >
        {pending ? "Importing…" : "Import products"}
      </button>

      {state.error && (
        <p className="font-mono text-[12px] text-[#b4231f]">{state.error}</p>
      )}

      {!state.error && (state.imported > 0 || state.errors.length > 0) && (
        <div className="border border-line bg-cloud p-4">
          <p className="text-sm text-ink">
            Imported <span className="font-mono font-semibold">{state.imported}</span> products
            {state.errors.length > 0 ? ` · ${state.errors.length} skipped` : ""}.
          </p>
          {state.errors.length > 0 && (
            <ul className="mt-2 space-y-1 font-mono text-[11px] text-mute">
              {state.errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
        </div>
      )}
    </form>
  );
}
