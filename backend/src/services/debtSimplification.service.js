import { paiseToRupees } from "../utils/money.js";

export function simplifyDebts(balances) {
  const creditors = [];
  const debtors = [];

  for (const entry of balances) {
    if (entry.balancePaise > 0) {
      creditors.push({
        userId: String(entry.userId),
        name: entry.name,
        email: entry.email,
        remainingPaise: entry.balancePaise
      });
    } else if (entry.balancePaise < 0) {
      debtors.push({
        userId: String(entry.userId),
        name: entry.name,
        email: entry.email,
        remainingPaise: -entry.balancePaise
      });
    }
  }

  creditors.sort((a, b) => b.remainingPaise - a.remainingPaise);
  debtors.sort((a, b) => b.remainingPaise - a.remainingPaise);

  const transactions = [];
  let i = 0;
  let j = 0;

  while (i < debtors.length && j < creditors.length) {
    const debtor = debtors[i];
    const creditor = creditors[j];
    const settledPaise = Math.min(debtor.remainingPaise, creditor.remainingPaise);

    if (settledPaise > 0) {
      transactions.push({
        from: {
          userId: debtor.userId,
          name: debtor.name,
          email: debtor.email
        },
        to: {
          userId: creditor.userId,
          name: creditor.name,
          email: creditor.email
        },
        amountPaise: settledPaise,
        amount: paiseToRupees(settledPaise)
      });
    }

    debtor.remainingPaise -= settledPaise;
    creditor.remainingPaise -= settledPaise;

    if (debtor.remainingPaise === 0) {
      i += 1;
    }
    if (creditor.remainingPaise === 0) {
      j += 1;
    }
  }

  return transactions;
}

export function buildUserSettlementView(transactions, currentUserId) {
  const me = String(currentUserId);
  const toPay = [];
  const toReceive = [];

  let totalToPayPaise = 0;
  let totalToReceivePaise = 0;

  for (const tx of transactions) {
    if (tx.from.userId === me) {
      toPay.push({
        to: tx.to,
        amountPaise: tx.amountPaise,
        amount: tx.amount
      });
      totalToPayPaise += tx.amountPaise;
    } else if (tx.to.userId === me) {
      toReceive.push({
        from: tx.from,
        amountPaise: tx.amountPaise,
        amount: tx.amount
      });
      totalToReceivePaise += tx.amountPaise;
    }
  }

  const netBalancePaise = totalToReceivePaise - totalToPayPaise;

  return {
    toPay,
    toReceive,
    totalToPayPaise,
    totalToPay: paiseToRupees(totalToPayPaise),
    totalToReceivePaise,
    totalToReceive: paiseToRupees(totalToReceivePaise),
    netBalancePaise,
    netBalance: paiseToRupees(netBalancePaise),
    isSettled: totalToPayPaise === 0 && totalToReceivePaise === 0
  };
}
