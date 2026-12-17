// All society dates follow Indian time (IST = UTC+5:30).
const IST_MS = 5.5 * 60 * 60 * 1000;

export const currentPeriod = (now = new Date()) => {
  const ist = new Date(now.getTime() + IST_MS);
  return `${ist.getUTCFullYear()}-${String(ist.getUTCMonth() + 1).padStart(2, '0')}`;
};

// End of the due day in IST, stored as a UTC instant.
export function dueDateFor(period, dueDay) {
  const [y, m] = period.split('-').map(Number);
  return new Date(Date.UTC(y, m - 1, dueDay, 23, 59, 59, 999) - IST_MS);
}

export const periodLabel = (period) => {
  const [y, m] = period.split('-').map(Number);
  return `${['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'][m - 1]} ${y}`;
};

export const periodIndex = (period) => {
  const [y, m] = period.split('-').map(Number);
  return y * 12 + (m - 1);
};
