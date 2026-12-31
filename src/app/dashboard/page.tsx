import { getCurrentUser } from "@/lib/auth";
import { SellerHome, BuyerHome, WorkshopHome, AdminHome } from "@/components/dashboard/home-sections";

export const metadata = { title: "Dashboard" };

/**
 * Mobile-first dashboard home. Each account type gets its own layout and
 * its own live figures from the logged-in user's real account data, all
 * following the approved mobile concept (navy chrome, orange CTA, stat
 * cards, quick actions, dark-headed sections).
 */
export default async function DashboardPage() {
  const user = await getCurrentUser();
  if (!user) return null;

  let home;
  if (user.role === "SELLER" || user.role === "BREAKING_YARD") home = <SellerHome user={user} />;
  else if (user.role === "BUYER" || user.role === "FLEET") home = <BuyerHome user={user} />;
  else if (user.role === "MECHANIC" || user.role === "GARAGE") home = <WorkshopHome user={user} />;
  else home = <AdminHome user={user} />;

  return (
    <div className="rounded-2xl bg-[#eef2f7] p-2.5 sm:p-3 lg:rounded-3xl lg:p-4">
      <div className="mx-auto max-w-2xl space-y-3.5 lg:max-w-3xl">{home}</div>
    </div>
  );
}
