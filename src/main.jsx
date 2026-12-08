import { startTransition, useEffect, useRef, useState, ViewTransition } from 'react';
import { createRoot } from 'react-dom/client';
import { ArrowUpRight, Check, CookingPot, MapPin, Menu, MessageCircle, Minus, Plus, RotateCcw, Search, ShoppingBag, X } from 'lucide-react';
import '@fontsource/barlow-condensed/latin-700.css';
import '@fontsource-variable/manrope/wght.css';
import { buildLine, categories, fold, items, loadLastOrder, lunchDrinks, lunchSuggestions, loadCart, mapUrl, orderUrl, parseChoice, price, saveCart, saveLastOrder, storeAddress, whatsappUrl } from './menu';
import { foodPhoto } from './food-photos';
import logo from './assets/logo.jpg';
import lunch from './assets/almoco.webp';
import './style.css';

function Modal({ title, children, onClose, drawer = false }) {
  const ref = useRef(null);
  useEffect(() => {
    const dialog = ref.current;
    dialog.showModal();
    return () => dialog.close();
  }, []);
  return (
    <dialog ref={ref} className={drawer ? 'drawer' : 'modal'} aria-labelledby="modal-title"
      onCancel={event => { event.preventDefault(); onClose(); }}
      onClick={event => { if (event.target === event.currentTarget) onClose(); }}>
      <div className="dialog-surface">
        <header className="dialog-head">
          <h2 id="modal-title">{title}</h2>
          <button type="button" className="icon-button" onClick={onClose} aria-label="Fechar"><X /></button>
        </header>
        {children}
      </div>
    </dialog>
  );
}

function Quantity({ value, onChange, name, min = 1 }) {
  return (
    <div className="quantity">
      <button type="button" className="icon-button" disabled={value <= min} onClick={() => onChange(-1)}
        aria-label={`Diminuir quantidade de ${name}`}><Minus /></button>
      <span aria-live="polite">{value}</span>
      <button type="button" className="icon-button" onClick={() => onChange(1)}
        aria-label={`Aumentar quantidade de ${name}`}><Plus /></button>
    </div>
  );
}

function ProductOptions({ item, onClose, onAdd }) {
  const [picks, setPicks] = useState(() => item.groups.map(([, choices]) => choices[0]));
  const [quantity, setQuantity] = useState(1);
  const line = buildLine({ id: item.id, picks, quantity });
  return (
    <Modal title={item.title} onClose={onClose}>
      {item.desc && <p className="muted product-description">{item.desc}</p>}
      <form onSubmit={event => { event.preventDefault(); onAdd(line); onClose(); }}>
        {item.groups.map(([group, choices], index) => (
          <fieldset key={group}>
            <legend>{group}</legend>
            {choices.map(choice => {
              const { label, cents } = parseChoice(choice);
              return (
                <label className="choice" key={choice}>
                  <input type="radio" name={`option-${index}`} checked={picks[index] === choice}
                    onChange={() => setPicks(current => current.map((value, i) => i === index ? choice : value))} />
                  <span>{label}</span>
                  {cents > 0 && <strong>+ {price(cents)}</strong>}
                </label>
              );
            })}
          </fieldset>
        ))}
        <div className="option-total">
          <Quantity value={quantity} name={item.title} onChange={delta => setQuantity(current => current + delta)} />
          <button className="button primary" type="submit">Adicionar · {price(line.cents * quantity)}</button>
        </div>
      </form>
    </Modal>
  );
}

