export function isPaymentAlreadyProcessed(status: string): boolean {
  return ['completed', 'held', 'released'].includes(status);
}

export function paymentAmountMatches(
  callbackAmount: number,
  transactionAmount: number,
): boolean {
  return Number.isFinite(callbackAmount) &&
    Number.isFinite(transactionAmount) &&
    callbackAmount === transactionAmount;
}
