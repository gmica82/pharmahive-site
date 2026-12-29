// Shared by the order page and the checkout service so both reach the same total.
export const MAX_QTY = 200;

export const money = (pence) =>
  '£' + (pence / 100).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',');

// items: [{ code, qty }]. Throws if anything is not on the list.
export function priceOrder(catalogue, items, deliveryId) {
  if (!Array.isArray(items) || !items.length) throw new Error('Your order is empty.');
  const seen = new Set();
  const lines = items.map(({ code, qty }) => {
    const product = catalogue.products.find((p) => p.code === code);
    if (!product || seen.has(code)) throw new Error('A product in your order is no longer available.');
    if (!Number.isInteger(qty) || qty < 1 || qty > MAX_QTY) throw new Error('Please check the quantities in your order.');
    seen.add(code);
    const net = product.price * qty;
    return { product, qty, net, vat: Math.round((net * product.vat) / 100) };
  });
  const delivery = catalogue.delivery.find((d) => d.id === deliveryId);
  if (!delivery) throw new Error('Please choose a delivery option.');
  const goods = lines.reduce((sum, l) => sum + l.net, 0);
  const vat = lines.reduce((sum, l) => sum + l.vat, 0) + Math.round((delivery.price * delivery.vat) / 100);
  return { lines, delivery, goods, vat, total: goods + delivery.price + vat };
}
