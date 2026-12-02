(() => {
  "use strict";

  const COMBOS = {
    combo1: {
      id: "combo1",
      name: "Combo 1 lẻ 1 quần",
      price: 275000,
      ship: 20000,
      pantsCount: 1,
      shipLabel: "+ 20k ship"
    },
    combo2: {
      id: "combo2",
      name: "Combo 2 quần",
      price: 495000,
      ship: 0,
      pantsCount: 2,
      shipLabel: "Miễn ship"
    },
    combo3: {
      id: "combo3",
      name: "Combo 3 quần",
      price: 715000,
      ship: 0,
      pantsCount: 3,
      shipLabel: "Miễn ship"
    }
  };

  const COLOR_IMAGES = {
    "Xanh Sky": { img: "assets/images/xanh-sky.png", slideIndex: 0 },
    "Xám Khói": { img: "assets/images/xam-khoi.png", slideIndex: 1 },
    "Xanh Retro": { img: "assets/images/xanh-retro.png", slideIndex: 2 },
    "Đen Khói": { img: "assets/images/den-khoi.png", slideIndex: 3 }
  };

  const SIZE_HINTS = {
    "29": "160–180cm | 54–58kg",
    "30": "160–180cm | 58–63kg",
    "31": "160–185cm | 63–68kg",
    "32": "160–185cm | 68–73kg",
    "34": "160–185cm | 73–80kg"
  };

  const CART_STORAGE_KEY = "mino_jean_cart_v1";

  const state = {
    combo: "combo2",
    color: "Xanh Sky",
    size: "30",
    currentSlide: 0,
    cart: loadCart(),
    wishlistLiked: false,
    wishlistCount: 962
  };

  // S38 Meta events: isolate tracking failures from ordering.
  const S38_PIXEL_ID = '2109495603265529';
  const checkoutTracked = new Set();
  const purchaseTracked = new Set();
  function trackS38(eventName, params, eventID) {
    if (typeof window.fbq !== 'function') return false;
    try {
      const args = ['trackSingle', S38_PIXEL_ID, eventName, params];
      if (eventID) args.push({eventID});
      window.fbq(...args);
      return true;
    } catch { return false; }
  }
  function pixelParams(value, count) {
    return {content_ids:['S38'], content_type:'product', content_name:'Quần Jean Nam Baby Wash', currency:'VND', value, num_items:count};
  }
  function trackCheckout(prefix) {
    if (checkoutTracked.has(prefix)) return;
    const combo = COMBOS[state.combo];
    const cart = prefix === 'cart' ? calculateCartTotals() : null;
    if (cart && !cart.totalPants) return;
    if (trackS38('InitiateCheckout', pixelParams(cart ? cart.grandTotal : combo.price + combo.ship, cart ? cart.totalPants : combo.pantsCount))) checkoutTracked.add(prefix);
  }
  function trackConfirmedOrder(order) {
    const eventID = 'S38-' + order.orderCode;
    const key = 'mino_purchase_' + eventID;
    if (purchaseTracked.has(eventID)) return;
    try { if (sessionStorage.getItem(key)) return; } catch {}
    if (trackS38('Purchase', pixelParams(order.total, order.pantsCount), eventID)) {
      purchaseTracked.add(eventID);
      try { sessionStorage.setItem(key, '1'); } catch {}
    }
  }

  // Separate color and size for every pair in the selected bundle.
  const extraPairs = [];
  function selectedPairs() {
    const count = COMBOS[state.combo].pantsCount;
    while (extraPairs.length < count - 1) extraPairs.push({color: state.color, size: state.size});
    extraPairs.length = count - 1;
    return [{color: state.color, size: state.size}, ...extraPairs];
  }
  function variantSummary() {
    return selectedPairs().map((p,i) => `Quần ${i+1}: ${p.color} - Size ${p.size}`).join(' | ');
  }
  function orderColor() { const p = selectedPairs(); return p.length === 1 ? p[0].color : p.map((v,i)=>`Q${i+1}: ${v.color}`).join(' | '); }
  function orderSize() { const p = selectedPairs(); return p.length === 1 ? p[0].size : p.map((v,i)=>`Q${i+1}: ${v.size}`).join(' | '); }
  function ensureNote(prefix, id) {
    let input = document.getElementById(id);
    let group = input?.closest('.form-group');
    if (!input) {
      group = document.createElement('div'); group.className = 'form-group compact';
      group.innerHTML = `<label class="form-label" for="${id}">Ghi chú (không bắt buộc)</label><textarea id="${id}" class="form-input form-textarea" rows="2" placeholder="Ví dụ: Giao giờ hành chính"></textarea>`;
      input = group.querySelector('textarea');
    }
    group.style.display = 'block';
    group.querySelector('label').textContent = 'Ghi chú (không bắt buộc)';
    input.placeholder = 'Ví dụ: Giao giờ hành chính, gọi trước khi giao';
    document.getElementById(prefix+'Address').closest('.form-group').after(group);
  }
  function setupBundleControls() {
    ensureNote('inline','inlineMixNote'); ensureNote('popup','popupMixNote'); ensureNote('cart','cartOrderNote');
    for (const prefix of ['inline','popup']) {
      const colors = document.getElementById(prefix+'ColorGroup');
      const sizes = document.getElementById(prefix+'SizeGroup');
      const holder = document.createElement('div'); holder.id = prefix+'ExtraPairs';
      sizes.closest('.form-group').after(holder);
      holder.addEventListener('click', e => {
        const btn = e.target.closest('button[data-color],button[data-size]');
        if (!btn) return;
        const pair = extraPairs[Number(btn.closest('[data-pair]').dataset.pair)];
        if (!pair) return;
        if (btn.dataset.color) pair.color = btn.dataset.color;
        if (btn.dataset.size) pair.size = btn.dataset.size;
        syncVariantUI(false);
      });
      for (let i=0;i<2;i++) {
        const section = document.createElement('div'); section.dataset.pair = i;
        section.style.cssText = 'border:1px solid #e4e4e7;border-radius:12px;padding:10px;margin:8px 0 14px';
        const colorGroup = colors.cloneNode(true), sizeGroup = sizes.cloneNode(true);
        colorGroup.removeAttribute('id'); sizeGroup.removeAttribute('id');
        const label = document.createElement('div'); label.className='form-label'; label.textContent=`Quần ${i+2} – Chọn màu`;
        const sizeLabel = document.createElement('div'); sizeLabel.className='form-label'; sizeLabel.style.marginTop='10px'; sizeLabel.textContent=`Quần ${i+2} – Chọn size`;
        section.append(label,colorGroup,sizeLabel,sizeGroup); holder.append(section);
      }
    }
  }
  function syncBundleControls() {
    const pairs = selectedPairs();
    for (const prefix of ['inline','popup']) {
      for (const kind of ['Color','Size']) {
        const label = document.getElementById(prefix+kind+'Group').closest('.form-group').querySelector('label');
        const firstText = label.firstChild;
        if (firstText && firstText.nodeType === 3) firstText.nodeValue = `${prefix==='popup'?(kind==='Color'?'2. ':'3. '):''}${kind==='Color'?'Màu':'Size'} quần${pairs.length>1?' 1':''} `;
      }
      document.querySelectorAll('#'+prefix+'ExtraPairs > [data-pair]').forEach((section,i) => {
        const pair = extraPairs[i]; section.hidden = !pair; section.style.display = pair ? '' : 'none';
        if (!pair) return;
        section.querySelectorAll('[data-color],[data-size]').forEach(btn=>{
          const active = btn.dataset.color ? btn.dataset.color===pair.color : btn.dataset.size===pair.size;
          btn.classList.toggle('active',active); btn.setAttribute('aria-pressed',String(active));
        });
      });
    }
  }

  function formatVND(amount) {
    return amount.toLocaleString("vi-VN") + "đ";
  }

  function loadCart() {
    try {
      const raw = localStorage.getItem(CART_STORAGE_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch {
      return [];
    }
  }

  function saveCart() {
    try {
      localStorage.setItem(CART_STORAGE_KEY, JSON.stringify(state.cart));
    } catch {
      // Ignore storage quota errors
    }
  }

  // Toast helper
  let toastTimer = null;
  function showToast(msg) {
    const el = document.getElementById("toastMsg");
    el.textContent = msg;
    el.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove("show"), 2500);
  }

  // =====================================================
  // SYNC SELECTION ACROSS PAGE, INLINE FORM & ORDER POPUP
  // =====================================================
  function syncVariantUI(jumpSlide = false) {
    const comboObj = COMBOS[state.combo];
    const colorObj = COLOR_IMAGES[state.color];
    const totalWithShip = comboObj.price + comboObj.ship;

    // 1. Variant preview bar
    document.getElementById("variantBarSummary").textContent =
      `${comboObj.name} (${Math.round(comboObj.price / 1000)}k - ${comboObj.shipLabel.replace("+ ", "")}) • ${state.color} • Size ${state.size}`;

    document.querySelectorAll("#quickColorPreview .mini-color-chip").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.color === state.color);
    });

    // 2. Combo cards
    document.querySelectorAll(".combo-card").forEach((card) => {
      card.classList.toggle("active", card.dataset.combo === state.combo);
    });

    // 3. Size chart table rows
    document.querySelectorAll(".size-row").forEach((row) => {
      row.classList.toggle("active", row.dataset.size === state.size);
    });

    // 4. Inline form controls
    const inlineRadio = document.querySelector(`input[name="inlineCombo"][value="${state.combo}"]`);
    if (inlineRadio) inlineRadio.checked = true;

    document.querySelectorAll("#inlineColorGroup .swatch-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.color === state.color);
    });
    document.getElementById("inlineColorText").textContent = state.color;

    document.querySelectorAll("#inlineSizeGroup .size-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.size === state.size);
    });
    document.getElementById("inlineSizeText").textContent = `Size ${state.size} (${SIZE_HINTS[state.size]})`;

    syncBundleControls();

    // Inline summary box
    document.getElementById("inlineSumItem").textContent = `${comboObj.name} • ${variantSummary()}`;
    document.getElementById("inlineSumPrice").textContent = formatVND(comboObj.price);
    const inlineShipEl = document.getElementById("inlineSumShip");
    if (comboObj.ship === 0) {
      inlineShipEl.textContent = "Miễn ship (0đ)";
      inlineShipEl.className = "ship-free-txt";
    } else {
      inlineShipEl.textContent = formatVND(comboObj.ship);
      inlineShipEl.className = "";
    }
    document.getElementById("inlineSumTotal").textContent = formatVND(totalWithShip);

    // 5. Order Popup UI
    document.getElementById("popupThumbImg").src = colorObj.img;
    document.getElementById("popupPriceDisplay").textContent = formatVND(comboObj.price);
    const popupShipEl = document.getElementById("popupShipDisplay");
    if (comboObj.ship === 0) {
      popupShipEl.textContent = "Miễn phí vận chuyển";
      popupShipEl.classList.remove("paid");
    } else {
      popupShipEl.textContent = `+ ${formatVND(comboObj.ship)} phí ship (Combo 1 lẻ)`;
      popupShipEl.classList.add("paid");
    }
    document.getElementById("popupSelectedMeta").textContent =
      `Đã chọn: ${comboObj.name} • ${variantSummary()}`;
    document.getElementById("popupTotalBtn").textContent = formatVND(totalWithShip);

    document.querySelectorAll("#popupComboGroup .p-combo-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.combo === state.combo);
    });
    document.querySelectorAll("#popupColorGroup .p-color-btn").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.color === state.color);
    });
    document.querySelectorAll("#popupSizeGroup .size-pill").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.size === state.size);
    });

    if (jumpSlide && colorObj) {
      goToSlide(colorObj.slideIndex);
    }
  }

  // =====================================================
  // HERO CAROUSEL
  // =====================================================
  const track = document.getElementById("galleryTrack");
  const slides = document.querySelectorAll(".gallery-slide");
  const thumbs = document.querySelectorAll("#galleryThumbs .thumb-item");
  const counterEl = document.getElementById("galleryCounter");

  function goToSlide(index) {
    const total = slides.length;
    state.currentSlide = ((index % total) + total) % total;
    track.style.transform = `translateX(-${state.currentSlide * 100}%)`;
    counterEl.textContent = `${state.currentSlide + 1} / ${total}`;
    thumbs.forEach((t, i) => {
      const isActive = i === state.currentSlide;
      t.classList.toggle("active", isActive);
      if (isActive) {
        t.scrollIntoView({ behavior: "smooth", inline: "center", block: "nearest" });
      }
    });
  }

  document.getElementById("galleryPrev").addEventListener("click", () => goToSlide(state.currentSlide - 1));
  document.getElementById("galleryNext").addEventListener("click", () => goToSlide(state.currentSlide + 1));
  thumbs.forEach((thumb) => {
    thumb.addEventListener("click", () => goToSlide(Number(thumb.dataset.index)));
  });

  // Touch swipe on gallery
  let touchStartX = 0;
  const galleryViewport = document.getElementById("galleryViewport");
  galleryViewport.addEventListener("touchstart", (e) => {
    touchStartX = e.changedTouches[0].clientX;
  }, { passive: true });
  galleryViewport.addEventListener("touchend", (e) => {
    const diff = e.changedTouches[0].clientX - touchStartX;
    if (Math.abs(diff) > 40) {
      goToSlide(diff < 0 ? state.currentSlide + 1 : state.currentSlide - 1);
    }
  }, { passive: true });

  document.getElementById("btnJumpVideo").addEventListener("click", () => {
    document.getElementById("video-reels-section").scrollIntoView({ behavior: "smooth" });
  });

  // =====================================================
  // FLASH SALE COUNTDOWN
  // =====================================================
  let remainingSeconds = 1 * 3600 + 48 * 60 + 35;
  setInterval(() => {
    remainingSeconds = remainingSeconds > 0 ? remainingSeconds - 1 : 2 * 3600;
    const h = String(Math.floor(remainingSeconds / 3600)).padStart(2, "0");
    const m = String(Math.floor((remainingSeconds % 3600) / 60)).padStart(2, "0");
    const s = String(remainingSeconds % 60).padStart(2, "0");
    document.getElementById("cdHours").textContent = h;
    document.getElementById("cdMins").textContent = m;
    document.getElementById("cdSecs").textContent = s;
  }, 1000);

  // =====================================================
  // EVENT BINDINGS FOR VARIANT SELECTION
  // =====================================================
  document.querySelectorAll("#quickColorPreview .mini-color-chip").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.color = btn.dataset.color;
      syncVariantUI(true);
    });
  });

  document.querySelectorAll(".combo-card").forEach((card) => {
    card.addEventListener("click", () => {
      state.combo = card.dataset.combo;
      syncVariantUI(false);
      openOrderPopup();
    });
  });

  document.querySelectorAll(".size-row").forEach((row) => {
    row.addEventListener("click", () => {
      state.size = row.dataset.size;
      syncVariantUI(false);
      showToast(`Đã chọn Size ${state.size} (${SIZE_HINTS[state.size]})`);
    });
  });

  document.querySelectorAll('input[name="inlineCombo"]').forEach((radio) => {
    radio.addEventListener("change", () => {
      state.combo = radio.value;
      syncVariantUI(false);
    });
  });

  document.querySelectorAll("#inlineColorGroup .swatch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.color = btn.dataset.color;
      syncVariantUI(false);
    });
  });

  document.querySelectorAll("#inlineSizeGroup .size-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.size = btn.dataset.size;
      syncVariantUI(false);
    });
  });

  // Popup selectors
  document.querySelectorAll("#popupComboGroup .p-combo-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.combo = btn.dataset.combo;
      syncVariantUI(false);
    });
  });

  document.querySelectorAll("#popupColorGroup .p-color-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.color = btn.dataset.color;
      syncVariantUI(false);
    });
  });

  document.querySelectorAll("#popupSizeGroup .size-pill").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.size = btn.dataset.size;
      syncVariantUI(false);
    });
  });

  // =====================================================
  // POPUPS: ORDER POPUP, CART DRAWER, VIDEO MODAL, SUCCESS
  // =====================================================
  const orderPopupBackdrop = document.getElementById("orderPopupBackdrop");
  const cartBackdrop = document.getElementById("cartBackdrop");
  const videoBackdrop = document.getElementById("videoModalBackdrop");
  const successBackdrop = document.getElementById("successBackdrop");

  function openOrderPopup() {
    orderPopupBackdrop.classList.add("open");
    orderPopupBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeOrderPopup() {
    orderPopupBackdrop.classList.remove("open");
    orderPopupBackdrop.setAttribute("aria-hidden", "true");
  }

  function openCartDrawer() {
    renderCart();
    cartBackdrop.classList.add("open");
    cartBackdrop.setAttribute("aria-hidden", "false");
  }

  function closeCartDrawer() {
    cartBackdrop.classList.remove("open");
    cartBackdrop.setAttribute("aria-hidden", "true");
  }

  document.getElementById("btnOpenPopupFromVariant").addEventListener("click", openOrderPopup);
  document.getElementById("btnBottomBuyNow").addEventListener("click", openOrderPopup);
  document.getElementById("btnCloseOrderPopup").addEventListener("click", closeOrderPopup);
  orderPopupBackdrop.addEventListener("click", (e) => {
    if (e.target === orderPopupBackdrop) closeOrderPopup();
  });

  document.getElementById("btnShowSizeFromPopup").addEventListener("click", () => {
    closeOrderPopup();
    document.getElementById("size-chart-box").scrollIntoView({ behavior: "smooth" });
  });

  document.getElementById("btnHeaderCart").addEventListener("click", openCartDrawer);
  document.getElementById("btnBottomCart").addEventListener("click", openCartDrawer);
  document.getElementById("btnCloseCart").addEventListener("click", closeCartDrawer);
  cartBackdrop.addEventListener("click", (e) => {
    if (e.target === cartBackdrop) closeCartDrawer();
  });

  document.getElementById("btnEmptyChoose").addEventListener("click", () => {
    closeCartDrawer();
    openOrderPopup();
  });

  // =====================================================
  // CART LOGIC & SHIPPING CALCULATION
  // =====================================================
  function addCurrentSelectionToCart(mixNote = "") {
    const comboObj = COMBOS[state.combo];
    const cleanNote = mixNote.trim();
    const existing = state.cart.find(
      (item) =>
        item.comboId === state.combo &&
        item.color === orderColor() &&
        item.size === orderSize() &&
        (item.note || "") === cleanNote
    );

    if (existing) {
      existing.qty += 1;
    } else {
      state.cart.push({
        id: `${state.combo}-${Date.now()}-${Math.random().toString(36).slice(2,8)}`,
        comboId: state.combo,
        comboName: comboObj.name,
        color: orderColor(),
        size: orderSize(),
        unitPrice: comboObj.price,
        pantsCount: comboObj.pantsCount,
        img: COLOR_IMAGES[state.color].img,
        note: cleanNote,
        qty: 1
      });
    }

    saveCart();
    updateCartBadges();
    trackS38('AddToCart', pixelParams(comboObj.price, comboObj.pantsCount));
    showToast(`Đã thêm ${comboObj.name} (${state.color} - Size ${state.size}) vào giỏ`);
  }

  function calculateCartTotals() {
    let subtotal = 0;
    let totalPants = 0;
    let totalItems = 0;

    state.cart.forEach((item) => {
      subtotal += item.unitPrice * item.qty;
      totalPants += item.pantsCount * item.qty;
      totalItems += item.qty;
    });

    // Combo 1 lẻ 1 quần -> +20k ship; từ 2 quần trở lên (Combo 2, Combo 3, hoặc mua >=2 combo 1) -> Miễn ship
    const shipping = totalItems === 0 ? 0 : totalPants >= 2 ? 0 : 20000;
    return {
      subtotal,
      shipping,
      grandTotal: subtotal + shipping,
      totalItems,
      totalPants
    };
  }

  function updateCartBadges() {
    const { totalItems } = calculateCartTotals();
    ["headerCartBadge", "bottomCartBadge"].forEach((id) => {
      const badge = document.getElementById(id);
      badge.textContent = totalItems;
      badge.classList.toggle("empty", totalItems === 0);
    });
    document.getElementById("cartCountTitle").textContent = totalItems;
  }

  function renderCart() {
    const listEl = document.getElementById("cartItemsList");
    const emptyEl = document.getElementById("cartEmptyState");
    const formEl = document.getElementById("cartCheckoutForm");
    const footerEl = document.getElementById("cartFooter");

    const totals = calculateCartTotals();
    updateCartBadges();

    if (state.cart.length === 0) {
      emptyEl.style.display = "block";
      listEl.innerHTML = "";
      formEl.style.display = "none";
      footerEl.style.display = "none";
      return;
    }

    emptyEl.style.display = "none";
    formEl.style.display = "block";
    footerEl.style.display = "block";

    listEl.innerHTML = state.cart
      .map(
        (item, idx) => `
      <div class="cart-item-card">
        <img src="${item.img}" alt="${item.color}" />
        <div class="cart-item-info">
          <div class="ci-title">${item.comboName}</div>
          <div class="ci-meta">Màu: <strong>${item.color}</strong> • Size: <strong>${item.size}</strong></div>
          ${item.note ? `<div class="ci-meta">Ghi chú: ${escapeHtml(item.note)}</div>` : ""}
          <div class="ci-bottom">
            <span class="ci-price">${formatVND(item.unitPrice * item.qty)}</span>
            <div class="qty-control">
              <button type="button" class="qty-btn" data-action="dec" data-idx="${idx}">-</button>
              <span class="qty-val">${item.qty}</span>
              <button type="button" class="qty-btn" data-action="inc" data-idx="${idx}">+</button>
            </div>
          </div>
        </div>
        <button type="button" class="btn-remove-item" data-action="del" data-idx="${idx}" aria-label="Xóa">✕</button>
      </div>
    `
      )
      .join("");

    document.getElementById("cartSubtotal").textContent = formatVND(totals.subtotal);
    const shipEl = document.getElementById("cartShipping");
    if (totals.shipping === 0) {
      shipEl.textContent = "Miễn ship (0đ)";
      shipEl.className = "ship-free-txt";
    } else {
      shipEl.textContent = formatVND(totals.shipping);
      shipEl.className = "";
    }
    document.getElementById("cartGrandTotal").textContent = formatVND(totals.grandTotal);
    document.getElementById("cartBtnTotal").textContent = formatVND(totals.grandTotal);
  }

  document.getElementById("cartItemsList").addEventListener("click", (e) => {
    const btn = e.target.closest("button[data-action]");
    if (!btn) return;
    const idx = Number(btn.dataset.idx);
    const action = btn.dataset.action;
    if (!state.cart[idx]) return;

    if (action === "inc") {
      state.cart[idx].qty += 1;
    } else if (action === "dec") {
      if (state.cart[idx].qty > 1) {
        state.cart[idx].qty -= 1;
      } else {
        state.cart.splice(idx, 1);
      }
    } else if (action === "del") {
      state.cart.splice(idx, 1);
    }

    saveCart();
    renderCart();
  });

  document.getElementById("btnInlineAddCart").addEventListener("click", () => {
    const note = document.getElementById("inlineMixNote").value;
    addCurrentSelectionToCart(note);
  });

  document.getElementById("btnPopupAddCart").addEventListener("click", () => {
    const note = (document.getElementById("popupMixNote")?.value || "").trim();
    addCurrentSelectionToCart(note);
    closeOrderPopup();
  });

  document.getElementById("btnBottomAddCart").addEventListener("click", () => {
    openOrderPopup();
  });

  // =====================================================
  // VALIDATION & ORDER SUBMISSION
  // =====================================================
  function escapeHtml(str) {
    return str
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function validateCustomerFields(nameId, phoneId, addrId, errNameId, errPhoneId, errAddrId) {
    const nameEl = document.getElementById(nameId);
    const phoneEl = document.getElementById(phoneId);
    const addrEl = document.getElementById(addrId);

    const errName = document.getElementById(errNameId);
    const errPhone = document.getElementById(errPhoneId);
    const errAddr = document.getElementById(errAddrId);

    const nameVal = nameEl.value.trim();
    const phoneVal = phoneEl.value.replace(/\s+/g, "");
    const addrVal = addrEl.value.trim();

    let valid = true;

    if (nameVal.length < 2) {
      errName.textContent = "Vui lòng nhập họ tên người nhận.";
      nameEl.classList.add("invalid");
      valid = false;
    } else {
      errName.textContent = "";
      nameEl.classList.remove("invalid");
    }

    if (!/^(0|\+84)[3|5|7|8|9][0-9]{8}$/.test(phoneVal)) {
      errPhone.textContent = "Số điện thoại chưa đúng định dạng (10 số, VD: 0912345678).";
      phoneEl.classList.add("invalid");
      valid = false;
    } else {
      errPhone.textContent = "";
      phoneEl.classList.remove("invalid");
    }

    if (addrVal.length < 6) {
      errAddr.textContent = "Vui lòng nhập địa chỉ nhận hàng cụ thể.";
      addrEl.classList.add("invalid");
      valid = false;
    } else {
      errAddr.textContent = "";
      addrEl.classList.remove("invalid");
    }

    return valid ? { name: nameVal, phone: phoneVal, address: addrVal } : null;
  }

  function showOrderSuccess({ orderCode, orderNumber, name, phone, address, itemsHtml, subtotal, shipping, total, syncNote }) {
    document.getElementById("successReceipt").innerHTML = `
      <div><strong>Mã đơn hàng:</strong> #${escapeHtml(orderCode)}${orderNumber ? ` (STT đơn #${orderNumber})` : ""}</div>
      <div><strong>Khách hàng:</strong> ${escapeHtml(name)} - ${escapeHtml(phone)}</div>
      <div><strong>Địa chỉ:</strong> ${escapeHtml(address)}</div>
      <div style="margin-top:6px;padding-top:6px;border-top:1px dashed #d5d7de;">
        <strong>Chi tiết đơn:</strong><br/>${itemsHtml}
      </div>
      <div style="margin-top:6px;">
        <strong>Tiền hàng:</strong> ${formatVND(subtotal)}<br/>
        <strong>Phí ship:</strong> ${shipping === 0 ? '<span style="color:#00997a;font-weight:700;">Miễn ship (0đ)</span>' : formatVND(shipping)}<br/>
        <strong>Tổng thanh toán (COD):</strong> <span style="color:#fe2c55;font-weight:800;font-size:14px;">${formatVND(total)}</span>
      </div>
      ${syncNote ? `<div style="margin-top:6px;font-size:11.5px;color:#00997a;font-weight:600;">${syncNote}</div>` : ""}
    `;
    successBackdrop.classList.add("open");
    successBackdrop.setAttribute("aria-hidden", "false");
  }

  // =====================================================
  // GOOGLE SHEET & TELEGRAM INTEGRATION
  // =====================================================
  const ORDER_COUNTER_KEY = "mino_order_counter_v1";

  function nextLocalOrderCounter() {
    let count = 0;
    try {
      count = Number(localStorage.getItem(ORDER_COUNTER_KEY) || "0");
    } catch {
      count = 0;
    }
    count += 1;
    try {
      localStorage.setItem(ORDER_COUNTER_KEY, String(count));
    } catch {
      // Ignore storage error
    }
    return count;
  }

  // Ma nguon quang cao: chu cai + chu so (vi du ps100).
  function getAdSource(search = window.location.search) {
    const params = new URLSearchParams(search);
    const valid = (value) => /^[a-zA-Z]+[0-9]+$/.test(value || "");
    // Uu tien ma gan truc tiep sau dau ?.
    for (const [key, value] of params) {
      if (value === "" && valid(key)) return key;
    }
    for (const key of ["source", "post", "utm_content", "utm_source"]) {
      const value = params.get(key);
      if (valid(value)) return value;
    }
    return "Không xác định";
  }

  // Giu nguon cua lan mo trang trong suot qua trinh dat hang.
  const adSource = getAdSource();

  async function sendOrderToIntegrations(orderPayload) {
    const cfg = window.MINO_ORDER_CONFIG || {};
    const gasUrl = (cfg.GOOGLE_SCRIPT_URL || "").trim();
    const tgToken = (cfg.TELEGRAM_BOT_TOKEN || "").trim();
    const tgChatId = (cfg.TELEGRAM_CHAT_ID || "").trim();
    const dailyTarget = Number(cfg.DAILY_ORDER_TARGET || 100);

    const localCounter = nextLocalOrderCounter();
    let remoteOrderNumber = null;
    let syncedToSheet = false;
    let syncedToTelegram = false;

    if (gasUrl) {
      try {
        const res = await fetch(gasUrl, {
          method: "POST",
          headers: { "Content-Type": "text/plain;charset=utf-8" },
          body: JSON.stringify({ ...orderPayload, productCode: "S38", source: adSource })
        });
        const data = await res.json().catch(() => null);
        if (data && data.ok) {
          remoteOrderNumber = data.orderNumber || localCounter;
          syncedToSheet = true;
     
          syncedToTelegram = Boolean(data.telegramSent);
        } else {
          syncedToSheet = false;
        }
      } catch {
        // Fallback silently if network blocked
      }
    }

    // Optional direct Telegram fallback if configured without Apps Script
    if (!syncedToTelegram && tgToken && tgChatId) {
      try {
        const tgText =
          `🔥 ĐƠN HÀNG MỚI #${remoteOrderNumber || localCounter} (#${orderPayload.orderCode})\n` +
          `👤 ${orderPayload.name} - ${orderPayload.phone}\n` +
          `📍 ${orderPayload.address}\n` +
          `👖 ${orderPayload.comboSummary} | ${orderPayload.color} | Size ${orderPayload.size}\n` +
          `📦 SL: ${orderPayload.pantsCount} quần\n` +
          `📝 Ghi chú: ${orderPayload.note || ""}\n` +
          `💰 Tổng COD: ${formatVND(orderPayload.total)}\n` +
          `📊 Số đơn phiên này: ${localCounter}/${dailyTarget}`;

        const tgRes = await fetch(`https://api.telegram.org/bot${tgToken}/sendMessage`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat_id: tgChatId, text: tgText })
        });
        syncedToTelegram = tgRes.ok;
      } catch {
        // Ignore network errors
      }
    }
    if (syncedToSheet) {
      trackS38('Lead', {});
      trackConfirmedOrder(orderPayload);
    }
    let syncNote = "";
    if (syncedToSheet && syncedToTelegram) {
      syncNote = "✓ Đã ghi Google Sheet & gửi thông báo Telegram";
    } else if (syncedToSheet) {
      syncNote = "✓ Đã lưu đơn hàng vào Google Sheet";
    } else if (syncedToTelegram) {
      syncNote = "✓ Đã gửi thông báo đơn hàng về Telegram";
    } else {
      syncNote = "✓ Đơn hàng đã được ghi nhận (gắn link Google Sheet trong config.js để đồng bộ tự động)";
    }

    return {
      orderNumber: remoteOrderNumber || localCounter,
      syncNote
    };
  }

  async function handleOrderSubmission({ buttonEl, loadingText, defaultText, orderPayload, itemsHtml, onDone }) {
    if (buttonEl) {
      buttonEl.disabled = true;
      buttonEl.textContent = loadingText;
    }

    const { orderNumber, syncNote } = await sendOrderToIntegrations(orderPayload);

    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.innerHTML = defaultText;
    }

    if (onDone) onDone();

    showOrderSuccess({
      orderCode: orderPayload.orderCode,
      orderNumber,
      name: orderPayload.name,
      phone: orderPayload.phone,
      address: orderPayload.address,
      itemsHtml,
      subtotal: orderPayload.subtotal,
      shipping: orderPayload.shipping,
      total: orderPayload.total,
      syncNote
    });
  }

  // 1. Inline Order Form submit
  document.getElementById("inlineOrderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const customer = validateCustomerFields(
      "inlineName",
      "inlinePhone",
      "inlineAddress",
      "errInlineName",
      "errInlinePhone",
      "errInlineAddress"
    );
    if (!customer) {
      showToast("Vui lòng kiểm tra lại các trường bắt buộc (*)");
      return;
    }

    trackCheckout('inline');
    const comboObj = COMBOS[state.combo];
    const mixNote = document.getElementById("inlineMixNote").value.trim();
    const itemsHtml = `• ${comboObj.name} | ${variantSummary()}${
      mixNote ? ` (Ghi chú: ${escapeHtml(mixNote)})` : ""
    }`;
    const orderCode = "MN" + Math.floor(100000 + Math.random() * 900000);
    const submitBtn = e.target.querySelector('button[type="submit"]');

    await handleOrderSubmission({
      buttonEl: submitBtn,
      loadingText: "ĐANG GỬI ĐƠN...",
      defaultText: "HOÀN TẤT ĐẶT HÀNG",
      orderPayload: {
        orderCode,
        ...customer,
        comboSummary: comboObj.name,
        color: orderColor(),
        size: orderSize(),
        pantsCount: comboObj.pantsCount,
        subtotal: comboObj.price,
        shipping: comboObj.ship,
        total: comboObj.price + comboObj.ship,
        note: mixNote,
        source: "Form trực tiếp"
      },
      itemsHtml,
      onDone: () => {
        e.target.reset();
        syncVariantUI(false);
      }
    });
  });

  // 2. Popup Order Form submit
  document.getElementById("popupOrderForm").addEventListener("submit", async (e) => {
    e.preventDefault();
    const customer = validateCustomerFields(
      "popupName",
      "popupPhone",
      "popupAddress",
      "errPopupName",
      "errPopupPhone",
      "errPopupAddress"
    );
    if (!customer) {
      showToast("Vui lòng điền đủ Họ tên, SĐT và Địa chỉ");
      return;
    }

    trackCheckout('popup');
    const comboObj = COMBOS[state.combo];
    const popupMixNote = (document.getElementById("popupMixNote")?.value || "").trim();
    const itemsHtml = `• ${comboObj.name} | ${variantSummary()}${
      popupMixNote ? ` (Ghi chú: ${escapeHtml(popupMixNote)})` : ""
    }`;
    const orderCode = "MN" + Math.floor(100000 + Math.random() * 900000);
    const total = comboObj.price + comboObj.ship;
    const submitBtn = document.getElementById("btnPopupSubmitOrder");

    await handleOrderSubmission({
      buttonEl: submitBtn,
      loadingText: "Đang xử lý đơn...",
      defaultText: `Đặt hàng ngay (<span id="popupTotalBtn">${formatVND(total)}</span>)`,
      orderPayload: {
        orderCode,
        ...customer,
        comboSummary: comboObj.name,
        color: orderColor(),
        size: orderSize(),
        pantsCount: comboObj.pantsCount,
        subtotal: comboObj.price,
        shipping: comboObj.ship,
        total,
        note: popupMixNote,
        source: "Popup đặt hàng"
      },
      itemsHtml,
      onDone: () => {
        closeOrderPopup();
        e.target.reset();
        syncVariantUI(false);
      }
    });
  });

  // 3. Cart Checkout submit
  document.getElementById("btnCartCheckout").addEventListener("click", async () => {
    if (state.cart.length === 0) return;
    const customer = validateCustomerFields(
      "cartName",
      "cartPhone",
      "cartAddress",
      "errCartName",
      "errCartPhone",
      "errCartAddress"
    );
    if (!customer) {
      showToast("Vui lòng nhập đầy đủ thông tin nhận hàng trong giỏ");
      return;
    }

    trackCheckout('cart');
    const totals = calculateCartTotals();
    const itemsHtml = state.cart
      .map(
        (item) =>
          `• ${item.qty}x ${item.comboName} (${item.color} - Size ${item.size}) = ${formatVND(item.unitPrice * item.qty)}`
      )
      .join("<br/>");

    const comboSummary = state.cart.map((i) => `${i.qty}x ${i.comboName}`).join(", ");
    const colorSummary = state.cart.map((i,n) => `Gói ${n+1} (${i.qty}x): ${i.color}`).join("; ");
    const sizeSummary = state.cart.map((i,n) => `Gói ${n+1} (${i.qty}x): ${i.size}`).join("; ");
    const notesSummary = [...state.cart.map((i) => i.note), document.getElementById("cartOrderNote").value.trim()].filter(Boolean).join(" | ");
    const orderCode = "MN" + Math.floor(100000 + Math.random() * 900000);
    const checkoutBtn = document.getElementById("btnCartCheckout");

    await handleOrderSubmission({
      buttonEl: checkoutBtn,
      loadingText: "ĐANG THANH TOÁN...",
      defaultText: `THANH TOÁN NGAY (<span id="cartBtnTotal">${formatVND(totals.grandTotal)}</span>)`,
      orderPayload: {
        orderCode,
        ...customer,
        comboSummary,
        color: colorSummary,
        size: sizeSummary,
        pantsCount: totals.totalPants,
        subtotal: totals.subtotal,
        shipping: totals.shipping,
        total: totals.grandTotal,
        note: notesSummary,
        source: "Giỏ hàng"
      },
      itemsHtml,
      onDone: () => {
        state.cart = [];
        saveCart();
        renderCart();
        closeCartDrawer();
        document.getElementById("cartCheckoutForm").reset();
      }
    });
  });

  document.getElementById("btnCloseSuccess").addEventListener("click", () => {
    successBackdrop.classList.remove("open");
    successBackdrop.setAttribute("aria-hidden", "true");
  });

  // =====================================================
  // VIDEO REELS MODAL
  // =====================================================
  const modalVideo = document.getElementById("modalVideoPlayer");
  document.querySelectorAll(".reel-card").forEach((card) => {
    card.addEventListener("click", () => {
      modalVideo.src = card.dataset.video;
      document.getElementById("modalVideoCaption").textContent = card.dataset.title;
      videoBackdrop.classList.add("open");
      videoBackdrop.setAttribute("aria-hidden", "false");
      modalVideo.play().catch(() => {});
    });
  });

  function closeVideoModal() {
    modalVideo.pause();
    modalVideo.removeAttribute("src");
    videoBackdrop.classList.remove("open");
    videoBackdrop.setAttribute("aria-hidden", "true");
  }

  document.getElementById("btnCloseVideoModal").addEventListener("click", closeVideoModal);
  videoBackdrop.addEventListener("click", (e) => {
    if (e.target === videoBackdrop) closeVideoModal();
  });
  document.getElementById("btnVideoModalBuy").addEventListener("click", () => {
    closeVideoModal();
    openOrderPopup();
  });

  // =====================================================
  // UTILITY BUTTONS (Wishlist, Share, Chat, BackTop, ScrollSpy)
  // =====================================================
  document.getElementById("btnWishlist").addEventListener("click", (e) => {
    state.wishlistLiked = !state.wishlistLiked;
    state.wishlistCount += state.wishlistLiked ? 1 : -1;
    const btn = e.currentTarget;
    btn.classList.toggle("liked", state.wishlistLiked);
    btn.querySelector(".heart-icon").textContent = state.wishlistLiked ? "♥" : "♡";
    document.getElementById("wishCount").textContent = state.wishlistCount;
  });

  document.getElementById("btnShare").addEventListener("click", async () => {
    const shareText = "SALE 50% QUẦN JEAN NAM BABY WASH - Mino Store VN";
    if (navigator.clipboard) {
      try {
        await navigator.clipboard.writeText(window.location.href);
      } catch {
        // Ignore clipboard errors on file://
      }
    }
    showToast(`Đã sao chép link: ${shareText}`);
  });

  function scrollToOrderForm() {
    document.getElementById("order-form-section").scrollIntoView({ behavior: "smooth" });
    showToast("Shop hỗ trợ 24/7 — Vui lòng để lại SĐT để được tư vấn size!");
  }
  document.getElementById("btnChatShop").addEventListener("click", scrollToOrderForm);
  document.getElementById("btnBottomChat").addEventListener("click", scrollToOrderForm);

  document.getElementById("btnBackTop").addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // Active header tab on scroll
  const tabLinks = document.querySelectorAll(".header-tab");
  const observedSections = ["hero-section", "reviews-section", "details-section", "order-form-section"]
    .map((id) => document.getElementById(id))
    .filter(Boolean);

  window.addEventListener("scroll", () => {
    const scrollPos = window.scrollY + 110;
    let currentId = "hero-section";
    observedSections.forEach((sec) => {
      if (sec.offsetTop <= scrollPos) currentId = sec.id;
    });
    tabLinks.forEach((link) => {
      link.classList.toggle("active", link.dataset.section === currentId);
    });
  }, { passive: true });

  // =====================================================
  // LIVE ORDER TICKER (Social Proof Notifications)
  // =====================================================
  const LIVE_ORDER_SAMPLES = [
    { title: "Hoàng Đức đã đặt Combo 2 quần", sub: "Hà Nội • Màu Xám Khói + Xanh Sky • 1 phút trước", img: "assets/images/xam-khoi.png" },
    { title: "Trung Thành đã đặt 1 quần", sub: "TP.HCM • Màu Xanh Sky (Size 31) • 2 phút trước", img: "assets/images/xanh-sky.png" },
    { title: "Minh Quân đã đặt Combo 3 quần", sub: "Đà Nẵng • Đủ màu (Size 30) • 3 phút trước", img: "assets/images/bo-suu-tap-4-mau.png" },
    { title: "Quốc Bảo đã đặt Combo 2 quần", sub: "Bình Dương • Màu Đen Khói + Xanh Retro • 4 phút trước", img: "assets/images/den-khoi.png" },
    { title: "Thanh Tùng đã đặt Combo 2 quần", sub: "Hải Phòng • Màu Xám Khói (Size 32) • 6 phút trước", img: "assets/images/lookbook-den-khoi.png" },
    { title: "Đình Khoa đã đặt 1 quần", sub: "Cần Thơ • Màu Xanh Retro (Size 30) • 8 phút trước", img: "assets/images/xanh-retro.png" },
    { title: "Thành Đạt đã đặt Combo 3 quần", sub: "Nghệ An • Miễn ship toàn quốc • 9 phút trước", img: "assets/images/lookbook-xanh-retro-2.png" },
    { title: "Tuấn Kiệt đã đặt Combo 2 quần", sub: "Đồng Nai • Màu Đen Khói (Size 31) • 11 phút trước", img: "assets/images/banner-mino-denim.png" }
  ];

  const liveTickerEl = document.getElementById("liveOrderTicker");
  let liveTickerDismissed = false;
  let liveTickerIdx = 0;

  function showNextLiveOrder() {
    if (liveTickerDismissed) return;
    const anyModalOpen =
      orderPopupBackdrop.classList.contains("open") ||
      cartBackdrop.classList.contains("open") ||
      videoBackdrop.classList.contains("open") ||
      successBackdrop.classList.contains("open");
    if (anyModalOpen) return;

    const sample = LIVE_ORDER_SAMPLES[liveTickerIdx % LIVE_ORDER_SAMPLES.length];
    liveTickerIdx += 1;
    document.getElementById("liveOrderImg").src = sample.img;
    document.getElementById("liveOrderTitle").textContent = sample.title;
    document.getElementById("liveOrderSub").textContent = sample.sub;
    liveTickerEl.classList.add("show");

    setTimeout(() => {
      liveTickerEl.classList.remove("show");
    }, 4500);
  }

  document.getElementById("btnCloseLiveOrder").addEventListener("click", () => {
    liveTickerDismissed = true;
    liveTickerEl.classList.remove("show");
  });

  setTimeout(() => {
    showNextLiveOrder();
    setInterval(showNextLiveOrder, 7000);
  }, 1500);

  // Track checkout only when the customer begins entering delivery details.
  for (const prefix of ['inline','popup','cart']) {
    for (const field of ['Name','Phone','Address']) {
      const el = document.getElementById(prefix + field);
      el.addEventListener('input', () => { if (el.value.trim()) trackCheckout(prefix); });
    }
  }
  // Init
  setupBundleControls();
  syncVariantUI(false);
  updateCartBadges();
})();
