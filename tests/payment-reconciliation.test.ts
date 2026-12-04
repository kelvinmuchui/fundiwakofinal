import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isPaymentAlreadyProcessed,
  paymentAmountMatches,
} from '../lib/paymentReconciliation.ts';
import { getRemainingBookingAmount } from '../lib/bookingFunding.ts';

test('payment amount must exactly match the recorded transaction amount', () => {
  assert.equal(paymentAmountMatches(1500, 1500), true);
  assert.equal(paymentAmountMatches(1499, 1500), false);
  assert.equal(paymentAmountMatches(Number.NaN, 1500), false);
});

test('processed callback statuses are recognized for idempotency', () => {
  assert.equal(isPaymentAlreadyProcessed('pending'), false);
  assert.equal(isPaymentAlreadyProcessed('held'), true);
  assert.equal(isPaymentAlreadyProcessed('completed'), true);
  assert.equal(isPaymentAlreadyProcessed('released'), true);
});

test('remaining escrow amount accounts for partial and complete wallet funding', () => {
  assert.equal(getRemainingBookingAmount(1500, []), 1500);
  assert.equal(getRemainingBookingAmount(1500, [500]), 1000);
  assert.equal(getRemainingBookingAmount(1500, [500, 1000]), 0);
  assert.equal(getRemainingBookingAmount(1500, [2000]), 0);
});
