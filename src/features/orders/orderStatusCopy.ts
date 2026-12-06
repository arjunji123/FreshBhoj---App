import type { OrderStatus } from '@api/types';

interface StatusCopy {
  title: string;
  subtitle: (kitchenName?: string | null) => string;
}

const who = (name?: string | null) => (name ? name : 'The kitchen');

/** Headline + sentence for the order-confirmation screen, driven by the real order status. */
export const ORDER_STATUS_COPY: Record<OrderStatus, StatusCopy> = {
  PENDING_PAYMENT: {
    title: 'Order received',
    subtitle: () => 'We are waiting for your payment to confirm this order.',
  },
  SCHEDULED: {
    title: 'Order scheduled',
    subtitle: (k) => `${who(k)} will get it shortly before your delivery time. You can cancel for free until then.`,
  },
  PLACED: {
    title: 'Order placed',
    subtitle: (k) => `${who(k)} will confirm your order shortly.`,
  },
  ACCEPTED: {
    title: 'Order accepted',
    subtitle: (k) => `${who(k)} has accepted your order.`,
  },
  PREPARING: {
    title: 'Being prepared',
    subtitle: (k) => `${who(k)} is preparing your order.`,
  },
  OUT_FOR_DELIVERY: {
    title: 'Out for delivery',
    subtitle: () => 'Your order is on its way.',
  },
  DELIVERED: {
    title: 'Delivered',
    subtitle: () => 'Your order has been delivered.',
  },
  CANCELLED: {
    title: 'Order cancelled',
    subtitle: () => 'This order was cancelled.',
  },
};

export function getOrderStatusCopy(status?: OrderStatus | null, kitchenName?: string | null) {
  if (!status || !ORDER_STATUS_COPY[status]) return { title: 'Order received', subtitle: 'Loading your order details.' };
  const copy = ORDER_STATUS_COPY[status];
  return { title: copy.title, subtitle: copy.subtitle(kitchenName) };
}
