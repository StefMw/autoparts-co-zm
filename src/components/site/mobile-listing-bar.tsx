"use client";

import { useEffect, useState } from "react";
import { X, MessageSquare, HandCoins } from "lucide-react";
import { ContactSeller } from "./contact-seller";
import { OfferForm } from "./offer-form";

type Sheet = "none" | "contact" | "offer";

/**
 * Native-app style sticky action bar on listing detail pages (mobile only).
 * Buttons open bottom sheets - the mobile-native pattern instead of inline
 * forms buried under the description. Replaces the bottom tab bar here.
 */
export function MobileListingBar({
  productId,
  sellerUserId,
  title,
  price,
}: {
  productId: string;
  sellerUserId: string;
  title: string;
  price: number | null;
}) {
  const [sheet, setSheet] = useState<Sheet>("none");

  // Reserve space so page content is never covered by the bar
  useEffect(() => {
    document.body.classList.add("has-listing-bar");
    return () => document.body.classList.remove("has-listing-bar");
  }, []);

  // Lock scroll while a sheet is open
  useEffect(() => {
    if (sheet !== "none") {
      document.body.style.overflow = "hidden";
      return () => {
        document.body.style.overflow = "";
      };
    }
  }, [sheet]);

  return (
    <>
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-ink-200 bg-white/95 px-3 pt-2.5 backdrop-blur supports-[backdrop-filter]:bg-white/85 lg:hidden"
        style={{ paddingBottom: "calc(10px + env(safe-area-inset-bottom, 0px))" }}
      >
        <div className="grid grid-cols-2 gap-2">
          <button
            onClick={() => setSheet("contact")}
            className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl bg-brand-600 px-4 text-sm font-semibold text-white transition active:scale-[0.98]"
          >
            <MessageSquare size={16} /> Contact seller
          </button>
          {price !== null && (
            <button
              onClick={() => setSheet("offer")}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-xl border border-ink-300 bg-white px-4 text-sm font-semibold text-ink-700 transition active:scale-[0.98]"
            >
              <HandCoins size={16} /> Make offer
            </button>
          )}
        </div>
      </div>

      {sheet !== "none" && (
        <div className="fixed inset-0 z-50 lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setSheet("none")} />
          <div
            className="absolute inset-x-0 bottom-0 rounded-t-2xl bg-white p-4 pb-6 shadow-lift ap-sheet-up"
            style={{ paddingBottom: "calc(1.5rem + env(safe-area-inset-bottom, 0px))" }}
          >
            <div className="mb-3 flex items-center justify-between">
              <h2 className="text-base font-semibold text-ink-900">
                {sheet === "contact" ? "Message the seller" : "Make an offer"}
              </h2>
              <button onClick={() => setSheet("none")} aria-label="Close" className="rounded-lg bg-ink-100 p-2 text-ink-500 active:scale-95">
                <X size={16} />
              </button>
            </div>
            {sheet === "contact" ? (
              <ContactSeller productId={productId} sellerUserId={sellerUserId} title={title} defaultOpen />
            ) : (
              <OfferForm productId={productId} price={price ?? 0} defaultOpen />
            )}
          </div>
        </div>
      )}
    </>
  );
}
