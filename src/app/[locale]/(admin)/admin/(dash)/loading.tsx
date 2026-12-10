/**
 * Shown at once on every admin navigation while the server renders the page
 * (admin pages are dynamic): the click answers immediately instead of the old
 * page sitting frozen.
 */
export default function AdminLoading() {
  return (
    <div className="flex animate-pulse flex-col gap-6 motion-reduce:animate-none" aria-busy="true" aria-label="A carregar">
      <div className="flex flex-col gap-2">
        <div className="h-3 w-40 rounded bg-cloud" />
        <div className="h-7 w-56 rounded bg-cloud" />
      </div>
      <div className="h-10 w-72 rounded-xl bg-cloud" />
      <div className="grid gap-4 xl:grid-cols-2">
        <div className="h-64 rounded-2xl bg-cloud" />
        <div className="h-64 rounded-2xl bg-cloud" />
      </div>
      <div className="h-40 rounded-2xl bg-cloud" />
    </div>
  );
}
