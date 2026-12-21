"use client";

import { Printer } from "lucide-react";

export function PrintInvoiceButton() {
  return (
    <button
      type="button"
      onClick={() => window.print()}
      className="inline-flex items-center gap-2 rounded-xl bg-peacock-900 px-4 py-2 text-xs font-semibold text-ivory-50 shadow-xs transition hover:bg-peacock-800"
    >
      <Printer className="h-4 w-4" />
      Print / Save PDF
    </button>
  );
}
