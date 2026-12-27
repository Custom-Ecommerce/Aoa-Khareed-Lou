import { POS_REFUND_REASON_LABELS, type PosReceipt, type PosRefundNote } from "@markaz/contracts/pos";
import { receiptLineName, receiptTime, refundNoteRows, type ReceiptPaper } from "@/lib/pos-receipt-view";

/** Sprint 17 (decision 18): the receipt of a counter refund (a credit note), on the same paper and with the same print CSS as the receipt of the sale. */
export function RefundNoteSheet({ receipt, note, paper }: { receipt: PosReceipt; note: PosRefundNote; paper: ReceiptPaper }) {
  return (
    <article className={`pr-sheet pr-${paper}`} aria-label={`Refund receipt ${note.number}`}>
      <div className="pr-center">
        <div className="pr-store" dir="auto">{receipt.storeName}</div>
        {receipt.header ? <div className="pr-muted" dir="auto" style={{ whiteSpace: "pre-line" }}>{receipt.header}</div> : null}
      </div>
      <div className="pr-void">REFUND</div>
      <div className="pr-row pr-muted">
        <span>Refund</span>
        <span className="pr-strong">{note.number}</span>
      </div>
      <div className="pr-row pr-muted">
        <span>Date</span>
        <span>{receiptTime(note.issuedAt)}</span>
      </div>
      <div className="pr-row pr-muted">
        <span>For receipt</span>
        <span>{receipt.receiptNumber}</span>
      </div>
      <div className="pr-row pr-muted">
        <span>Sold on</span>
        <span>{receiptTime(receipt.issuedAt)}</span>
      </div>
      <div className="pr-row pr-muted">
        <span>Reason</span>
        <span>{POS_REFUND_REASON_LABELS[note.reason]}</span>
      </div>
      <div className="pr-rule" />
      {note.lines.map((line, index) => (
        <div key={index}>
          <div dir="auto">{receiptLineName(line)}</div>
          <div className="pr-row pr-muted">
            <span>
              {line.qty} x {line.unitPrice.toLocaleString("en-US")}
            </span>
            <span>{line.lineTotal.toLocaleString("en-US")}</span>
          </div>
        </div>
      ))}
      <div className="pr-rule" />
      {refundNoteRows(receipt, note).map((row) => (
        <div key={row.label} className={row.strong ? "pr-row pr-strong" : "pr-row"}>
          <span dir="auto">{row.label}</span>
          <span>{row.amount}</span>
        </div>
      ))}
      {receipt.footer ? (
        <>
          <div className="pr-rule" />
          <div className="pr-center pr-muted" dir="auto" style={{ whiteSpace: "pre-line" }}>
            {receipt.footer}
          </div>
        </>
      ) : null}
    </article>
  );
}
