/* ============================================================
   Форма заказа дисков
   Настройки — в блоке CONFIG ниже. Цены указаны для примера.
   ============================================================ */
const CONFIG = {
  // Куда приходят заказы (адрес из страницы «Контакты»)
  email: 'example@mail.ru',

  // Необязательно. Если указать адрес формы Formspree (https://formspree.io)
  // или другого сервиса приёма форм, заказы будут уходить на него напрямую,
  // без открытия почтовой программы. Пример: 'https://formspree.io/f/xxxxxxxx'
  endpoint: '',

  currency: '₽',
  maxQty: 20,

  albums: [
    { id: 'kind-of-blue',  title: 'Miles Davis — Kind of Blue (1959)' },
    { id: 'sgt-pepper',    title: "The Beatles — Sgt. Pepper's Lonely Hearts Club Band (1967)" },
    { id: 'whats-going-on',title: "Marvin Gaye — What's Going On (1971)" },
    { id: 'dark-side',     title: 'Pink Floyd — The Dark Side of the Moon (1973)' },
    { id: 'thriller',      title: 'Michael Jackson — Thriller (1982)' },
    { id: 'nevermind',     title: 'Nirvana — Nevermind (1991)' },
    { id: 'ok-computer',   title: 'Radiohead — OK Computer (1997)' },
    { id: 'pimp-butterfly',title: 'Kendrick Lamar — To Pimp a Butterfly (2015)' }
  ],

  formats: [
    { id: 'cd',    title: 'CD', price: 990 },
    { id: 'vinyl', title: 'Винил (LP)', price: 3490 }
  ],

  delivery: [
    { id: 'pickup',  title: 'Самовывоз',       note: 'Бесплатно',            price: 0,   needsAddress: false },
    { id: 'courier', title: 'Курьером',        note: 'По городу, 1–2 дня',   price: 350, needsAddress: true },
    { id: 'post',    title: 'Почтой России',   note: 'По России, 5–10 дней', price: 300, needsAddress: true }
  ],

  freeDeliveryFrom: 5000 // бесплатная доставка от этой суммы (0 — отключить)
};

