// In-memory demonstration only. The fault duplicates identical retries.
export function ledger(broken) {
  const entries = [];
  function write(reference, amount) {
    const previous = entries.find(row => row.reference === reference);
    if (previous && previous.amount !== amount) return 'conflict';
    if (!previous || broken) entries.push({ reference, amount });
    return 'accepted';
  }
  return { entries, write };
}
