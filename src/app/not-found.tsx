import Link from "next/link";

export default function NotFound() {
  return (
    <div className="mx-auto max-w-xl space-y-5 py-16 text-center">
      <p className="text-xs font-medium uppercase tracking-[0.16em] text-muted">Oremus</p>
      <p className="text-sm font-medium tracking-widest text-muted">404</p>
      <h1 className="font-serif text-4xl font-normal text-ink">This page could not be found</h1>
      <p lang="la" className="font-serif italic text-muted">Non invenitur — return to prayer.</p>
      <nav className="flex flex-wrap justify-center gap-3 text-sm">
        {([["Today","/"],["Rosary","/rosary"],["Office","/office"],["Bible","/bible"],["Prayers","/prayers"]] as const).map(([label,href])=>(
          <Link key={href} href={href} className="min-h-[44px] rounded-md border border-hairline px-4 py-2.5 text-ink">{label}</Link>
        ))}
      </nav>
      <p className="text-sm text-muted">Tip: press Cmd+K to search prayers, feasts and Scripture.</p>
    </div>
  );
}