function Cart({ lines, subtotal, onClose, onChange, onRemember }) {
  const [method, setMethod] = useState('Retirada');
  const [error, setError] = useState('');
  function checkout(event) {
    event.preventDefault();
    const fields = Object.fromEntries([...new FormData(event.currentTarget)].map(([key, value]) => [key, value.trim()]));
    if (!fields.customer || (method === 'Entrega' && !fields.address)) {
      setError(!fields.customer ? 'Informe seu nome.' : 'Informe o endereço de entrega.');
      event.currentTarget.elements.namedItem(!fields.customer ? 'customer' : 'address').focus();
      return;
    }
    setError('');
    onRemember(lines);
    window.open(orderUrl(lines, subtotal, { ...fields, method }), '_blank', 'noopener,noreferrer');
  }
  return (
    <Modal title="Sua sacola" drawer onClose={onClose}>
      {lines.length === 0 ? (
        <div className="empty"><ShoppingBag /><h3>Sua sacola está vazia</h3><button className="button primary" onClick={onClose}>Voltar ao cardápio</button></div>
      ) : (
        <>
          <ul className="cart-items">
            {lines.map(line => (
              <li key={line.key}>
                <div>
                  <h3>{line.item.title}</h3>
                  <small>{line.item.cat}</small>
                  {line.picks.map((choice, index) => {
                    const { label } = parseChoice(choice);
                    return label === 'Sem adicional' ? null : <small key={index}>{line.item.groups[index][0]} · {label}</small>;
                  })}
                  <strong>{price(line.cents * line.quantity)}</strong>
                </div>
                <Quantity value={line.quantity} min={0} name={line.item.title} onChange={delta => onChange(line.key, delta)} />
              </li>
            ))}
          </ul>
          <div className="subtotal"><span>Subtotal dos itens</span><strong>{price(subtotal)}</strong></div>
          <form className="checkout" onSubmit={checkout}>
            <label>Nome<input name="customer" autoComplete="given-name" maxLength={60} required /></label>
            <fieldset className="method">
              <legend>Como quer receber?</legend>
              {['Retirada', 'Entrega'].map(value => (
                <label key={value} className="choice">
                  <input type="radio" name="method" value={value} checked={method === value} onChange={() => setMethod(value)} />
                  <span>{value}</span>
                </label>
              ))}
            </fieldset>
            {method === 'Entrega' && <label>Endereço de entrega<input name="address" autoComplete="street-address" maxLength={200} required /></label>}
            <label>Observações <span className="muted">(opcional)</span><textarea name="notes" rows={2} maxLength={300} /></label>
            {error && <p role="alert" className="error">{error}</p>}
            <button type="submit" className="button primary">Abrir pedido no WhatsApp <ArrowUpRight /></button>
            <p className="muted checkout-note">Confira o pedido e toque em Enviar no WhatsApp. A loja confirma a disponibilidade e a taxa de entrega.</p>
          </form>
        </>
      )}
    </Modal>
  );
}

