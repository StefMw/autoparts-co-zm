import Link from "next/link";

const LINKS: [string, string][] = [
  ["/admin/payments", "Transactions"],
  ["/admin/payments/providers", "Payment Providers"],
  ["/admin/payments/methods", "Payment Methods"],
  ["/admin/payments/routing", "Provider Routing"],
  ["/admin/payments/refunds", "Refunds"],
  ["/admin/payments/reconciliation", "Reconciliation"],
  ["/admin/payments/settlements", "Settlement Reports"],
  ["/admin/payments/fees", "Payment Fees"],
  ["/admin/payments/webhooks", "Webhook Logs"],
  ["/admin/payments/failed", "Failed Transactions"],
  ["/admin/payments/settings", "Payment Settings"],
];

export function PaymentsSubnav({ current }: { current: string }) {
  return (
    <nav className="flex gap-1 overflow-x-auto no-scrollbar border-b border-ink-200" aria-label="Payment management">
      {LINKS.map(([href, label]) => (
        <Link
          key={href}
          href={href}
          className={`whitespace-nowrap rounded-t-md px-3 py-2 text-sm font-medium ${
            current === href ? "bg-ink-900 text-white" : "text-ink-500 hover:bg-ink-100 hover:text-ink-900"
          }`}
        >
          {label}
        </Link>
      ))}
    </nav>
  );
}
