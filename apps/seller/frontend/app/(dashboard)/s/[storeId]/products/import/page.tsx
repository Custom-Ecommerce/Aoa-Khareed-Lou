"use client";

import type { ProductImportReport } from "@markaz/contracts";
import { useStoreFetch } from "@/lib/hooks/use-store-fetch";
import { useActiveStoreId, useStoreHref } from "@/lib/dashboard-context";
import { importMessage, refusalMessage } from "@/lib/product-actions";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { PageHeader } from "@/components/layout/PageContainer";
import { SectionCard } from "@/components/dashboard/shared/SectionCard";
import Link from "next/link";
import { ArrowLeft, CheckCircle2, Download, FileSpreadsheet } from "lucide-react";

const MAX_BYTES = 2 * 1024 * 1024;

export default function ImportProductsPage() {
  const storeFetch = useStoreFetch();
  const href = useStoreHref();
  const storeId = useActiveStoreId();
  const router = useRouter();
  const [file, setFile] = useState<File | null>(null);
  const [running, setRunning] = useState(false);
  const [report, setReport] = useState<ProductImportReport | null>(null);
  const [error, setError] = useState<string | null>(null);

  function handleFile(e: React.ChangeEvent<HTMLInputElement>) {
    const chosen = e.target.files?.[0] ?? null;
    setReport(null);
    setError(chosen && chosen.size > MAX_BYTES ? "A file can be at most 2 MB." : null);
    setFile(chosen && chosen.size <= MAX_BYTES ? chosen : null);
  }

  async function run(dryRun: boolean) {
    if (!file) return;
    setRunning(true);
    setError(null);
    setReport(null);
    try {
      const body = new FormData();
      body.set("file", file);
      body.set("dryRun", String(dryRun));
      const res = await storeFetch("/api/dashboard/products/import", { method: "POST", body });
      const data: unknown = await res.json().catch(() => null);
      if (!res.ok) {
        setError(refusalMessage(data, "Import failed."));
        return;
      }
      setReport(data as ProductImportReport);
    } catch {
      setError("Could not reach the server. Please try again.");
    } finally {
      setRunning(false);
    }
  }

  function downloadFailed() {
    if (!report?.failedCsv) return;
    const link = document.createElement("a");
    // The backend starts the file with a UTF-8 byte order mark so Excel keeps Urdu intact. Add it if a hop dropped it.
    const text = importMessage(report.failedCsv);
    const csv = text.startsWith("﻿") ? text : "﻿" + text;
    link.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
    link.download = "failed-rows.csv";
    link.click();
    URL.revokeObjectURL(link.href);
  }

  const rowsToShow = report?.rows.filter((row) => row.status === "error" || row.warnings.length > 0) ?? [];

  return (
    <div className="flex min-w-0 flex-col gap-6">
      <PageHeader title="Import products" description="Add or update many products at once from a spreadsheet saved as CSV.">
        <Button variant="ghost" className="h-11 md:h-9" render={<Link href={href("/products")} />}>
          <ArrowLeft aria-hidden="true" /> All products
        </Button>
      </PageHeader>

      <ol className="flex max-w-3xl flex-col gap-6">
        <li>
          <SectionCard title="1. Start from the template" description="It has every column, with the names the import expects.">
            <Button variant="outline" className="h-11 md:h-9" render={<a href={`/api/dashboard/products/export?template=1&storeId=${encodeURIComponent(storeId)}`} />}>
              <Download aria-hidden="true" /> Download the CSV template
            </Button>
            <details className="mt-4 text-sm text-muted-foreground">
              <summary className="min-h-11 cursor-pointer py-2 font-medium text-foreground md:min-h-0">How the file is read</summary>
              <div className="flex flex-col gap-2 pt-2">
                <p>
                  One product is one or more rows that share a <code className="font-mono text-xs">Handle</code>. The first row carries the product; each further row
                  is one more variant. A Handle that already exists updates that product, and an empty cell leaves its value alone.
                </p>
                <p>
                  Category is a category name in this store. Image URLs and Video URLs must be files already in this store, separated by{" "}
                  <code className="font-mono text-xs">|</code>. Variant Inventory Qty only sets the stock of a new variant: existing stock changes in Inventory.
                </p>
                <p>At most 500 rows and 2 MB.</p>
                <p>In Excel, save the file as &quot;CSV UTF-8&quot; (not plain &quot;CSV&quot;), or Urdu text will be damaged and those rows refused.</p>
              </div>
            </details>
          </SectionCard>
        </li>

        <li>
          <SectionCard title="2. Choose your file" description="A CSV file, up to 2 MB.">
            <label
              htmlFor="import-file"
              className="focus-within:ring-3 focus-within:ring-ring/50 flex min-h-32 cursor-pointer flex-col items-center justify-center gap-2 rounded-xl border border-dashed border-input bg-muted/30 px-4 py-6 text-center transition-colors hover:bg-muted/50"
            >
              <FileSpreadsheet className="size-7 text-muted-foreground" aria-hidden="true" />
              <span className="text-sm font-medium">{file ? file.name : "Tap to choose a CSV file"}</span>
              {file ? <span className="text-xs text-muted-foreground tabular-nums">{Math.max(1, Math.round(file.size / 1024))} KB</span> : null}
              <input id="import-file" type="file" accept=".csv,text/csv" onChange={handleFile} className="sr-only" />
            </label>
            {error ? (
              <Alert variant="destructive" className="mt-3">
                <AlertDescription>{error}</AlertDescription>
              </Alert>
            ) : null}
          </SectionCard>
        </li>

        <li>
          <SectionCard title="3. Check, then import" description="Validate first to see what would happen. Nothing is saved until you import.">
            {running ? <Progress value={null} className="mb-3" /> : null}
            <div className="flex flex-wrap items-center gap-2">
              <Button variant="outline" className="h-11 md:h-9" onClick={() => run(true)} disabled={!file || running}>Validate only</Button>
              <Button className="h-11 md:h-9" onClick={() => run(false)} disabled={!file || running}>{running ? "Working…" : "Import"}</Button>
              {!file ? <span className="text-xs text-muted-foreground">Choose a file to continue.</span> : null}
            </div>
          </SectionCard>
        </li>
      </ol>

      {report ? (
        <SectionCard title={report.dryRun ? "Check result (nothing was saved)" : "Import result"}>
          <div role="status" className="flex flex-col gap-4">
            <dl className="grid grid-cols-3 gap-3 text-center">
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{report.dryRun ? "Would create" : "Created"}</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums">{report.created}</dd>
              </div>
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-xs text-muted-foreground">{report.dryRun ? "Would update" : "Updated"}</dt>
                <dd className="font-heading text-2xl font-semibold tabular-nums">{report.updated}</dd>
              </div>
              <div className="rounded-xl border bg-card p-3">
                <dt className="text-xs text-muted-foreground">Failed</dt>
                <dd className={"font-heading text-2xl font-semibold tabular-nums " + (report.failed > 0 ? "text-destructive" : "")}>{report.failed}</dd>
              </div>
            </dl>
            {rowsToShow.length > 0 && (
              <div className="overflow-x-auto rounded-xl border" tabIndex={0} role="region" aria-label="Rows to fix, scrolls sideways">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead>Row</TableHead>
                      <TableHead>Handle</TableHead>
                      <TableHead>Result</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {rowsToShow.map((row) => (
                      <TableRow key={row.row}>
                        <TableCell className="text-xs tabular-nums">{row.row}</TableCell>
                        <TableCell className="text-xs font-mono">{row.handle}</TableCell>
                        <TableCell className="text-xs whitespace-normal">
                          {row.message ? <p className="font-medium text-destructive">{importMessage(row.message)}</p> : null}
                          {row.warnings.map((warning) => (
                            <p key={warning}>{warning}</p>
                          ))}
                        </TableCell>
                      </TableRow>
                    ))}
                  </TableBody>
                </Table>
              </div>
            )}
            <div className="flex flex-wrap items-center gap-2">
              {report.failedCsv ? <Button variant="outline" className="h-11 md:h-9" onClick={downloadFailed}><Download aria-hidden="true" /> Download failed rows</Button> : null}
              {!report.dryRun && report.created + report.updated > 0 ? (
                <Button className="h-11 md:h-9" onClick={() => router.push(href("/products"))}><CheckCircle2 aria-hidden="true" /> View products</Button>
              ) : null}
            </div>
          </div>
        </SectionCard>
      ) : null}
    </div>
  );
}
