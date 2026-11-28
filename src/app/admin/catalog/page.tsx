import type { Metadata } from "next";
import { requirePage } from "@/lib/server/current";
import { C } from "@/lib/server/db";
import AdminShell from "../AdminShell";
import AdminForm from "../AdminForm";

export const metadata: Metadata = { title: "Careers and cities", robots: { index: false, follow: false } };
export const dynamic = "force-dynamic";

export default async function AdminCatalog() {
  const { actor } = await requirePage({ admin: "catalog:manage", next: "/admin/catalog" });
  const rows = await (await C.catalog()).find({}).sort({ kind: 1, name: 1 }).limit(1000).toArray();
  const cities = rows.filter((r) => r.kind === "city");
  const careers = rows.filter((r) => r.kind === "career");
  const toggle = (r: (typeof rows)[number]) => (
    <AdminForm path="/admin/catalog" submitLabel={r.active ? "Switch off" : "Switch on"} extra={{ kind: r.kind, name: r.name, active: !r.active }} />
  );
  return (
    <AdminShell actor={actor} current="/admin/catalog">
      <h1>Careers and cities</h1>
      <p className="muted">Active cities appear in search, in the listing editor and in organisation sign-up. Until you add a city, Lagos and Abuja are used. Careers are suggestions in the listing editor.</p>
      <section aria-labelledby="c-h" className="stack">
        <h2 id="c-h">Cities</h2>
        {cities.length === 0 ? <p>Using the defaults (Lagos, Abuja).</p> : (
          <div className="table-wrap"><table><thead><tr><th scope="col">City</th><th scope="col">Slug</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
            <tbody>{cities.map((r) => <tr key={r._id}><td>{r.name}</td><td><code>{r.slug}</code></td><td>{r.active ? "On" : "Off"}</td><td>{toggle(r)}</td></tr>)}</tbody></table></div>
        )}
      </section>
      <section aria-labelledby="k-h" className="stack">
        <h2 id="k-h">Careers</h2>
        <div className="table-wrap"><table><thead><tr><th scope="col">Career</th><th scope="col">Status</th><th scope="col"><span className="sr-only">Action</span></th></tr></thead>
          <tbody>{careers.map((r) => <tr key={r._id}><td>{r.name}</td><td>{r.active ? "On" : "Off"}</td><td>{toggle(r)}</td></tr>)}</tbody></table></div>
      </section>
      <section className="card stack" aria-labelledby="a-h">
        <h2 id="a-h" style={{ fontSize: "1.15rem" }}>Add</h2>
        <AdminForm path="/admin/catalog" submitLabel="Add" extra={{ active: true }} fields={[
          { name: "kind", label: "Type", type: "select", options: [{ value: "city", label: "City" }, { value: "career", label: "Career" }] },
          { name: "name", label: "Name", required: true },
        ]} />
        <p className="muted" style={{ margin: 0 }}>When you add your first city, also add Lagos and Abuja if you still serve them.</p>
      </section>
    </AdminShell>
  );
}
