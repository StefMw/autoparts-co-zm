import { prisma } from "@/lib/db";
import { Card, Badge, StatusBadge } from "@/components/ui";
import { AdminActionButtons, AdminInputAction } from "../admin-ui";

export const metadata = { title: "Admin - Users" };

export default async function AdminUsersPage({ searchParams }: { searchParams: Promise<{ q?: string; role?: string; status?: string }> }) {
  const { q, role, status } = await searchParams;

  const where = {
    ...(q ? { OR: [{ email: { contains: q } }, { name: { contains: q } }, { phone: { contains: q } }] } : {}),
    ...(role ? { role: role as never } : {}),
    ...(status ? { accountStatus: status as never } : {}),
  };
  const users = await prisma.user.findMany({
    where,
    orderBy: { createdAt: "desc" },
    take: 60,
    include: {
      town: { select: { name: true } },
      sellerProfile: { select: { businessName: true, isVerified: true } },
      yardProfile: { select: { name: true, isVerified: true } },
      mechanicProfile: { select: { displayName: true, isVerified: true } },
      garageProfile: { select: { name: true, isVerified: true } },
      subscriptions: { where: { status: "ACTIVE" }, include: { plan: { select: { name: true } } }, take: 1 },
    },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-2xl font-bold text-ink-900">Users</h1>
        <form className="flex gap-2" action="/admin/users">
          <input name="q" defaultValue={q} placeholder="Search email, name, phone…" className="input w-64" />
          <select name="role" defaultValue={role || ""} className="input w-40">
            <option value="">All roles</option>
            {["BUYER", "SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE", "FLEET", "ADMIN"].map((r) => (
              <option key={r} value={r}>{r.replace("_", " ")}</option>
            ))}
          </select>
          <button className="btn-primary btn-sm">Filter</button>
        </form>
      </div>

      <div className="space-y-3">
        {users.map((u) => (
          <Card key={u.id} className="p-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <p className="font-semibold text-ink-900">{u.name}</p>
                  <Badge tone={u.role === "ADMIN" ? "dark" : "gray"}>{u.role.replace("_", " ")}</Badge>
                  {u.adminRole && <Badge tone="dark">{u.adminRole.replace("_", " ")}</Badge>}
                  <StatusBadge status={u.accountStatus} />
                  {u.emailVerified ? <Badge tone="green">email verified</Badge> : <Badge tone="amber">unverified</Badge>}
                  {(u.sellerProfile?.isVerified || u.yardProfile?.isVerified || u.mechanicProfile?.isVerified || u.garageProfile?.isVerified) && <Badge tone="blue">verified business</Badge>}
                </div>
                <p className="mt-1 text-xs text-ink-400">
                  {u.email}{u.phone ? ` · ${u.phone}` : ""}{u.town ? ` · ${u.town.name}` : ""} · joined {u.createdAt.toDateString()}
                  {u.sellerProfile ? ` · ${u.sellerProfile.businessName}` : ""}
                  {u.yardProfile ? ` · ${u.yardProfile.name}` : ""}
                  {u.mechanicProfile ? ` · ${u.mechanicProfile.displayName}` : ""}
                  {u.garageProfile ? ` · ${u.garageProfile.name}` : ""}
                  {u.subscriptions[0] ? ` · ${u.subscriptions[0].plan.name}` : " · free plan"}
                </p>
              </div>
              <div className="flex flex-col items-end gap-1.5">
                <AdminActionButtons
                  actions={
                    u.accountStatus === "ACTIVE"
                      ? [
                          { label: "Suspend", kind: "userStatus", args: [u.id, "SUSPENDED"], tone: "outline", confirmText: `Suspend ${u.email}?` },
                          { label: "Ban", kind: "userStatus", args: [u.id, "BANNED"], tone: "danger", confirmText: `Ban ${u.email}? This restricts login immediately.` },
                        ]
                      : [
                          { label: "Reinstate", kind: "userStatus", args: [u.id, "ACTIVE"] },
                        ]
                  }
                />
                <AdminInputAction placeholder="reset password…" buttonLabel="Reset pw" kind="resetPassword" args={[u.id]} />
                <AdminInputAction placeholder="grant credits…" buttonLabel="+ credits" kind="grantCredits" args={[u.id]} />
              </div>
            </div>
          </Card>
        ))}
        {users.length === 0 && <Card className="p-6 text-center text-sm text-ink-400">No users match this filter.</Card>}
      </div>
    </div>
  );
}
