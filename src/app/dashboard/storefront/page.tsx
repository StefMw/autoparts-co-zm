import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, Badge, ButtonLink, EmptyState } from "@/components/ui";
import { storefrontPrice } from "@/lib/settings";
import { BuyButton } from "../billing/buy-button";
import { formatKwacha } from "@/lib/money";

export const metadata = { title: "Premium storefront" };

export default async function StorefrontPage() {
  const user = await getCurrentUser();
  if (!user || !["SELLER"].includes(user.role)) return <EmptyState title="Seller account required" />;
  const profile = await prisma.sellerProfile.findUnique({ where: { userId: user.id } });
  if (!profile) return <EmptyState title="Profile missing" />;
  const price = await storefrontPrice();
  const productCount = await prisma.product.count({ where: { sellerId: profile.id, status: "ACTIVE" } });

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Premium storefront</h1>
      <p className="text-sm text-ink-500">A branded mini-website for your shop - your logo, cover, catalogue, opening hours and reviews at autoparts.co.zm/store/{profile.slug}.</p>

      <Card className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="flex items-center gap-2">
              <p className="font-semibold text-ink-900">autoparts.co.zm/store/{profile.slug}</p>
              {profile.storeEnabled ? <Badge tone="green">Active</Badge> : <Badge tone="amber">Not enabled</Badge>}
            </div>
            <p className="mt-1 text-sm text-ink-500">{productCount} live listings will show in your catalogue. Storefronts rank higher in the directory and homepage &quot;verified shops&quot; section.</p>
          </div>
          {!profile.storeEnabled && <BuyButton kind="STOREFRONT" size="md" label={`Enable - ${formatKwacha(price)}/month`} />}
          {profile.storeEnabled && <ButtonLink href={`/store/${profile.slug}`} variant="outline" size="sm">View storefront</ButtonLink>}
        </div>
      </Card>

      <Card className="p-5">
        <h2 className="text-base font-semibold text-ink-900">What&apos;s included</h2>
        <ul className="mt-2 grid gap-1.5 text-sm text-ink-600 sm:grid-cols-2">
          <li>· Custom logo and cover photo</li>
          <li>· Full product catalogue</li>
          <li>· Business description & location</li>
          <li>· Opening hours and contacts</li>
          <li>· Customer reviews</li>
          <li>· Featured products section</li>
          <li>· Social media links</li>
          <li>· Higher directory ranking</li>
        </ul>
        <p className="mt-3 text-xs text-ink-400">Manage your storefront content (logo, cover, description, hours) in Settings → Business profile.</p>
      </Card>
    </div>
  );
}