(function () {
  'use strict';

  const $ = (s, r) => (r || document).querySelector(s);
  const fmt = n => n.toLocaleString('ru-RU') + '\u00a0' + CONFIG.currency;
  const byId = (arr, id) => arr.find(x => x.id === id);

  const form = $('#order-form');
  const itemsBox = $('#items');
  const doneBox = $('#done');
  let uid = 0;
  let lastOrder = null;

  /* ---------- позиции заказа ---------- */
  function option(v, t) {
    const o = document.createElement('option');
    o.value = v; o.textContent = t;
    return o;
  }

  function addItem(preset) {
    const n = ++uid;
    const el = document.createElement('div');
    el.className = 'item';
    el.innerHTML =
      '<div class="field"><label for="album-' + n + '">Альбом</label>' +
      '<select id="album-' + n + '" data-k="album"></select><span class="err"></span></div>' +
      '<div class="field"><label for="format-' + n + '">Формат</label>' +
      '<select id="format-' + n + '" data-k="format"></select></div>' +
      '<div class="field"><label for="qty-' + n + '">Кол-во</label>' +
      '<input id="qty-' + n + '" data-k="qty" type="number" min="1" max="' + CONFIG.maxQty + '" step="1" value="1" inputmode="numeric"><span class="err"></span></div>' +
      '<div class="line-total"><button type="button" class="remove">Убрать</button><span>Сумма: <b data-k="sum">0 ' + CONFIG.currency + '</b></span></div>';

    const album = $('[data-k=album]', el);
    album.appendChild(option('', 'Выберите альбом…'));
    CONFIG.albums.forEach(a => album.appendChild(option(a.id, a.title)));
    const format = $('[data-k=format]', el);
    CONFIG.formats.forEach(f => format.appendChild(option(f.id, f.title + ' — ' + fmt(f.price))));

    if (preset && preset.album) album.value = preset.album;
    itemsBox.appendChild(el);
    refreshRemoveButtons();
    recalc();
    return el;
  }

  function refreshRemoveButtons() {
    const rows = itemsBox.querySelectorAll('.item');
    rows.forEach(r => { $('.remove', r).hidden = rows.length < 2; });
  }

  function readItems() {
    return Array.from(itemsBox.querySelectorAll('.item')).map(el => {
      const album = byId(CONFIG.albums, $('[data-k=album]', el).value);
      const format = byId(CONFIG.formats, $('[data-k=format]', el).value);
      const qty = parseInt($('[data-k=qty]', el).value, 10);
      return { el, album, format, qty, sum: (format && qty > 0) ? format.price * qty : 0 };
    });
  }

  /* ---------- доставка ---------- */
  function buildDelivery() {
    const box = $('#delivery-choices');
    CONFIG.delivery.forEach((d, i) => {
      const lab = document.createElement('label');
      lab.className = 'choice';
      lab.innerHTML = '<input type="radio" name="delivery" value="' + d.id + '"' + (i === 0 ? ' checked' : '') + '><span></span>';
      const sp = $('span', lab);
      sp.textContent = d.title;
      const sm = document.createElement('small');
      sm.textContent = d.note + (d.price ? ' · ' + fmt(d.price) : '');
      sp.appendChild(sm);
      box.appendChild(lab);
    });
  }

  const currentDelivery = () =>
    byId(CONFIG.delivery, (form.querySelector('input[name=delivery]:checked') || {}).value) || CONFIG.delivery[0];

  function deliveryCost(goods) {
    const d = currentDelivery();
    if (!d.price) return 0;
    if (CONFIG.freeDeliveryFrom && goods >= CONFIG.freeDeliveryFrom) return 0;
    return d.price;
  }

  /* ---------- итог ---------- */
  function recalc() {
    const rows = readItems();
    let goods = 0;
    rows.forEach(r => {
      goods += r.sum;
      $('[data-k=sum]', r.el).textContent = fmt(r.sum);
    });
    const d = currentDelivery();
    const dc = goods > 0 ? deliveryCost(goods) : 0;
    $('#total').textContent = fmt(goods + dc);
    let note = 'Товары: ' + fmt(goods);
    if (goods > 0 && d.price) note += dc ? ' + доставка ' + fmt(dc) : ' · доставка бесплатно';
    $('#total-note').textContent = note;
    $('#address-field').hidden = !d.needsAddress;
  }

  /* ---------- валидация ---------- */
  function setError(field, msg) {
    const box = field.closest('.field, .check');
    const err = $('.err', box);
    if (msg) { box.classList.add('invalid'); if (err) err.textContent = msg; }
    else { box.classList.remove('invalid'); }
    return !msg;
  }

  function validate() {
    const bad = [];
    const check = (input, msg) => { if (!setError(input, msg)) bad.push(input); };

    readItems().forEach(r => {
      check($('[data-k=album]', r.el), r.album ? '' : 'Выберите альбом');
      const okQty = Number.isInteger(r.qty) && r.qty >= 1 && r.qty <= CONFIG.maxQty;
      check($('[data-k=qty]', r.el), okQty ? '' : 'От 1 до ' + CONFIG.maxQty);
    });

    const name = $('#name').value.trim();
    check($('#name'), name.length >= 2 ? '' : 'Укажите имя');

    const digits = $('#phone').value.replace(/\D/g, '');
    const phoneOk = /^[\d\s()+\-]+$/.test($('#phone').value) && digits.length >= 10 && digits.length <= 15;
    check($('#phone'), phoneOk ? '' : 'Введите телефон полностью, например +7 900 000-00-00');

    const em = $('#email').value.trim();
    check($('#email'), /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(em) ? '' : 'Введите корректный e-mail');

    if (currentDelivery().needsAddress) {
      check($('#address'), $('#address').value.trim().length >= 8 ? '' : 'Укажите полный адрес доставки');
    } else { setError($('#address'), ''); }

    check($('#consent'), $('#consent').checked ? '' : 'Нужно согласие');

    return bad;
  }

  /* ---------- текст заказа ---------- */
  function buildOrder() {
    const rows = readItems();
    const goods = rows.reduce((s, r) => s + r.sum, 0);
    const d = currentDelivery();
    const dc = deliveryCost(goods);
    const now = new Date();
    const p2 = n => String(n).padStart(2, '0');
    const number = 'M-' + now.getFullYear() + p2(now.getMonth() + 1) + p2(now.getDate()) + '-' +
                   String(Math.floor(Math.random() * 900) + 100);

    const lines = [];
    lines.push('Заказ № ' + number);
    lines.push('Дата: ' + p2(now.getDate()) + '.' + p2(now.getMonth() + 1) + '.' + now.getFullYear() + ' ' + p2(now.getHours()) + ':' + p2(now.getMinutes()));
    lines.push('');
    lines.push('Состав заказа:');
    rows.forEach((r, i) => {
      lines.push((i + 1) + '. ' + r.album.title + ' — ' + r.format.title + ' × ' + r.qty + ' = ' + fmt(r.sum));
    });
    lines.push('');
    lines.push('Товары: ' + fmt(goods));
    lines.push('Получение: ' + d.title + (dc ? ' (' + fmt(dc) + ')' : ''));
    if (d.needsAddress) lines.push('Адрес: ' + $('#address').value.trim());
    lines.push('ИТОГО: ' + fmt(goods + dc));
    lines.push('');
    lines.push('Имя: ' + $('#name').value.trim());
    lines.push('Телефон: ' + $('#phone').value.trim());
    lines.push('E-mail: ' + $('#email').value.trim());
    const c = $('#comment').value.trim();
    if (c) lines.push('Комментарий: ' + c);

    return {
      number, text: lines.join('\n'),
      data: {
        number, total: goods + dc, delivery: d.title,
        address: d.needsAddress ? $('#address').value.trim() : '',
        name: $('#name').value.trim(), phone: $('#phone').value.trim(), email: $('#email').value.trim(),
        comment: c,
        items: rows.map(r => ({ album: r.album.title, format: r.format.title, qty: r.qty, sum: r.sum }))
      }
    };
  }

  const mailtoHref = o =>
    'mailto:' + CONFIG.email +
    '?subject=' + encodeURIComponent('Заказ дисков № ' + o.number) +
    '&body=' + encodeURIComponent(o.text.replace(/\n/g, '\r\n'));

  /* ---------- отправка ---------- */
  function showError(msg) {
    const e = $('#form-error');
    e.textContent = msg;
    e.classList.toggle('show', !!msg);
  }

  function showDone(order, mode) {
    lastOrder = order;
    $('#done-title').textContent = 'Заказ № ' + order.number;
    $('#done-text').textContent = mode === 'sent'
      ? 'Спасибо! Заказ отправлен. Мы свяжемся с вами по указанным контактам.'
      : 'Откроется ваша почтовая программа с готовым письмом — проверьте и нажмите «Отправить». ' +
        'Если письмо не открылось, нажмите кнопку ниже или скопируйте заказ и отправьте его на ' + CONFIG.email + '.';
    $('#done-summary').textContent = order.text;
    const a = $('#done-mail');
    a.href = mailtoHref(order);
    a.hidden = (mode === 'sent');
    form.hidden = true;
    doneBox.classList.add('show');
    doneBox.focus();
    window.scrollTo({ top: doneBox.offsetTop - 120, behavior: 'smooth' });
  }

  form.addEventListener('submit', async function (ev) {
    ev.preventDefault();
    showError('');
    if ($('#website').value) return;           // ловушка для ботов

    const bad = validate();
    if (bad.length) {
      showError('Проверьте поля, отмеченные красным.');
      bad[0].focus();
      return;
    }

    const order = buildOrder();
    const btn = $('#submit');

    if (CONFIG.endpoint) {
      btn.disabled = true; btn.textContent = 'Отправляем…';
      try {
        const res = await fetch(CONFIG.endpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify(Object.assign({ message: order.text }, order.data))
        });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        showDone(order, 'sent');
      } catch (e) {
        showError('Не удалось отправить заказ. Проверьте интернет и попробуйте ещё раз или напишите нам на странице «Контакты».');
      } finally {
        btn.disabled = false; btn.textContent = 'Отправить заказ';
      }
    } else {
      showDone(order, 'mailto');
      window.location.href = mailtoHref(order);
    }
  });

  /* ---------- служебное ---------- */
  $('#add-item').addEventListener('click', () => {
    const el = addItem();
    $('[data-k=album]', el).focus();
  });

  itemsBox.addEventListener('click', e => {
    if (e.target.classList.contains('remove')) {
      e.target.closest('.item').remove();
      refreshRemoveButtons();
      recalc();
    }
  });

  form.addEventListener('input', e => {
    if (e.target.closest('.field, .check')) setError(e.target, '');
    recalc();
  });
  form.addEventListener('change', recalc);

  $('#done-copy').addEventListener('click', async function () {
    const t = lastOrder ? lastOrder.text : '';
    try { await navigator.clipboard.writeText(t); this.textContent = 'Скопировано ✓'; }
    catch (e) {
      const r = document.createRange(); r.selectNodeContents($('#done-summary'));
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
      this.textContent = 'Выделено — нажмите Ctrl+C';
    }
    setTimeout(() => { this.textContent = 'Скопировать заказ'; }, 2500);
  });

  $('#done-new').addEventListener('click', () => {
    doneBox.classList.remove('show');
    form.reset();
    itemsBox.innerHTML = '';
    addItem();
    form.hidden = false;
    recalc();
    window.scrollTo({ top: 0, behavior: 'smooth' });
  });

  /* ---------- старт ---------- */
  buildDelivery();
  addItem();
  recalc();
})();
