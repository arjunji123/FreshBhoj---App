import { useSetupPlanStore } from '@features/subscriptions/store/setupPlanStore';
import { buildGuestCart, useGuestCartStore, toGuestLineId, fromGuestLineId, isGuestLineId } from '@features/cart/store/guestCartStore';

describe('subscription wizard store', () => {
  beforeEach(() => useSetupPlanStore.getState().reset());
  it('starts with safe defaults', () => {
    expect(useSetupPlanStore.getState()).toMatchObject({ kitchenId: null, mealsPerDay: 1, deliveryDays: [], paymentMethod: 'UPI', requestedCoins: 0, startDate: null });
  });
  it('accumulates across steps without clobbering earlier answers', () => {
    const s = useSetupPlanStore.getState();
    s.setKitchen('k1', 'Green Bowl');
    s.setPlanDetails({ foodType: 'VEG', mealsPerDay: 2, deliveryDays: ['MON', 'TUE'] as any, billingCycle: 'WEEKLY' as any });
    s.setDelivery({ addressId: 'a1', startDate: '2026-12-10' });
    s.setPlanDetails({ mealsPerDay: 3 });
    s.setPaymentMethod('WALLET' as any);
    s.setRequestedCoins(50);
    expect(useSetupPlanStore.getState()).toMatchObject({ kitchenId: 'k1', kitchenName: 'Green Bowl', foodType: 'VEG', mealsPerDay: 3, addressId: 'a1', startDate: '2026-12-10', paymentMethod: 'WALLET', requestedCoins: 50 });
  });
  it('reset restores everything (no stale wizard progress)', () => {
    useSetupPlanStore.getState().setKitchen('k1', 'x');
    useSetupPlanStore.getState().reset();
    expect(useSetupPlanStore.getState().kitchenId).toBeNull();
  });
});

describe('guest cart', () => {
  beforeEach(() => useGuestCartStore.getState().clear());
  const meal = { id: 'm1', name: 'Dal', price: 120, kitchen: { id: 'k1', name: 'K' } };
  it('add merges quantity, setQuantity<=0 removes, unknown id ignored', () => {
    const s = useGuestCartStore.getState();
    s.addItem(meal as any);
    s.addItem(meal as any, 2);
    expect(useGuestCartStore.getState().lines.m1.quantity).toBe(3);
    s.setQuantity('ghost', 5);
    expect(useGuestCartStore.getState().lines.ghost).toBeUndefined();
    s.setQuantity('m1', 0);
    expect(useGuestCartStore.getState().lines.m1).toBeUndefined();
  });
  it('keeps the reel attribution once set (and carries it to the post-login merge)', () => {
    const s = useGuestCartStore.getState();
    s.addItem(meal as any, 1, undefined, 'reel-1');
    s.addItem(meal as any, 1);
    expect(useGuestCartStore.getState().lines.m1.sourceReelId).toBe('reel-1');
  });
  it('keeps the story attribution once set', () => {
    const s = useGuestCartStore.getState();
    s.addItem(meal as any, 1, 'story1');
    s.addItem(meal as any, 1);
    expect(useGuestCartStore.getState().lines.m1.sourceStoryId).toBe('story1');
  });
  it('buildGuestCart totals and shape', () => {
    const s = useGuestCartStore.getState();
    s.addItem(meal as any, 2);
    s.addItem({ id: 'm2', name: 'Roti', price: 10 } as any, 3);
    const cart: any = buildGuestCart(useGuestCartStore.getState().lines);
    expect(cart.itemCount).toBe(5);
    expect(cart.isEmpty).toBe(false);
    expect(cart.kitchen.id).toBe('k1');
    expect(cart.items.map((i: any) => i.lineTotal).sort((a: number, b: number) => a - b)).toEqual([30, 240]);
    expect((buildGuestCart({}) as any).isEmpty).toBe(true);
  });
  it('guest line ids round trip', () => {
    expect(fromGuestLineId(toGuestLineId('abc'))).toBe('abc');
    expect(isGuestLineId('guest-x')).toBe(true);
    expect(isGuestLineId('real')).toBe(false);
  });
});
