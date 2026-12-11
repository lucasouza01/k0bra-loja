"use client";

import { useState } from "react";

/**
 * One or more product names for a review. Every box is submitted as
 * `name` (read with formData.getAll). Suggestions come from a <datalist>
 * rendered once on the page (`listId`).
 */
export function ProductNamesField({
  name = "productName",
  defaultValues = [],
  listId,
  className,
}: {
  name?: string;
  defaultValues?: string[];
  listId: string;
  className: string;
}) {
  const [rows, setRows] = useState(() =>
    (defaultValues.length ? defaultValues : [""]).map((v, i) => ({ id: i, v })),
  );
  const [next, setNext] = useState(rows.length);

  return (
    <div className="flex flex-col gap-2">
      {rows.map((r, i) => (
        <div key={r.id} className="flex items-center gap-2">
          <input
            name={name}
            list={listId}
            defaultValue={r.v}
            placeholder={i === 0 ? "Napoli 98/99" : "Outro produto"}
            aria-label={`Produto ${i + 1}`}
            autoComplete="off"
            className={className}
          />
          {rows.length > 1 && (
            <button
              type="button"
              onClick={() => setRows((rs) => rs.filter((x) => x.id !== r.id))}
              aria-label={`Tirar produto ${i + 1}`}
              className="h-9 w-9 shrink-0 rounded-md border border-line text-faint hover:bg-cloud hover:text-ink"
            >
              ×
            </button>
          )}
        </div>
      ))}
      {rows.length < 8 && (
        <button
          type="button"
          onClick={() => {
            setRows((rs) => [...rs, { id: next, v: "" }]);
            setNext((n) => n + 1);
          }}
          className="self-start font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--accent)] hover:underline"
        >
          + Produto
        </button>
      )}
    </div>
  );
}
