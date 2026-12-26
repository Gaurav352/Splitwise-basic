export function formatCurrency(amount) {
  const num = Number(amount || 0);
  return new Intl.NumberFormat("en-IN", {
    style: "currency",
    currency: "INR",
    minimumFractionDigits: num % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2
  }).format(num);
}

export function formatDate(dateString) {
  if (!dateString) return "-";
  return new Intl.DateTimeFormat("en-IN", {
    day: "2-digit",
    month: "short",
    year: "numeric"
  }).format(new Date(dateString));
}

export function formatMonth(monthKey) {
  if (!monthKey) return "";
  const [year, month] = monthKey.split("-");
  const date = new Date(Number(year), Number(month) - 1, 1);
  return new Intl.DateTimeFormat("en-IN", {
    month: "short",
    year: "2-digit"
  }).format(date);
}

export function getInitials(name = "") {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() || "")
    .join("");
}

export function getCategoryLabel(value) {
  if (!value) return "Other";
  return value.charAt(0) + value.slice(1).toLowerCase();
}

export function getErrorMessage(error, fallback = "Something went wrong") {
  if (error?.response?.data?.details?.length) {
    const first = error.response.data.details[0];
    if (first?.message) {
      return first.field ? `${first.field}: ${first.message}` : first.message;
    }
  }
  return error?.response?.data?.message || error?.message || fallback;
}
