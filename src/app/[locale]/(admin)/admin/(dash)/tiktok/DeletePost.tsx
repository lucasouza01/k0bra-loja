"use client";

/** "Apagar": removes the post (and its photos) for good, after one confirmation. */
export function DeletePost({ action, className }: { action: () => Promise<void>; className?: string }) {
  return (
    <form
      action={action}
      onSubmit={(e) => {
        if (!window.confirm("Apagar este post?")) e.preventDefault();
      }}
    >
      <button type="submit" className={className}>
        Apagar
      </button>
    </form>
  );
}
