import { prisma } from "@/lib/db";

export async function VehicleSearchForm({ compact = false }: { compact?: boolean }) {
  const makes = await prisma.vehicleMake.findMany({
    where: { active: true, kind: "car" },
    orderBy: { sortOrder: "asc" },
    select: { id: true, name: true, slug: true, models: { where: { active: true }, orderBy: { name: "asc" }, select: { id: true, name: true, slug: true } } },
  });

  return (
    <form action="/spare-parts" method="GET" className={compact ? "grid grid-cols-2 gap-2 sm:grid-cols-5" : "grid grid-cols-2 gap-2.5 sm:grid-cols-5"} data-vehicle-search>
      <select className="input" name="make" aria-label="Vehicle make" defaultValue="">
        <option value="">Make</option>
        {makes.map((m) => (
          <option key={m.id} value={m.slug}>{m.name}</option>
        ))}
      </select>
      <select className="input" name="model" aria-label="Vehicle model" defaultValue="">
        <option value="">Model</option>
        {makes.map((m) => (
          <optgroup key={m.id} label={m.name}>
            {m.models.map((md) => (
              <option key={md.id} value={md.slug}>{md.name}</option>
            ))}
          </optgroup>
        ))}
      </select>
      <input className="input" type="number" min="1950" max={new Date().getFullYear() + 2} name="year" placeholder="Year" aria-label="Year" />
      <input className="input" type="text" name="q" placeholder="Part name / OEM no." aria-label="Part or part number" />
      <button type="submit" className="btn-primary col-span-2 sm:col-span-1">
        Find parts
      </button>
      <script
        dangerouslySetInnerHTML={{
          __html: `document.currentScript.parentElement.addEventListener('submit',function(){var f=this;var make=f.make.value;if(make){/* keep as query params */}});`,
        }}
      />
    </form>
  );
}
