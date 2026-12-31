"use client";

import { useState, useTransition } from "react";
import { Card, Badge, Button, Alert } from "@/components/ui";
import { runEmailTests, runPaymentTests, runCriticalPaymentAlertTest, cleanupTestTransactions, type TestResult } from "./actions";

export function TestRunner() {
  const [pending, start] = useTransition();
  const [results, setResults] = useState<TestResult[] | null>(null);
  const [elapsed, setElapsed] = useState<string>("");

  const run = (kind: "email" | "payment" | "alert" | "cleanup") =>
    start(async () => {
      const t0 = Date.now();
      let r: TestResult[] | string;
      if (kind === "email") r = await runEmailTests();
      else if (kind === "payment") r = await runPaymentTests();
      else if (kind === "alert") r = await runCriticalPaymentAlertTest();
      else r = await cleanupTestTransactions();
      setElapsed(`Completed in ${Math.round((Date.now() - t0) / 100) / 10}s`);
      setResults(typeof r === "string" ? [{ id: "cleanup", label: "Cleanup", ok: true, detail: r }] : r);
    });

  const passed = results?.filter((r) => r.ok).length || 0;
  const total = results?.length || 0;

  return (
    <div className="space-y-4">
      <Card className="p-5">
        <div className="flex flex-wrap items-center gap-3">
          <Button disabled={pending} onClick={() => run("email")}>{pending ? "Running..." : "Run email tests"}</Button>
          <Button disabled={pending} onClick={() => run("payment")}>{pending ? "Running..." : "Run payment tests"}</Button>
          <Button variant="outline" disabled={pending} onClick={() => run("alert")}>Admin alert test</Button>
          <Button variant="ghost" disabled={pending} onClick={() => run("cleanup")}>Cleanup stale test payments</Button>
        </div>
        <p className="mt-2 text-xs text-ink-400">
          Tests run real production flows: offline payments verified by an administrator, emails through the configured transport. {elapsed}
        </p>
      </Card>

      {results && (
        <Card className="p-0">
          <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3">
            <p className="text-sm font-semibold text-ink-900">Results</p>
            <Badge tone={passed === total ? "green" : "amber"}>{passed}/{total} passed</Badge>
          </div>
          <div className="divide-y divide-ink-50">
            {results.map((r) => (
              <div key={r.id} className="flex flex-wrap items-start gap-3 px-4 py-2.5 text-sm">
                <Badge tone={r.ok ? "green" : "red"}>{r.ok ? "PASS" : r.detail.startsWith("SKIP") ? "SKIP" : "FAIL"}</Badge>
                <span className="min-w-0 flex-1 font-medium text-ink-900">{r.label}</span>
                <span className="max-w-md text-right text-xs text-ink-500">{r.detail}</span>
              </div>
            ))}
          </div>
        </Card>
      )}

      <Alert tone="info">
        Payment tests take up to ~40s each because mobile-money pushes follow the real lifecycle (PENDING &rarr; PROCESSING &rarr;
        webhook-verified SUCCESSFUL). Leave the tab open while they run.
      </Alert>
    </div>
  );
}
