const DAY = 1000 * 60 * 60 * 24;
const normalize = (type) => (type || "").trim().toLowerCase();

export function getDueStatus(date, type, today = new Date()) {
  const interval = normalize(type) === "brake check" ? 180 : 90;
  const next = new Date(date);
  next.setDate(next.getDate() + interval);
  const daysLeft = (next - today) / DAY;

  if (daysLeft < 0) return "❌ Overdue";
  if (daysLeft < 7) return "⚠ Due Soon";
  return "✅ OK";
}

// Only the latest service of each type counts: an old oil change that has since been redone isn't overdue.
export function calculateHealth(records, today = new Date()) {
  const latest = {};
  records.forEach((r) => {
    const key = normalize(r.service_type);
    if (!latest[key] || r.service_date > latest[key].service_date) latest[key] = r;
  });
  const score = Object.values(latest).reduce((total, r) => {
    const status = getDueStatus(r.service_date, r.service_type, today);
    if (status.includes("Overdue")) return total - 30;
    if (status.includes("Due")) return total - 15;
    return total;
  }, 100);
  return Math.max(0, score);
}
