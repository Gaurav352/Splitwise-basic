import { SPLIT_TYPES } from "../constants/enums.js";
import { ApiError } from "../utils/ApiError.js";
import { rupeesToPaise } from "../utils/money.js";

function distributeWithLargestRemainder(amountPaise, weights) {
  const totalWeight = weights.reduce((sum, w) => sum + w, 0);
  const raw = weights.map((w, index) => {
    const exact = (amountPaise * w) / totalWeight;
    const base = Math.floor(exact);
    return { index, base, remainder: exact - base };
  });

  const baseSum = raw.reduce((sum, item) => sum + item.base, 0);
  let leftover = amountPaise - baseSum;

  const sorted = [...raw].sort((a, b) => {
    if (b.remainder !== a.remainder) {
      return b.remainder - a.remainder;
    }
    return a.index - b.index;
  });

  for (let i = 0; i < leftover; i += 1) {
    sorted[i].base += 1;
  }

  return raw.map((item) => item.base);
}

export function calculateSplits(amountPaise, splitType, splits, allowedMemberIds = null) {
  if (!Number.isInteger(amountPaise) || amountPaise <= 0) {
    throw new ApiError(400, "Expense amount must be a positive integer in paise");
  }

  if (!Array.isArray(splits) || splits.length === 0) {
    throw new ApiError(400, "At least one split participant is required");
  }

  const seen = new Set();
  for (const item of splits) {
    const userId = String(item.userId);
    if (seen.has(userId)) {
      throw new ApiError(400, "Duplicate participant found in splits");
    }
    seen.add(userId);

    if (allowedMemberIds && !allowedMemberIds.has(userId)) {
      throw new ApiError(400, `User ${userId} is not a member of this group`);
    }
  }

  if (splitType === SPLIT_TYPES.EQUAL) {
    const count = splits.length;
    const baseShare = Math.floor(amountPaise / count);
    const remainder = amountPaise - baseShare * count;

    return splits.map((item, idx) => ({
      user: item.userId,
      sharePaise: baseShare + (idx < remainder ? 1 : 0)
    }));
  }

  if (splitType === SPLIT_TYPES.EXACT) {
    const computed = splits.map((item) => {
      if (typeof item.amount !== "number" || !Number.isFinite(item.amount) || item.amount < 0) {
        throw new ApiError(400, "Exact split requires a non-negative amount for every participant");
      }
      const sharePaise = item.amount === 0 ? 0 : rupeesToPaise(item.amount);
      return {
        user: item.userId,
        sharePaise
      };
    });

    const totalExact = computed.reduce((sum, item) => sum + item.sharePaise, 0);
    if (totalExact !== amountPaise) {
      throw new ApiError(
        400,
        `Exact split total (${totalExact / 100}) must equal expense amount (${amountPaise / 100})`
      );
    }

    return computed;
  }

  if (splitType === SPLIT_TYPES.PERCENTAGE) {
    const percentages = splits.map((item) => {
      if (
        typeof item.percentage !== "number" ||
        !Number.isFinite(item.percentage) ||
        item.percentage < 0 ||
        item.percentage > 100
      ) {
        throw new ApiError(400, "Percentage split requires a percentage between 0 and 100");
      }
      return item.percentage;
    });

    const totalPercentage = percentages.reduce((sum, p) => sum + p, 0);
    if (Math.abs(totalPercentage - 100) > 1e-4) {
      throw new ApiError(
        400,
        `Percentages must add up to 100 (received ${Number(totalPercentage.toFixed(4))})`
      );
    }

    const allocated = distributeWithLargestRemainder(amountPaise, percentages);
    return splits.map((item, idx) => ({
      user: item.userId,
      sharePaise: allocated[idx],
      percentage: item.percentage
    }));
  }

  if (splitType === SPLIT_TYPES.SHARES) {
    const shareWeights = splits.map((item) => {
      if (typeof item.shares !== "number" || !Number.isFinite(item.shares) || item.shares <= 0) {
        throw new ApiError(400, "Shares split requires a positive number of shares for every participant");
      }
      return item.shares;
    });

    const allocated = distributeWithLargestRemainder(amountPaise, shareWeights);
    return splits.map((item, idx) => ({
      user: item.userId,
      sharePaise: allocated[idx],
      shares: item.shares
    }));
  }

  throw new ApiError(400, `Unsupported split type: ${splitType}`);
}