function LunchBuilder({ onClose, onAdd }) {
  const [budget, setBudget] = useState('55');
  const [drinkId, setDrinkId] = useState(lunchDrinks[0].item.id);
  const drink = lunchDrinks.find(line => line.item.id === drinkId);
  const limit = /^\d{1,4}([,.]\d{1,2})?$/.test(budget.trim())
    ? Math.round(Number(budget.trim().replace(',', '.')) * 100)
    : 0;
  const meals = limit > 0 ? lunchSuggestions(drink, limit) : [];

  return (
    <Modal title="Almoço no seu orçamento" onClose={onClose}>
      <p className="muted">Escolha quanto quer gastar com prato e bebida. A taxa de entrega é confirmada pela loja.</p>
      <div className="lunch-fields">
        <label htmlFor="lunch-budget">Limite em reais</label>
        <div className="lunch-presets" aria-label="Limites sugeridos">
          {[45, 55, 70].map(value => <button key={value} type="button" aria-pressed={limit === value * 100}
            onClick={() => setBudget(String(value))}>R$ {value}</button>)}
        </div>
        <input id="lunch-budget" inputMode="decimal" value={budget} maxLength={7}
          onChange={event => setBudget(event.target.value)} />
        <label htmlFor="lunch-drink">Bebida</label>
        <select id="lunch-drink" value={drinkId} onChange={event => setDrinkId(event.target.value)}>
          {['Sucos naturais', 'Refrigerantes'].map(category => {
            const drinks = lunchDrinks.filter(line => line.item.cat === category);
            if (!drinks.length) return null;
            return <optgroup key={category} label={category === 'Sucos naturais' ? 'Sucos com água, sem adicional' : category}>
              {drinks.map(line => <option key={line.item.id} value={line.item.id}>{line.item.title} · {price(line.cents)}</option>)}
            </optgroup>;
          })}
        </select>
      </div>
      <p className="lunch-result-count" role="status">
        {!limit ? 'Informe um valor válido em reais.' : meals.length === 0 ? 'Nenhum prato com esta bebida cabe no limite.' : `${meals.length} ${meals.length === 1 ? 'combinação encontrada' : 'combinações encontradas'}`}
      </p>
      <ul className="lunch-results">
        {meals.map(dish => (
          <li key={dish.key}>
            <img className="food-photo" src={foodPhoto(dish.item)} alt="" width="64" height="64" loading="lazy" />
            <div className="lunch-meal">
              <h3>{dish.item.title}</h3>
              <p className="muted">Com {drink.item.cat === 'Sucos naturais' ? `suco de ${drink.item.title.toLocaleLowerCase('pt-BR')}` : drink.item.title}</p>
              <strong>{price(dish.cents + drink.cents)}</strong>
            </div>
            <button type="button" className="add" aria-label={`Adicionar ${dish.item.title} e ${drink.item.title}`}
              onClick={() => { onAdd([dish, drink]); onClose(); }}><Plus /><span>Adicionar</span></button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

const weekDays = ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado', 'Domingo'];

function dailyGroups(dishes) {
  const grouped = Object.fromEntries(weekDays.map(day => [day, []]));
  const undated = [];
  for (const item of dishes) {
    const [schedule, ...description] = item.desc.split(' • ');
    const days = schedule.split(' e ').map(fold);
    const matches = weekDays.filter(day => days.includes(fold(day)));
    if (!matches.length) undated.push(item);
    for (const day of matches) grouped[day].push({ ...item, desc: description.join(' • ') });
  }
  return [...Object.entries(grouped), ['Dia a confirmar', undated]].filter(([, dishes]) => dishes.length);
}

function MenuProduct({ item, showCategory, grouped, onChoose }) {
  const photo = foodPhoto(item);
  const Heading = grouped ? 'h4' : 'h3';
  return (
    <article className="product">
      {photo ? <img className="food-photo" src={photo} alt="" width="96" height="72" loading="lazy" decoding="async" /> : <div className="food-photo" aria-hidden="true" />}
      <div className="product-copy">
        {showCategory && <p className="product-category">{item.cat}</p>}
        <Heading>{item.title}</Heading>
        {item.desc && <p>{item.desc}</p>}
      </div>
      <div className="product-bottom">
        <span>{item.variable && <small>A partir de </small>}<strong>{price(item.cents)}</strong></span>
        <button className="add" aria-label={`Adicionar ${item.title}`} onClick={() => onChoose(item)}><Plus /><span>Adicionar</span></button>
      </div>
    </article>
  );
}

function App() {
  const [category, setCategory] = useState(categories[0]);
  const [search, setSearch] = useState('');
  const [cart, setCart] = useState(loadCart);
  const [lastOrder, setLastOrder] = useState(loadLastOrder);
  const [modal, setModal] = useState(null);
  const [notice, setNotice] = useState(null);
  const categoryTabs = useRef(null);
  const query = fold(search.trim());
  const filtered = items.filter(item => query ? item.search.includes(query) : !category || item.cat === category);
  const groups = !query && category === 'Pratos do dia' ? dailyGroups(filtered) : [[null, filtered]];
  const subtotal = cart.reduce((sum, line) => sum + line.cents * line.quantity, 0);
  const count = cart.reduce((sum, line) => sum + line.quantity, 0);

  useEffect(() => { saveCart(cart); }, [cart]);
  useEffect(() => {
    const tabs = categoryTabs.current;
    const active = tabs.querySelector('[aria-pressed="true"]');
    if (!active || tabs.scrollWidth <= tabs.clientWidth) return;

    const viewport = tabs.getBoundingClientRect();
    const bounds = active.getBoundingClientRect();
    if (bounds.left < viewport.left) tabs.scrollLeft += bounds.left - viewport.left;
    if (bounds.right > viewport.right) tabs.scrollLeft += bounds.right - viewport.right;
  }, [category, query]);
  useEffect(() => {
    if (!notice) return;
    const timeout = setTimeout(() => setNotice(null), 2800);
    return () => clearTimeout(timeout);
  }, [notice]);

  function chooseCategory(value) {
    startTransition(() => setCategory(value));
    setSearch('');
    const top = document.getElementById('cardapio');
    if (top.getBoundingClientRect().top < 0) top.scrollIntoView();
  }

  function addLines(lines, name) {
    setCart(current => {
      const updated = new Map(current.map(line => [line.key, line]));
      for (const line of lines) {
        const previous = updated.get(line.key);
        updated.set(line.key, previous ? { ...line, quantity: previous.quantity + line.quantity } : line);
      }
      return [...updated.values()];
    });
    setNotice({ name });
  }

  function chooseItem(item) {
    if (item.groups.length) setModal(item);
    else add(buildLine({ id: item.id, picks: [], quantity: 1 }));
  }

  function add(line) {
    addLines([line], line.item.title);
  }

  function change(key, delta) {
    setCart(current => current.flatMap(line => {
      if (line.key !== key) return [line];
      const quantity = line.quantity + delta;
      return quantity > 0 ? [{ ...line, quantity }] : [];
    }));
  }

  function rememberOrder(lines) {
    saveLastOrder(lines);
    setLastOrder(lines);
  }

  function repeatOrder() {
    addLines(lastOrder, 'Itens do último pedido');
    openCart();
  }

  function openCart() {
    setNotice(null);
    setModal('cart');
  }

  return (
    <>
      <header className="site-header">
        <div className="wrap header-inner">
          <img src={logo} alt="Manga e Laranja" width="132" height="54" />
          <div className="header-actions">
            <a href={mapUrl} target="_blank" rel="noopener noreferrer"><MapPin /> <span>Ver no mapa</span></a>
            <button className="button primary" onClick={openCart} aria-label={`Sacola, ${count} ${count === 1 ? "item" : "itens"}`}><ShoppingBag /> <span className="bag-label">Sacola</span><span className="bag-count">{count}</span></button>
          </div>
        </div>
      </header>
      <main>
        <section className="masthead" aria-labelledby="hero-title">
          <div className="wrap masthead-inner">
            <div className="masthead-copy">
              <h1 id="hero-title">Cardápio</h1>
              <p>Pratos, lanches e bebidas</p>
            </div>
            <img className="masthead-photo" src={lunch} fetchPriority="high" alt="" />
          </div>
        </section>
        {lunchDrinks.length > 0 && <div className="wrap lunch-entry">
          <CookingPot aria-hidden="true" />
          <div><h2>Almoço no seu orçamento</h2><p>Encontre um prato e uma bebida pelo valor que você quer gastar.</p></div>
          <button className="button primary" onClick={() => setModal('lunch')}>Montar almoço <ArrowUpRight /></button>
        </div>}
        {lastOrder.length > 0 && <section className="wrap repeat-entry" aria-labelledby="repeat-title">
          <RotateCcw aria-hidden="true" />
          <div className="repeat-copy">
            <h2 id="repeat-title">Pedir de novo</h2>
            <p>Último pedido aberto no WhatsApp</p>
            <ul>{lastOrder.map(line => (
              <li key={line.key}>
                {line.quantity}× {line.item.title}
                {line.picks.map((choice, index) => choice !== 'Sem adicional' && (
                  <small key={line.item.groups[index][0]}> · {parseChoice(choice).label}</small>
                ))}
              </li>
            ))}</ul>
          </div>
          <div className="repeat-actions">
            <button className="button primary" onClick={repeatOrder}>Adicionar à sacola</button>
            <button className="forget-order" onClick={() => rememberOrder([])}>Esquecer pedido salvo</button>
          </div>
        </section>}
        <div id="cardapio" className="wrap menu-layout">
          <aside className="category-sidebar">
            <button className="icon-button category-menu-button" aria-label="Ver todas as categorias" aria-haspopup="dialog" onClick={() => setModal('categories')}><Menu /></button>
            <nav className="categories" ref={categoryTabs} aria-label="Categorias do cardápio">
              <h2>Categorias</h2>
              {[null, ...categories].map(name => (
                <button key={name ?? 'all'} aria-pressed={!query && category === name} onClick={() => chooseCategory(name)}>
                  {name ?? 'Todos os itens'}<ArrowUpRight />
                </button>
              ))}
            </nav>
          </aside>
          <section className="catalog" aria-label="Itens do cardápio">
            <div className="search">
              <Search aria-hidden="true" />
              <input type="search" value={search} onChange={event => setSearch(event.target.value)}
                aria-label="Buscar no cardápio" placeholder="Buscar no cardápio" />
              {search && <button className="icon-button" onClick={() => setSearch('')} aria-label="Limpar busca"><X /></button>}
            </div>
            <div className="results-heading">
              <h2>{query ? 'Resultados da busca' : category ?? 'Todos os itens'}</h2>
              <span role="status">{filtered.length} {filtered.length === 1 ? 'item' : 'itens'}</span>
            </div>
            {filtered.length > 0 && <p className="photo-note">Fotos ilustrativas. Algumas representam a categoria.</p>}
            <ViewTransition key={category ?? 'all'} default="none" enter="catalog-change" exit="catalog-change">
              <div className="products">
                {groups.map(([day, dishes]) => (
                  <div className={day ? 'menu-day' : undefined} key={day ?? 'items'}>
                    {day && <h3>{day}</h3>}
                    {dishes.map(item => <MenuProduct key={item.id} item={item} showCategory={!category || Boolean(query)} grouped={Boolean(day)} onChoose={chooseItem} />)}
                  </div>
                ))}
              </div>
            </ViewTransition>
            {!filtered.length && <div className="empty"><Search /><h3>Nenhum item encontrado</h3><button className="button primary" onClick={() => setSearch('')}>Limpar busca</button></div>}
          </section>
        </div>
      </main>
      <footer className="site-footer">
        <div className="wrap footer-layout">
          <div className="footer-brand">
            <strong>Manga e Laranja</strong>
            <p>Pratos, lanches e bebidas</p>
          </div>
          <section aria-labelledby="footer-location">
            <h2 id="footer-location">Onde estamos</h2>
            <address>
              {storeAddress.map(line => <div key={line}>{line}</div>)}
            </address>
            <a href={mapUrl} target="_blank" rel="noopener noreferrer"><MapPin aria-hidden="true" /> Ver no mapa</a>
          </section>
          <section aria-labelledby="footer-orders">
            <h2 id="footer-orders">Pedidos e atendimento</h2>
            <p>Entrega e retirada</p>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer"><MessageCircle aria-hidden="true" /> Falar no WhatsApp</a>
          </section>
          <nav aria-label="Navegação do rodapé">
            <h2>Cardápio</h2>
            <a href="#cardapio">Ver itens <ArrowUpRight aria-hidden="true" /></a>
            <button type="button" onClick={openCart}>Abrir sacola <ShoppingBag aria-hidden="true" /></button>
          </nav>
        </div>
      </footer>
      <div className="feedback" role="status">{notice && <span><Check /> {notice.name} na sacola</span>}</div>
      {count > 0 && <div className="order-dock"><button className="button primary dock-button" onClick={openCart}><ShoppingBag /><span>Ver sacola · {count} {count === 1 ? 'item' : 'itens'}</span><strong>{price(subtotal)}</strong></button></div>}
      {modal === 'cart' && <Cart lines={cart} subtotal={subtotal} onClose={() => setModal(null)} onChange={change} onRemember={rememberOrder} />}
      {modal === 'lunch' && <LunchBuilder onAdd={lines => addLines(lines, 'Almoço')} onClose={() => setModal(null)} />}
      {modal === 'categories' && <Modal title="Categorias" onClose={() => setModal(null)}>
        <div className="category-directory">
          {[null, ...categories].map(name => (
            <button key={name ?? 'all'} aria-pressed={!query && category === name} onClick={() => {
              setModal(null);
              chooseCategory(name);
            }}>{name ?? 'Todos os itens'}<ArrowUpRight aria-hidden="true" /></button>
          ))}
        </div>
      </Modal>}
      {modal && typeof modal === 'object' && <ProductOptions item={modal} onAdd={add} onClose={() => setModal(null)} />}
    </>
  );
}

createRoot(document.getElementById('root')).render(<App />);
