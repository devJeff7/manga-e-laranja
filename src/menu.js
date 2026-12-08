import menu from './menu.json';

export const money = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
export const price = cents => money.format(cents / 100);
export const fold = value => value.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
export const whatsappUrl = 'https://wa.me/5511965704400';
export const storeAddress = ['Rua Líbero Badaró, 127', 'Centro, São Paulo – SP', 'CEP 01009-000'];
export const mapUrl = 'https://www.google.com/maps/search/?api=1&query=' +
  encodeURIComponent(['Manga e Laranja', ...storeAddress].join(', '));
export const items = menu.map(item => ({
  ...item,
  id: JSON.stringify([item.cat, item.name]),
  title: item.name.replace(/^\d+ · /, ''),
  search: fold([item.name, item.cat, item.desc].join(' ')),
  variable: item.groups.some(([, choices]) => choices.some(choice => choice.includes('@'))),
}));
export const categories = [...new Set(items.map(item => item.cat))];
const byId = new Map(items.map(item => [item.id, item]));
const cartKey = 'manga-e-laranja:cart:v1';
const lastOrderKey = 'manga-e-laranja:last-order:v1';

export function parseChoice(choice) {
  const [label, extra = '0'] = choice.split('@');
  return { label, cents: Math.round(Number(extra) * 100) };
}

export function buildLine({ id, picks, quantity }) {
  const item = byId.get(id);
  return {
    item, picks, quantity,
    key: JSON.stringify([id, picks]),
    cents: item.cents + picks.reduce((sum, choice) => sum + parseChoice(choice).cents, 0),
  };
}

function loadLines(storageKey) {
  try {
    const entries = JSON.parse(localStorage.getItem(storageKey));
    if (!Array.isArray(entries)) return [];
    return entries.filter(entry => {
      const item = byId.get(entry?.id);
      return item && Number.isSafeInteger(entry.quantity) && entry.quantity > 0 &&
        Array.isArray(entry.picks) && entry.picks.length === item.groups.length &&
        item.groups.every(([, choices], index) => choices.includes(entry.picks[index]));
    }).map(buildLine);
  } catch {
    return [];
  }
}

function saveLines(storageKey, lines) {
  try {
    if (!lines.length) {
      localStorage.removeItem(storageKey);
      return;
    }
    localStorage.setItem(storageKey, JSON.stringify(lines.map(({ item, picks, quantity }) => ({
      id: item.id, picks, quantity,
    }))));
  } catch {
    // Ordering remains available when browser storage is disabled.
  }
}

export const loadCart = () => loadLines(cartKey);
export const saveCart = lines => saveLines(cartKey, lines);
export const loadLastOrder = () => loadLines(lastOrderKey);
export const saveLastOrder = lines => saveLines(lastOrderKey, lines);

export function orderUrl(lines, subtotal, { customer, method, address, notes }) {
  const message = ['Olá! Gostaria de fazer um pedido no Manga e Laranja.', ''];
  for (const { item, picks, quantity, cents } of lines) {
    message.push(`• ${quantity}× ${item.name} [${item.cat}] — ${price(cents * quantity)}`);
    picks.forEach((choice, index) => {
      const { label } = parseChoice(choice);
      if (label !== 'Sem adicional') message.push(`  ${item.groups[index][0]}: ${label}`);
    });
  }
  message.push('', 'Subtotal dos itens: ' + price(subtotal), 'Nome: ' + customer, 'Recebimento: ' + method);
  if (method === 'Entrega') message.push('Endereço: ' + address, 'Por favor, confirmem a taxa de entrega.');
  if (notes) message.push('Observações: ' + notes);
  return whatsappUrl + '?text=' + encodeURIComponent(message.join('\n'));
}

const lunchDishes = items.filter(item => item.cat === 'Pratos diários' && item.groups.length === 0)
  .map(item => buildLine({ id: item.id, picks: [], quantity: 1 }))
  .sort((a, b) => a.cents - b.cents);

const naturalJuices = items.filter(item => (
  item.cat === 'Sucos naturais' && item.groups.length === 2 &&
  item.groups[0][0] === 'Base' && item.groups[0][1].includes('Água') &&
  item.groups[1][0] === 'Adicional' && item.groups[1][1].includes('Sem adicional')
)).map(item => buildLine({ id: item.id, picks: ['Água', 'Sem adicional'], quantity: 1 }));

const softDrinks = items.filter(item => item.cat === 'Refrigerantes' && !item.groups.length)
  .map(item => buildLine({ id: item.id, picks: [], quantity: 1 }));

export const lunchDrinks = [...naturalJuices, ...softDrinks];

export function lunchSuggestions(drink, budget) {
  return lunchDishes.filter(dish => dish.cents + drink.cents <= budget);
}
