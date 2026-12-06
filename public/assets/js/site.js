
(() => {
  const CFG = window.KANDAKOV_CONFIG || {};
  const qs = (s, root=document) => root.querySelector(s);
  const qsa = (s, root=document) => [...root.querySelectorAll(s)];

  qsa("[data-year]").forEach(el => el.textContent = new Date().getFullYear());

  // Keep the cookie policy reachable from every page that uses the shared footer.
  qsa(".footer-links").forEach(links => {
    if (!qs('a[href="cookies.html"]', links)) {
      const clubTerms = qs('a[href="club-terms.html"]', links);
      const cookieLink = document.createElement("a");
      cookieLink.href = "cookies.html";
      cookieLink.textContent = "Политика использования cookie";
      links.insertBefore(cookieLink, clubTerms || null);
    }
  });

  // The site uses localStorage for this acknowledgement and, on questionnaire
  // pages, for an unfinished draft kept only on the user's device. Analytics
  // and advertising tools must not be loaded without a separate opt-in choice.
  const cookieChoiceKey = "mk_cookie_notice_v2";
  if (!localStorage.getItem(cookieChoiceKey)) {
    const notice = document.createElement("section");
    notice.className = "cookie-notice";
    notice.setAttribute("aria-label", "Уведомление о данных в браузере");
    notice.innerHTML = `
      <div>
        <p>Браузер сохраняет черновик анкеты и отметку о закрытии этого уведомления.</p>
      </div>
      <div class="cookie-actions">
        <a href="cookies.html">Подробнее</a>
        <button type="button" class="btn btn-gold" data-cookie-dismiss>Понятно</button>
      </div>`;
    document.body.appendChild(notice);
    qs("[data-cookie-dismiss]", notice).addEventListener("click", () => {
      localStorage.setItem(cookieChoiceKey, "acknowledged");
      notice.remove();
    });
  }

  // Mobile menu
  const menuBtn = qs(".menu-btn");
  const desktopNav = qs(".desktop-nav");
  if (menuBtn && desktopNav) {
    const drawer = document.createElement("div");
    drawer.className = "mobile-drawer";
    drawer.innerHTML = `
      <div class="drawer-backdrop" data-menu-close></div>
      <aside class="drawer-panel" aria-label="Мобильное меню">
        <button class="drawer-close" type="button" data-menu-close aria-label="Закрыть меню">×</button>
        <a class="drawer-brand" href="index.html">
          <span class="logo-shell"><img src="assets/img/logo.png" alt=""></span>
          <span><strong>МЕТОД КАНДАКОВА</strong><small>ОФИЦИАЛЬНЫЙ САЙТ</small></span>
        </a>
        <nav class="drawer-links">${desktopNav.innerHTML}</nav>
      </aside>`;
    document.body.appendChild(drawer);
    const closeMenu = () => document.body.classList.remove("menu-open");
    menuBtn.addEventListener("click", () => document.body.classList.add("menu-open"));
    qsa("[data-menu-close]", drawer).forEach(el => el.addEventListener("click", closeMenu));
    qsa("a", drawer).forEach(el => el.addEventListener("click", closeMenu));
    document.addEventListener("keydown", e => { if (e.key === "Escape") closeMenu(); });
  }

  // Checkout shell. Until online payment is connected, it routes the user to
  // direct contact without collecting personal data on this site.
  const layer = document.createElement("div");
  layer.className = "checkout-layer";
  layer.style.zIndex = "1001";
  layer.innerHTML = `
    <div class="checkout-backdrop" data-checkout-close></div>
    <div class="checkout-card" role="dialog" aria-modal="true" aria-labelledby="checkout-title">
      <button class="checkout-close" data-checkout-close type="button" aria-label="Закрыть">×</button>
      <div class="eyebrow">Оформление</div>
      <h3 id="checkout-title">Заказ</h3>
      <div class="checkout-price" id="checkout-price"></div>
      <div id="checkout-email-wrap" hidden style="margin:16px 0">
        <label for="checkout-email">Почта для персональной анкеты и результата</label>
        <input id="checkout-email" type="email" autocomplete="email" maxlength="254" placeholder="name@example.com" style="display:block;width:100%;box-sizing:border-box;margin-top:8px;padding:12px;background:#111;color:#fff;border:1px solid #bfa15b;border-radius:8px">
        <small>Проверьте адрес: после оплаты на него придёт ссылка на анкету.</small>
      </div>
      <label class="checkline">
        <input type="checkbox" id="accept-offer">
        <span>Я принимаю <a href="offer.html" target="_blank" rel="noopener">Публичную оферту</a>.</span>
      </label>
      <label class="checkline">
        <input type="checkbox" id="accept-pd">
        <span>Я ознакомлен(а) с <a href="privacy.html" target="_blank" rel="noopener">Политикой обработки персональных данных</a>. Отдельное согласие будет зафиксировано при заполнении анкеты.</span>
      </label>
      <div class="checkout-note" id="recurring-note"></div>
      <div class="checkout-message" id="checkout-error" role="alert" style="margin:0 0 14px"></div>
      <button class="btn btn-gold" id="checkout-go" type="button" aria-disabled="true">Продолжить оформление</button>
      <div class="checkout-message" id="checkout-message"></div>
    </div>`;
  document.body.appendChild(layer);
  const checkoutCard = qs('.checkout-card', layer);
  checkoutCard.style.overflowY = 'auto';
  checkoutCard.style.overscrollBehavior = 'contain';
  checkoutCard.style.webkitOverflowScrolling = 'touch';

  function sizeCheckout() {
    const height = window.visualViewport?.height ?? window.innerHeight;
    checkoutCard.style.maxHeight = Math.max(0, height - 36) + 'px';
  }
  window.addEventListener('resize', sizeCheckout);
  window.visualViewport?.addEventListener('resize', sizeCheckout);


  const title = qs("#checkout-title", layer);
  const price = qs("#checkout-price", layer);
  const offer = qs("#accept-offer", layer);
  const pd = qs("#accept-pd", layer);
  const recurring = qs("#recurring-note", layer);
  const go = qs("#checkout-go", layer);
  const msg = qs("#checkout-message", layer);
  const checkoutError = qs("#checkout-error", layer);
  const checkoutEmail=qs('#checkout-email',layer);
  const emailWrap=qs('#checkout-email-wrap',layer);
  let requestKey=null;
  let pendingCheckout=null;

  function createRequestKey() {
    const api=window.crypto;
    if (typeof api?.randomUUID === 'function') return api.randomUUID();
    const bytes=api.getRandomValues(new Uint8Array(16));
    return Array.from(bytes,byte=>byte.toString(16).padStart(2,'0')).join('');
  }
  const automaticCheckout=()=>CFG.checkout?.enabled===true&&(current==='pkch'||(current==='spkch'&&CFG.checkout?.spkchEnabled===true));

  const paymentMap = () => ({
    // Public Robokassa checkout URL is also kept here as a safe fallback so
    // an older cached config can never send a PKCH buyer to contacts.
    pkch: CFG.payments?.pkch || CFG.prodamus?.pkch || "https://auth.robokassa.ru/merchant/Invoice/l0zaYrL8IUC4kF9MHhYCMQ",
    spkch: CFG.checkout?.spkchEnabled===true ? (CFG.payments?.spkch || '') : '',
    clubMonthly: CFG.payments?.clubMonthly || CFG.prodamus?.clubMonthly || "",
    clubAnnual: CFG.payments?.clubAnnual || CFG.prodamus?.clubAnnual || ""
  });

  function updateGo(){
    const ok = !pendingCheckout && offer.checked && pd.checked && (!automaticCheckout()||(checkoutEmail.value.trim()&&checkoutEmail.checkValidity()));
    go.setAttribute("aria-disabled", ok ? "false" : "true");
    go.disabled=!ok;
  }
  offer.addEventListener("change", updateGo);
  pd.addEventListener("change", updateGo);
  checkoutEmail.addEventListener('input',()=>{requestKey=null;updateGo();});

  let current = null;
  function closeCheckout(){
    pendingCheckout?.abort();
    pendingCheckout=null;
    layer.classList.remove("open");
    document.body.classList.remove("modal-open");
    current = null;
  }
  qsa("[data-checkout-close]", layer).forEach(el => el.addEventListener("click", closeCheckout));

  qsa("[data-checkout]").forEach(btn => {
    btn.addEventListener("click", e => {
      e.preventDefault();
      current = btn.dataset.checkout;
      requestKey=null;
      emailWrap.hidden=!automaticCheckout();
      title.textContent = btn.dataset.title || "Оформление";
      price.textContent = btn.dataset.price || "";
      offer.checked = false;
      pd.checked = false;
      updateGo();
      msg.classList.remove("show");
      msg.textContent = "";
      checkoutError.classList.remove("show");
      checkoutError.textContent = "";
      const hasPaymentLink = Boolean(paymentMap()[current]);
      recurring.textContent = btn.dataset.recurring === "true"
        ? "Перед оформлением ежемесячного участия вы отдельно увидите сумму, периодичность и условия автопродления."
        : hasPaymentLink
          ? "После оплаты Александр Кандаков свяжется с вами, чтобы получить необходимые данные."
          : "После подтверждения условий вы увидите контакты для оформления заказа.";
      if(automaticCheckout())recurring.textContent='После подтверждения оплаты на указанную почту придёт персональная ссылка на анкету '+(current==='spkch'?'СПКЧ. Для подготовки стратегии нужна ваша готовая ПКЧ.':'ПКЧ.');
      go.textContent = hasPaymentLink ? "Перейти к оплате" : "Показать контакты";
      layer.classList.add("open");
      sizeCheckout();
      checkoutCard.scrollTop = 0;
      document.body.classList.add("modal-open");
    });
  });

  go.addEventListener("click", async () => {
    if (go.getAttribute("aria-disabled") === "true") return;
    if(automaticCheckout()) {
      const controller=new AbortController();
      pendingCheckout=controller;
      updateGo();
      go.textContent='Создаём заказ…';
      checkoutError.classList.remove('show');
      const timeout=setTimeout(()=>controller.abort(),15000);
      try {
        requestKey ||= createRequestKey();
        const response=await fetch(CFG.checkout.endpoint+'?action=checkout',{
          method:'POST',headers:{'content-type':'text/plain;charset=UTF-8'},signal:controller.signal,
          body:JSON.stringify({product:current,email:checkoutEmail.value.trim(),requestKey,acceptOffer:offer.checked,acceptPrivacy:pd.checked})
        });
        const result=await response.json();
        if(pendingCheckout!==controller)return;
        if(!response.ok||!result.ok)throw Error(result.error||'checkout_unavailable');
        if(result.alreadyPaid){window.location.href='checkout-status.html?order='+encodeURIComponent(result.order)+'&key='+encodeURIComponent(result.statusToken);return;}
        if(result.action!=='https://auth.robokassa.ru/Merchant/Index.aspx'||result.method!=='POST'||!result.fields)throw Error('checkout_unavailable');
        const form=document.createElement('form');form.method='POST';form.action=result.action;
        Object.entries(result.fields).forEach(([name,value])=>{const input=document.createElement('input');input.type='hidden';input.name=name;input.value=String(value);form.appendChild(input);});
        document.body.appendChild(form);form.submit();
      }catch(error){
        if(pendingCheckout!==controller)return;
        checkoutError.textContent=controller.signal.aborted
          ? 'Сервис оплаты не ответил вовремя. Попробуйте ещё раз: повторный запрос использует тот же заказ.'
          : error.message==='invalid_email'
            ? 'Проверьте адрес электронной почты.'
            : 'Не удалось подготовить оплату. Попробуйте ещё раз: повторный запрос использует тот же заказ.';
        checkoutError.classList.add('show');
        pendingCheckout=null;
        go.textContent='Перейти к оплате';
        updateGo();
        checkoutError.scrollIntoView({block:'nearest'});
      }finally{
        clearTimeout(timeout);
      }
      return;
    }
    const link = paymentMap()[current] || "";
    if (link) {
      window.location.href = link;
      return;
    }
    const telegram = CFG.contacts?.telegram || "https://t.me/alexandr_kandakov";
    const email = CFG.contacts?.email || "mailto:info@methodkandakov.com";
    msg.innerHTML = `Для оформления напишите Александру Кандакову через <a href="${telegram}" style="color:#f0d078;text-decoration:underline">Telegram</a> или <a href="${email}" style="color:#f0d078;text-decoration:underline">email</a>.`;
    msg.classList.add("show");
  });

  if (new URLSearchParams(window.location.search).get('checkout') === 'pkch' ||
      window.location.hash === '#pkch-order') {
    qs('[data-checkout="pkch"]')?.click();
  }

  const sourcePage = document.referrer && new URL(document.referrer);
  if (sourcePage && sourcePage.origin === window.location.origin &&
      /^\/spkch-demo(?:\.html)?\/?$/.test(sourcePage.pathname) &&
      /^\/spkch(?:\.html)?\/?$/.test(window.location.pathname)) {
    qs('[data-checkout="spkch"]')?.click();
  }

  // Legacy optional Prodamus widget loader. Retained for compatibility only.
  if (CFG.prodamusWidgetBaseUrl) {
    const base = String(CFG.prodamusWidgetBaseUrl).replace(/\/+$/,"");
    const script = document.createElement("script");
    script.src = base + "/widget.js";
    script.async = true;
    document.body.appendChild(script);
  }
})();
