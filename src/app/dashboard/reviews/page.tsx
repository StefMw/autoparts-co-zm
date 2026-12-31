import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { Card, EmptyState, Stars, Badge } from "@/components/ui";

export const metadata = { title: "Reviews" };

export default async function ReviewsPage() {
  const user = await getCurrentUser();
  if (!user || !["SELLER", "BREAKING_YARD", "MECHANIC", "GARAGE"].includes(user.role)) {
    return <EmptyState title="Business account required" />;
  }
  const profileId = user.role === "BREAKING_YARD" ? user.yardProfile?.id
    : user.role === "MECHANIC" ? user.mechanicProfile?.id
    : user.role === "GARAGE" ? user.garageProfile?.id
    : user.sellerProfile?.id;

  const where =
    user.role === "SELLER" ? { sellerId: profileId } :
    user.role === "BREAKING_YARD" ? { yardId: profileId } :
    user.role === "MECHANIC" ? { mechanicId: profileId } :
    { garageId: profileId };

  const reviews = await prisma.review.findMany({
    where: { ...where, status: { not: "HIDDEN" } },
    orderBy: { createdAt: "desc" },
    include: { author: { select: { name: true } }, booking: { select: { ref: true } } },
  });

  async function reply(fd: FormData) {
    "use server";
    const { prisma } = await import("@/lib/db");
    const { getCurrentUser: gu } = await import("@/lib/auth");
    const me = await gu();
    if (!me) return;
    const id = String(fd.get("reviewId"));
    const replyText = String(fd.get("reply") || "").trim().slice(0, 1000);
    if (!replyText) return;
    // Ownership: the reply may only be written by the reviewed business itself.
    const review = await prisma.review.findUnique({ where: { id } });
    if (!review) return;
    const pid = me.role === "BREAKING_YARD" ? me.yardProfile?.id
      : me.role === "MECHANIC" ? me.mechanicProfile?.id
      : me.role === "GARAGE" ? me.garageProfile?.id
      : me.sellerProfile?.id;
    const owns =
      (me.role === "SELLER" && review.sellerId && review.sellerId === pid) ||
      (me.role === "BREAKING_YARD" && review.yardId && review.yardId === pid) ||
      (me.role === "MECHANIC" && review.mechanicId && review.mechanicId === pid) ||
      (me.role === "GARAGE" && review.garageId && review.garageId === pid);
    if (!owns) return;
    await prisma.review.update({ where: { id }, data: { reply: replyText, repliedAt: new Date() } });
  }

  return (
    <div className="space-y-5">
      <h1 className="text-2xl font-bold text-ink-900">Reviews</h1>
      <p className="text-sm text-ink-500">Respond professionally to every review - future buyers read both sides.</p>

      {reviews.length === 0 && (
        <EmptyState title="No reviews yet" description="Reviews arrive after buyers complete bookings or transactions with you." />
      )}

      <div className="space-y-3">
        {reviews.map((r) => (
          <Card key={r.id} className="p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <Stars rating={r.rating} />
                <p className="text-sm font-semibold text-ink-900">{r.title || `${r.rating}-star review`}</p>
                {r.verifiedBooking && <Badge tone="green">Verified booking</Badge>}
              </div>
              <p className="text-xs text-ink-400">{r.author.name} · {r.createdAt.toDateString()}</p>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-ink-600">{r.body}</p>
            {r.reply ? (
              <div className="mt-3 rounded-lg bg-ink-50 p-3">
                <p className="text-xs font-semibold text-ink-500">Your reply</p>
                <p className="text-sm text-ink-700">{r.reply}</p>
              </div>
            ) : (
              <form action={reply} className="mt-3 flex gap-2">
                <input type="hidden" name="reviewId" value={r.id} />
                <input name="reply" placeholder="Write a professional reply…" className="input flex-1" />
                <button className="btn-outline btn-sm">Reply</button>
              </form>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
