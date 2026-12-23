/** The progress line of the go-live card on the store's home page (BUG-S16-007). */
export const checklistProgressText = (done: number, total: number): string =>
  `${done} of ${total} done. ` + (done >= total ? "Your store is ready to go live." : "Finish the steps, then go live.");
