// Etat des commandes en memoire (pas de DB pour l'instant).
// orderId -> { userId, chatId, itemId, method, status, cryptoInvoiceId?, createdAt }
const orders = new Map();

let counter = 0;

export function createOrder({ userId, chatId, itemId, method }) {
  const orderId = `${Date.now()}-${++counter}`;
  orders.set(orderId, {
    userId,
    chatId,
    itemId,
    method,
    status: 'pending',
    createdAt: Date.now(),
  });
  return orderId;
}

export function getOrder(orderId) {
  return orders.get(orderId);
}

export function updateOrder(orderId, patch) {
  const order = orders.get(orderId);
  if (order) Object.assign(order, patch);
  return order;
}

export function listOrders() {
  return Array.from(orders.entries()).map(([orderId, order]) => ({ orderId, ...order }));
}
