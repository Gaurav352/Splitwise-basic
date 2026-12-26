import { ApiError } from "./ApiError.js";

export function rupeesToPaise(amount) {
  if (typeof amount !== "number" || !Number.isFinite(amount)) {
    throw new ApiError(400, "Amount must be a valid finite number");
  }
  if (amount <= 0) {
    throw new ApiError(400, "Amount must be greater than zero");
  }
  const scaled = amount * 100;
  const rounded = Math.round(scaled);
  if (Math.abs(scaled - rounded) > 1e-6) {
    throw new ApiError(400, "Amount cannot have more than 2 decimal places");
  }
  if (!Number.isSafeInteger(rounded)) {
    throw new ApiError(400, "Amount exceeds supported limit");
  }
  return rounded;
}

export function paiseToRupees(paise) {
  return Number((paise / 100).toFixed(2));
}

export function formatMoney(paise) {
  return {
    amountPaise: paise,
    amount: paiseToRupees(paise)
  };
}
