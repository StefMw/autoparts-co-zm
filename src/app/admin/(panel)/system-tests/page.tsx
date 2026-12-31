import { Card, Badge, Alert, ButtonLink } from "@/components/ui";
import { PaymentsSubnav } from "../payments/subnav";
import { TestRunner } from "./test-runner";

export const metadata = { title: "Admin - Integration tests" };

export default function SystemTestsPage() {
  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-bold text-ink-900">Email &amp; Payment acceptance tests</h1>
        <p className="text-sm text-ink-500">Acceptance suite. Runs the real production code paths end-to-end (email queue, payment state machine, routing, verification, receipts) using real flows only - manual payments verified by an administrator, never simulated approvals.</p>
      </div>
      <PaymentsSubnav current="/admin/system-tests" />

      <Alert tone="warning">
        Payments are REAL ONLY: online charges run through live gateways once merchant credentials are configured
        (Payment Management &rarr; Payment Providers), and offline transfers are verified by an administrator before
        anything activates. The email provider uses the built-in transport until SMTP (or RESEND_API_KEY) is configured.
        Every flow here is the same code that will run in production.
      </Alert>

      <TestRunner />

      <Card className="p-5">
        <h2 className="text-sm font-semibold text-ink-900">What is verified</h2>
        <div className="mt-3 grid gap-4 sm:grid-cols-2">
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-400">Email tests</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-600">
              <li>Welcome + verification on registration</li>
              <li>Password reset (single-use, expiring token)</li>
              <li>Password change confirmation</li>
              <li>Listing approval to the seller</li>
              <li>New enquiry to the seller</li>
              <li>New quotation to the buyer</li>
              <li>Booking confirmation</li>
              <li>Subscription expiry reminders</li>
              <li>Automatic payment receipt</li>
              <li>Preference suppression (marketing vs essential)</li>
              <li>Admin critical payment failure alert</li>
            </ul>
          </div>
          <div>
            <p className="text-xs font-bold uppercase tracking-wide text-ink-400">Payment tests</p>
            <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-ink-600">
              <li>Airtel / MTN / Zamtel checkout with push + auto-confirm</li>
              <li>Visa &amp; Mastercard checkout through the gateway hosted page (live keys)</li>
              <li>Routing to Flutterwave and to ZynlePay</li>
              <li>Failed / cancelled / pending / delayed-webhook flows</li>
              <li>Duplicate webhook idempotency + duplicate payment prevention</li>
              <li>Provider failover (primary down &rarr; secondary)</li>
              <li>Refund workflow via the provider</li>
              <li>Reconciliation run</li>
              <li>Receipt emailed + PDF route</li>
              <li>No gateway brands in customer-facing artifacts</li>
            </ul>
          </div>
        </div>
      </Card>

      <div className="flex gap-2">
        <ButtonLink href="/admin/emails/logs" variant="outline" size="sm">Inspect email logs</ButtonLink>
        <ButtonLink href="/admin/payments" variant="outline" size="sm">Inspect transactions</ButtonLink>
        <ButtonLink href="/admin/payments/webhooks" variant="outline" size="sm">Inspect webhook logs</ButtonLink>
      </div>
    </div>
  );
}
