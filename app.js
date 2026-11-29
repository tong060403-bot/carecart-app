const PRODUCTS = {
  rice: {
    name: "金象香米 5公斤",
    category: "糧油",
    short: "同上次一樣",
    price: 62,
    image: "assets/products/rice.webp",
    note: "我哋會用你上次買開嘅同一款香米，價錢同貨品會先畀 David 確認。",
  },
  oil: {
    name: "純正食用油 900毫升",
    category: "糧油",
    short: "煮餸常用",
    price: 48,
    image: "assets/products/oil.webp",
    note: "食用油屬日常食品。如你有食物敏感，請喺送貨前通知支援同事。",
  },
  patch: {
    name: "日常護理用品套裝",
    category: "日常護理",
    short: "口罩 · 藥盒 · 護理用品",
    price: 45,
    image: "assets/products/care.webp",
    note: "呢個係日常護理用品套裝，並非醫療建議。如對個別貨品有疑問，可以搵支援同事。",
  },
  diapers: {
    name: "家居清潔套裝",
    category: "家居",
    short: "3支 · 日常清潔",
    price: 118,
    image: "assets/products/cleaning.webp",
    note: "清潔用品會原包裝送到。如你有指定成分或香味要求，可以喺確認前話畀支援同事知。",
  },
  tissue: {
    name: "三層軟抽紙 18包",
    category: "家居",
    short: "屋企常用",
    price: 56,
    image: "assets/products/tissue.webp",
    note: "由已核實供應商送貨，會安排喺你揀選嘅時段送到門口。",
  },
  soup: {
    name: "即食湯包 6包",
    category: "食品",
    short: "加熱即飲",
    price: 72,
    image: "assets/products/soup.webp",
    note: "食品會按包裝標籤送達。如有控制鹽分或其他飲食需要，請預先話畀支援同事知。",
  },
};

const STATUS_RANK = {
  pending: 0,
  paid: 1,
  packed: 2,
  out: 3,
  delivered: 4,
};

const STATUS_COPY = {
  pending: {
    short: "等 David 確認",
    order: "等待家人確認",
    delivery: "David 確認後，我哋會即刻安排送貨",
  },
  paid: {
    short: "已確認付款",
    order: "CareCart 準備緊",
    delivery: "預計星期四，下午 2 至 5 時送到",
  },
  packed: {
    short: "已經包裝好",
    order: "已交畀配送",
    delivery: "已經包裝好，等緊車手取貨",
  },
  out: {
    short: "送緊過嚟",
    order: "正在配送",
    delivery: "車手正在過嚟，送到會影相通知你",
  },
  delivered: {
    short: "已經送到",
    order: "已完成",
    delivery: "已送到門口，相片已傳畀你同 David",
  },
};

const DEFAULT_STATE = {
  role: "elder",
  view: "home",
  category: "全部",
  search: "",
  orderTab: "active",
  sheet: null,
  selectedProduct: null,
  qty: 1,
  request: {
    product: "rice",
    qty: 1,
    status: "pending",
    time: "10:02",
  },
};

let state = loadState();
let toastTimer;
let voiceTimer;
let sheetCloseTimer;

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#039;");
}

function icon(name, className = "") {
  return `<svg ${className ? `class="${className}"` : ""} aria-hidden="true"><use href="#${name}"></use></svg>`;
}

function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem("carecart-app-state"));
    if (saved?.request && PRODUCTS[saved.request.product]) {
      return {
        ...DEFAULT_STATE,
        ...saved,
        sheet: null,
        selectedProduct: null,
        qty: 1,
      };
    }
  } catch {
    // The app remains usable in private browsing and file mode.
  }
  return structuredClone(DEFAULT_STATE);
}

function saveState() {
  try {
    localStorage.setItem("carecart-app-state", JSON.stringify(state));
  } catch {
    // Persistence is optional.
  }
}

function productArt(productId, sizeClass = "") {
  const product = PRODUCTS[productId];
  return `
    <span class="product-art photo ${sizeClass}" aria-hidden="true">
      <img src="${product.image}" alt="" loading="lazy" decoding="async" />
    </span>
  `;
}

function currentProduct() {
  return PRODUCTS[state.request.product];
}

function showToast(message) {
  const toast = document.getElementById("app-toast");
  const copy = document.getElementById("app-toast-copy");
  if (!toast || !copy) return;
  copy.textContent = message;
  toast.classList.add("visible");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("visible"), 3400);
}

function mainElement() {
  return document.getElementById("app-main");
}

function navigate(view, { updateHistory = true } = {}) {
  const allowed = state.role === "elder"
    ? ["home", "shop", "orders", "help"]
    : ["home", "requests", "orders", "profile"];
  state.view = allowed.includes(view) ? view : "home";
  saveState();
  renderApp();
  mainElement().scrollTop = 0;
  mainElement().focus({ preventScroll: true });

  if (updateHistory) {
    history.replaceState(null, "", `#${state.role}/${state.view}`);
  }
}

function setRole(role) {
  state.role = role === "family" ? "family" : "elder";
  state.view = "home";
  saveState();
  closeSheet(true);
  renderApp();
  mainElement().scrollTop = 0;
  history.replaceState(null, "", `#${state.role}/home`);
}

function parseLocation() {
  const [role, view] = location.hash.replace(/^#/, "").split("/");
  if (role === "family") {
    state.role = "family";
    state.view = ["home", "requests", "orders", "profile"].includes(view) ? view : "home";
  } else if (role === "elder") {
    state.role = "elder";
    state.view = ["home", "shop", "orders", "help"].includes(view) ? view : "home";
  }
}

function requestCard() {
  const product = currentProduct();
  const copy = STATUS_COPY[state.request.status];
  return `
    <article class="request-mini-card">
      <div class="request-status-line">
        <span>
          <span class="status-dot ${state.request.status !== "pending" ? "approved" : ""}"></span>
          ${copy.short}
        </span>
        <time>${state.request.time}</time>
      </div>
      <div class="request-mini-product">
        ${productArt(state.request.product)}
        <div>
          <h3>${product.name}</h3>
          <p>${state.request.qty} 件 · ${copy.delivery}</p>
        </div>
        <strong>HK$${product.price * state.request.qty}</strong>
      </div>
    </article>
  `;
}

function productTile(productId) {
  const product = PRODUCTS[productId];
  return `
    <button class="product-tile" type="button" data-product="${productId}" aria-label="睇 ${product.name} 詳情">
      ${productArt(productId)}
      <span class="product-tile-copy">
        <h3>${product.name}</h3>
        <p>${product.short}</p>
        <span class="price-row">
          <strong>HK$${product.price}</strong>
          <span class="quick-add" aria-hidden="true">${icon("i-plus")}</span>
        </span>
      </span>
    </button>
  `;
}

function statusPill(status) {
  const className = status === "pending" ? "" : "paid";
  return `<span class="order-status-pill ${className}">${STATUS_COPY[status].short}</span>`;
}

function timelineStep(label, detail, threshold, time) {
  const complete = STATUS_RANK[state.request.status] >= threshold;
  return `
    <div class="timeline-step ${complete ? "complete" : ""}">
      <span class="timeline-mark">${icon("i-check")}</span>
      <span>
        <strong>${label}</strong>
        <small>${detail}</small>
      </span>
      <time>${complete ? time : ""}</time>
    </div>
  `;
}

function activeOrderCard() {
  const product = currentProduct();
  const copy = STATUS_COPY[state.request.status];
  return `
    <article class="order-hero-card">
      <div class="order-head">
        ${statusPill(state.request.status)}
        <span class="order-number">#CC-1042</span>
      </div>
      <div class="order-product">
        ${productArt(state.request.product)}
        <div>
          <h2>${product.name}</h2>
          <p>數量 ${state.request.qty} · ${product.short}</p>
        </div>
        <strong>HK$${product.price * state.request.qty}</strong>
      </div>
      <div class="delivery-eta">
        ${icon(state.request.status === "pending" ? "i-clock" : "i-truck")}
        <span>
          <strong>${copy.order}</strong>
          <span>${copy.delivery}</span>
        </span>
      </div>
      <div class="order-timeline">
        ${timelineStep("收到要求", "婆婆已經揀好貨品", 0, "10:02")}
        ${timelineStep("家人確認及付款", "付款只會喺 David 嘅電話進行", 1, "12:18")}
        ${timelineStep("CareCart 包裝", "核對貨品同數量", 2, "14:06")}
        ${timelineStep("送緊過嚟", "預計星期四 2–5pm", 3, "Thu 14:21")}
        ${timelineStep("送到門口", "會傳送送達相片畀雙方", 4, "Thu 15:42")}
      </div>
      <div class="button-row">
        <button class="outline-button" type="button" data-sheet="support">
          ${icon("i-phone")}
          搵幫手
        </button>
        <button class="primary-button" type="button" data-sheet="notifications">
          ${icon("i-bell")}
          最新通知
        </button>
      </div>
    </article>
  `;
}

function renderHome() {
  return `
    <section class="screen home-screen" aria-labelledby="home-title">
      <div class="home-topline">
        <a class="mini-brand" href="#elder/home" aria-label="CareCart 主頁">
          <span class="mini-brand-mark">${icon("i-bag-heart")}</span>
          CareCart
        </a>
        <div class="home-controls">
          <button class="round-control" type="button" data-sheet="notifications" aria-label="睇通知">
            ${icon("i-bell")}
          </button>
        </div>
      </div>

      <header class="home-header">
        <span class="home-date">星期一 · 11月30日</span>
        <div class="home-header-row">
          <div>
            <h1 id="home-title">早晨，陳婆婆</h1>
            <p>今日想買啲咩？</p>
          </div>
          <button class="round-control" type="button" data-action="read-aloud" aria-label="讀出主頁內容">
            ${icon("i-volume")}
          </button>
        </div>
      </header>

      <article class="voice-hero">
        <div class="voice-hero-copy">
          <span class="voice-hero-kicker">${icon("i-shield")} 你可以慢慢講</span>
          <h2>撳一下，講低你<br />想買嘅嘢</h2>
        </div>
        <span class="voice-wave" aria-hidden="true"></span>
        <button class="voice-button" type="button" data-sheet="voice" aria-label="用廣東話講出想買嘅嘢">
          ${icon("i-mic")}
          <span>講出嚟</span>
        </button>
      </article>

      <div class="home-category-row" aria-label="熱門分類">
        ${[
          ["糧油", "rice", "assets/products/rice.webp"],
          ["食品", "soup", "assets/products/soup.webp"],
          ["日常護理", "patch", "assets/products/care.webp"],
          ["家居", "tissue", "assets/products/tissue.webp"],
        ]
          .map(
            ([label, id, image]) => `
              <button class="home-category" type="button" data-category="${label}">
                <span class="home-category-icon">
                  <img src="${image}" alt="" loading="lazy" decoding="async" />
                </span>
                <strong>${label}</strong>
              </button>
            `,
          )
          .join("")}
      </div>

      <div class="section-heading-row">
        <h2>你嘅最新訂單</h2>
        <button type="button" data-view="orders">
          全部訂單 ${icon("i-chevron")}
        </button>
      </div>
      ${requestCard()}

      <div class="section-heading-row">
        <h2>成日都會買</h2>
        <button type="button" data-view="shop">
          睇多啲 ${icon("i-chevron")}
        </button>
      </div>
      <div class="product-grid">
        ${productTile("rice")}
        ${productTile("patch")}
      </div>

      <button class="family-link-card" type="button" data-sheet="account">
        <span class="family-initial">D</span>
        <span>
          <strong>David 已經同你連埋</strong>
          <small>確認同付款由佢負責，你可以放心揀</small>
        </span>
        ${icon("i-chevron")}
      </button>
    </section>
  `;
}

function filteredProducts() {
  return Object.entries(PRODUCTS).filter(([, product]) => {
    const categoryMatch = state.category === "全部" || product.category === state.category;
    const query = state.search.trim().toLowerCase();
    const searchMatch =
      !query ||
      product.name.toLowerCase().includes(query) ||
      product.short.toLowerCase().includes(query) ||
      product.category.toLowerCase().includes(query);
    return categoryMatch && searchMatch;
  });
}

function renderShopResults() {
  const result = filteredProducts();
  return `
    <div id="shop-results">
      <div class="shop-results-heading">
        <h2>${state.category === "全部" ? "為你揀嘅貨品" : state.category}</h2>
        <span>${result.length} 件貨品</span>
      </div>
      ${
        result.length
          ? `<div class="product-grid">${result.map(([id]) => productTile(id)).join("")}</div>`
          : `<div class="empty-result">
              ${icon("i-search")}
              <div>
                <h3>搵唔到合適貨品</h3>
                <p>可以試下另一個名，或者搵廣東話支援同事幫你。</p>
              </div>
            </div>`
      }
    </div>
  `;
}

function renderShop() {
  return `
    <section class="screen shop-screen" aria-labelledby="shop-title">
      <div class="screen-topline">
        <button class="round-control" type="button" data-view="home" aria-label="返回主頁">
          ${icon("i-arrow-left")}
        </button>
        <span class="home-date">CareCart 精選</span>
        <button class="round-control" type="button" data-sheet="support" aria-label="搵支援同事">
          ${icon("i-phone")}
        </button>
      </div>
      <header class="screen-header">
        <div>
          <h1 id="shop-title">想買啲咩？</h1>
          <p>全部都係我哋預先揀過嘅貨品</p>
        </div>
      </header>
      <label class="search-field">
        ${icon("i-search")}
        <span class="visually-hidden">搜尋貨品</span>
        <input id="shop-search" type="search" placeholder="打字搵貨品" value="${escapeHtml(state.search)}" autocomplete="off" />
        <button class="search-mic" type="button" data-sheet="voice" aria-label="用廣東話搵貨品">
          ${icon("i-mic")}
        </button>
      </label>
      <div class="category-scroll" aria-label="貨品分類">
        ${["全部", "糧油", "食品", "日常護理", "家居"]
          .map(
            (category) =>
              `<button class="category-chip ${state.category === category ? "active" : ""}" type="button" data-category="${category}" aria-pressed="${state.category === category}">${category}</button>`,
          )
          .join("")}
      </div>
      ${renderShopResults()}
    </section>
  `;
}

function renderOrders({ family = false } = {}) {
  const title = family ? "婆婆嘅訂單" : "你嘅訂單";
  const subtitle = family ? "所有 CareCart 訂單都喺呢度" : "由要求到送到門口，一步一步睇得到";
  const active = state.orderTab === "active";

  return `
    <section class="screen orders-screen" aria-labelledby="orders-title">
      <div class="screen-topline">
        <button class="round-control" type="button" data-view="home" aria-label="返回主頁">
          ${icon("i-arrow-left")}
        </button>
        <span class="home-date">訂單編號 #CC-1042</span>
        <button class="round-control" type="button" data-sheet="support" aria-label="搵客服幫手">
          ${icon("i-phone")}
        </button>
      </div>
      <header class="screen-header">
        <div>
          <h1 id="orders-title">${title}</h1>
          <p>${subtitle}</p>
        </div>
      </header>
      <div class="segment-control" role="tablist" aria-label="訂單狀態">
        <button class="${active ? "active" : ""}" type="button" role="tab" aria-selected="${active}" data-order-tab="active">進行中</button>
        <button class="${!active ? "active" : ""}" type="button" role="tab" aria-selected="${!active}" data-order-tab="past">過往訂單</button>
      </div>
      ${
        active
          ? activeOrderCard()
          : `
            <div class="shop-results-heading">
              <h2>最近完成</h2>
              <span>過去 30 日</span>
            </div>
            <div class="past-order">
              ${productArt("tissue")}
              <div>
                <h3>三層軟抽紙 18包</h3>
                <p>11月8日 · HK$56 · 已送到</p>
              </div>
              <button class="reorder-button" type="button" data-product="tissue" aria-label="再買三層軟抽紙">
                ${icon("i-repeat")}
              </button>
            </div>
            <div class="past-order">
              ${productArt("oil")}
              <div>
                <h3>純正花生油 900毫升</h3>
                <p>10月22日 · HK$48 · 已送到</p>
              </div>
              <button class="reorder-button" type="button" data-product="oil" aria-label="再買純正花生油">
                ${icon("i-repeat")}
              </button>
            </div>
          `
      }
    </section>
  `;
}

function renderHelp() {
  return `
    <section class="screen help-screen" aria-labelledby="help-title">
      <div class="screen-topline">
        <span class="mini-brand">
          <span class="mini-brand-mark">${icon("i-bag-heart")}</span>
          CareCart
        </span>
        <button class="round-control" type="button" data-sheet="notifications" aria-label="睇通知">
          ${icon("i-bell")}
        </button>
      </div>
      <header class="screen-header">
        <div>
          <h1 id="help-title">需要幫手？</h1>
          <p>廣東話支援同事，真人接聽</p>
        </div>
      </header>
      <article class="help-hero">
        <h2>唔識用？<br />可以慢慢問我哋。</h2>
        <p>唔使擔心按錯。真人同事會用廣東話同你確認貨品同送貨安排。</p>
        <div class="support-avatar-stack" aria-hidden="true">
          <span>玲</span>
          <span>明</span>
          <span>儀</span>
          <span>+6</span>
        </div>
        <button class="call-support-button" type="button" data-sheet="support">
          ${icon("i-phone")}
          打畀廣東話支援
          <span>約 1 分鐘</span>
        </button>
      </article>

      <div class="section-heading-row">
        <h2>常見問題</h2>
        <span></span>
      </div>
      <div class="help-topic-list">
        <button class="help-topic" type="button" data-sheet="chat">
          <span class="topic-icon coral">${icon("i-message")}</span>
          <span>
            <strong>我想改訂單</strong>
            <small>改數量、改貨品或者取消</small>
          </span>
          ${icon("i-chevron")}
        </button>
        <button class="help-topic" type="button" data-sheet="notifications">
          <span class="topic-icon">${icon("i-truck")}</span>
          <span>
            <strong>送貨去到邊？</strong>
            <small>睇最新配送狀態</small>
          </span>
          ${icon("i-chevron")}
        </button>
        <button class="help-topic" type="button" data-sheet="account">
          <span class="topic-icon">${icon("i-users")}</span>
          <span>
            <strong>家人連線</strong>
            <small>睇下邊個幫你確認同付款</small>
          </span>
          ${icon("i-chevron")}
        </button>
      </div>
    </section>
  `;
}

function familyRequestCard({ compact = false } = {}) {
  const product = currentProduct();
  if (state.request.status !== "pending") {
    return `
      <article class="request-list-card">
        <div class="empty-requests" style="min-height: 210px; padding: 12px">
          <div>
            <span class="success-ring">${icon("i-check")}</span>
            <h2>冇待處理要求</h2>
            <p>婆婆目前冇新嘅購物要求。我哋會即時通知你。</p>
          </div>
        </div>
      </article>
    `;
  }

  return `
    <article class="request-list-card">
      <div class="order-head">
        <span class="order-status-pill">等你確認</span>
        <span class="order-number">${state.request.time}</span>
      </div>
      <div class="order-product">
        ${productArt(state.request.product)}
        <div>
          <h2>${product.name}</h2>
          <p>數量 ${state.request.qty} · 婆婆嘅常用貨品</p>
        </div>
        <strong>HK$${product.price * state.request.qty}</strong>
      </div>
      <div class="request-note">
        ${icon("i-check")}
        <span>已核對相同品牌同價錢。確認後，付款只會喺你嘅電話進行。</span>
      </div>
      ${
        compact
          ? `<div class="button-row">
              <button class="outline-button" type="button" data-view="requests">睇詳情</button>
              <button class="primary-button coral" type="button" data-approve>確認並付款</button>
            </div>`
          : `<div class="button-row">
              <button class="outline-button" type="button" data-adjust>更改貨品</button>
              <button class="primary-button coral" type="button" data-approve>
                ${icon("i-card")}
                確認並付款 HK$${product.price * state.request.qty}
              </button>
            </div>`
      }
    </article>
  `;
}

function familyNavCount() {
  return state.request.status === "pending" ? "1" : "0";
}

function renderFamilyHome() {
  const spend = 208 + (state.request.status === "pending" ? 0 : currentProduct().price * state.request.qty);
  return `
    <section class="screen family-home-screen" aria-labelledby="family-home-title">
      <div class="screen-topline">
        <a class="mini-brand" href="#family/home">
          <span class="mini-brand-mark">${icon("i-bag-heart")}</span>
          CareCart
        </a>
        <button class="round-control" type="button" data-sheet="notifications" aria-label="睇通知">
          ${icon("i-bell")}
        </button>
      </div>
      <header class="family-greeting">
        <div>
          <p>星期一 · 11月30日</p>
          <h1 id="family-home-title">午安，David</h1>
        </div>
        <button class="round-control" type="button" data-sheet="account" aria-label="轉換帳戶">
          ${icon("i-user")}
        </button>
      </header>

      <article class="family-summary">
        <div class="family-summary-top">
          <span>呢個月家庭使費</span>
          <small>預算之內</small>
        </div>
        <h2>HK$${spend}</h2>
        <div class="family-summary-stats">
          <div>
            <strong>4 張訂單</strong>
            <span>全部準時送到</span>
          </div>
          <div>
            <strong>HK$${Math.max(0, 650 - spend)} 可用</strong>
            <span>每月上限 HK$650</span>
          </div>
        </div>
      </article>

      <div class="section-heading-row">
        <h2>等你處理</h2>
        <button type="button" data-view="requests">
          睇全部 ${icon("i-chevron")}
        </button>
      </div>
      ${familyRequestCard({ compact: true })}

      <div class="section-heading-row">
        <h2>婆婆今日點呀？</h2>
        <span></span>
      </div>
      <article class="request-mini-card">
        <div class="mom-wellbeing">
          <span class="mom-avatar">陳</span>
          <div>
            <h3>陳婆婆</h3>
            <p>今朝 9:18 用過 CareCart，狀態正常</p>
          </div>
        </div>
      </article>

      <div class="family-quick-grid">
        <button class="family-quick" type="button" data-view="requests">
          <span>${icon("i-bell")}</span>
          <strong>${familyNavCount()} 個要求</strong>
          <small>等你確認</small>
        </button>
        <button class="family-quick" type="button" data-view="orders">
          <span>${icon("i-truck")}</span>
          <strong>追蹤訂單</strong>
          <small>最新配送狀態</small>
        </button>
        <button class="family-quick" type="button" data-sheet="support">
          <span>${icon("i-phone")}</span>
          <strong>聯絡支援</strong>
          <small>廣東話真人客服</small>
        </button>
      </div>
    </section>
  `;
}

function renderFamilyRequests() {
  const pending = state.request.status === "pending";
  return `
    <section class="screen family-requests-screen" aria-labelledby="requests-title">
      <div class="screen-topline">
        <a class="mini-brand" href="#family/home">
          <span class="mini-brand-mark">${icon("i-bag-heart")}</span>
          CareCart
        </a>
        <button class="round-control" type="button" data-sheet="notifications" aria-label="睇通知">
          ${icon("i-bell")}
        </button>
      </div>
      <header class="screen-header">
        <div>
          <h1 id="requests-title">等你確認</h1>
          <p>${pending ? "婆婆有一個新要求" : "所有要求都處理好"}</p>
        </div>
        <span class="order-status-pill ${pending ? "" : "paid"}">${pending ? "1 個待處理" : "已完成"}</span>
      </header>
      ${
        pending
          ? familyRequestCard()
          : `<div class="empty-requests">
              <div>
                <span class="success-ring">${icon("i-check")}</span>
                <h2>全部搞掂</h2>
                <p>婆婆嘅要求已經確認。你可以去訂單頁睇最新送貨進度。</p>
                <button class="primary-button" type="button" data-view="orders" style="margin-top: 18px">
                  ${icon("i-truck")}
                  睇婆婆嘅訂單
                </button>
              </div>
            </div>`
      }
    </section>
  `;
}

function renderProfile() {
  return `
    <section class="screen profile-screen" aria-labelledby="profile-title">
      <div class="screen-topline">
        <span class="mini-brand">
          <span class="mini-brand-mark">${icon("i-bag-heart")}</span>
          CareCart
        </span>
        <button class="round-control" type="button" data-sheet="settings" aria-label="設定">
          ${icon("i-settings")}
        </button>
      </div>
      <header class="screen-header">
        <div>
          <h1 id="profile-title">你嘅帳戶</h1>
          <p>家庭資料、付款同私隱設定</p>
        </div>
      </header>
      <article class="profile-card">
        <div class="profile-card-top">
          <span class="profile-avatar-large">D</span>
          <div>
            <h2>David Chan</h2>
            <p>家庭付款人 · david.chan@example.com</p>
          </div>
        </div>
        <div class="linked-family">
          <span>陳</span>
          <span>
            <strong>陳婆婆</strong>
            <small>已連結 · 沙田區</small>
          </span>
          <span class="linked-badge">已核實</span>
        </div>
      </article>
      <div class="settings-list">
        <button class="settings-row" type="button" data-sheet="account">
          <span class="settings-icon">${icon("i-users")}</span>
          <span>
            <strong>轉換預覽帳戶</strong>
            <small>睇陳婆婆或者 David 嘅畫面</small>
          </span>
          ${icon("i-chevron")}
        </button>
        <button class="settings-row" type="button" data-sheet="notifications">
          <span class="settings-icon">${icon("i-bell")}</span>
          <span>
            <strong>通知設定</strong>
            <small>即時要求、付款同送貨更新</small>
          </span>
          ${icon("i-chevron")}
        </button>
        <button class="settings-row" type="button" data-sheet="settings">
          <span class="settings-icon">${icon("i-lock")}</span>
          <span>
            <strong>付款同私隱</strong>
            <small>付款卡只會儲存喺你嘅帳戶</small>
          </span>
          ${icon("i-chevron")}
        </button>
      </div>
    </section>
  `;
}

function renderTabbar() {
  const tabs =
    state.role === "elder"
      ? [
          ["home", "主頁", "i-home"],
          ["shop", "買嘢", "i-grid"],
          ["orders", "訂單", "i-bag"],
          ["help", "幫手", "i-message"],
        ]
      : [
          ["home", "家庭", "i-home"],
          ["requests", "要求", "i-bell"],
          ["orders", "訂單", "i-bag"],
          ["profile", "帳戶", "i-user"],
        ];

  const tabbar = document.getElementById("app-tabbar");
  tabbar.className = `app-tabbar ${tabs.length === 4 ? "four-tabs" : "three-tabs"}`;
  tabbar.innerHTML = tabs
    .map(
      ([view, label, iconName]) => `
        <button
          class="app-tab ${state.view === view ? "active" : ""}"
          type="button"
          data-view="${view}"
          ${state.view === view ? 'aria-current="page"' : ""}
        >
          ${icon(iconName)}
          <span>${label}</span>
          ${
            state.role === "family" && view === "requests" && state.request.status === "pending"
              ? '<span class="visually-hidden">，1 個待處理</span>'
              : ""
          }
        </button>
      `,
    )
    .join("");
}

function renderMain() {
  let content = "";
  if (state.role === "elder") {
    const screens = {
      home: renderHome,
      shop: renderShop,
      orders: () => renderOrders({ family: false }),
      help: renderHelp,
    };
    content = screens[state.view]();
  } else {
    const screens = {
      home: renderFamilyHome,
      requests: renderFamilyRequests,
      orders: () => renderOrders({ family: true }),
      profile: renderProfile,
    };
    content = screens[state.view]();
  }
  mainElement().innerHTML = content;
}

function renderApp() {
  renderMain();
  renderTabbar();
}

function openSheet(type, productId = null) {
  clearTimeout(sheetCloseTimer);
  clearTimeout(voiceTimer);
  state.sheet = type;
  if (productId) {
    state.selectedProduct = productId;
    state.qty = 1;
  }
  document.body.classList.add("sheet-open");
  renderSheet();

  if (type === "voice") {
    voiceTimer = setTimeout(() => {
      if (state.sheet !== "voice") return;
      state.selectedProduct = "rice";
      state.qty = 1;
      openSheet("product", "rice");
      showToast("我聽到：想買同上次一樣嘅香米。");
    }, 1700);
  }
}

function closeSheet(immediate = false) {
  clearTimeout(voiceTimer);
  const overlay = document.getElementById("app-overlay");
  if (!overlay) return;
  const scrim = overlay.querySelector(".sheet-scrim");
  const sheet = overlay.querySelector(".bottom-sheet");
  scrim?.classList.remove("visible");
  sheet?.classList.remove("visible");
  state.sheet = null;

  if (immediate) {
    overlay.innerHTML = "";
    document.body.classList.remove("sheet-open");
    return;
  }

  sheetCloseTimer = setTimeout(() => {
    overlay.innerHTML = "";
    document.body.classList.remove("sheet-open");
  }, 240);
}

function sheetShell(title, body, subtitle = "") {
  return `
    <div class="sheet-scrim visible" data-close-sheet></div>
    <section class="bottom-sheet visible" role="dialog" aria-modal="true" aria-labelledby="sheet-title" tabindex="-1">
      <div class="sheet-handle"></div>
      <div class="sheet-heading">
        <div>
          <h2 id="sheet-title">${title}</h2>
          ${subtitle ? `<p class="sheet-subcopy">${subtitle}</p>` : ""}
        </div>
        <button class="sheet-close" type="button" data-close-sheet aria-label="關閉">
          ${icon("i-close")}
        </button>
      </div>
      ${body}
    </section>
  `;
}

function sheetProduct() {
  const product = PRODUCTS[state.selectedProduct || state.request.product];
  const id = state.selectedProduct || state.request.product;
  return sheetShell(
    "幫你送去 David 確認",
    `
      <div class="product-sheet-art">
        ${productArt(id, "large")}
      </div>
      <div class="product-sheet-copy">
        <h2>${product.name}</h2>
        <p>${product.short} · ${product.category}</p>
        <div class="product-price-row">
          <strong>HK$${product.price * state.qty}</strong>
          <div class="quantity-control" aria-label="貨品數量">
            <button type="button" data-qty="-1" aria-label="減少數量">${icon("i-minus")}</button>
            <span aria-live="polite">${state.qty}</span>
            <button type="button" data-qty="1" aria-label="增加數量">${icon("i-plus")}</button>
          </div>
        </div>
        <div class="product-note">
          ${icon("i-shield")}
          <span>${product.note}</span>
        </div>
        <div class="payment-summary">
          ${icon("i-card")}
          付款由 David 喺佢嘅電話確認
          <span>安全</span>
        </div>
        <button class="primary-button coral sheet-primary" type="button" data-confirm-request>
          ${icon("i-arrow-right")}
          通知 David 幫我買
        </button>
      </div>
    `,
    "價錢同數量會先畀屋企人睇清楚",
  );
}

function sheetAccount() {
  return sheetShell(
    "轉換預覽帳戶",
    `
      <p class="sheet-subcopy">呢個係課程原型，方便你睇晒家庭兩邊嘅真實流程。</p>
      <div class="account-list">
        <button class="account-option ${state.role === "elder" ? "active" : ""}" type="button" data-role="elder">
          <span class="account-option-avatar">陳</span>
          <span>
            <strong>陳婆婆</strong>
            <small>長者帳戶 · 沙田區</small>
          </span>
          ${icon("i-check")}
        </button>
        <button class="account-option ${state.role === "family" ? "active" : ""}" type="button" data-role="family">
          <span class="account-option-avatar">D</span>
          <span>
            <strong>David Chan</strong>
            <small>家庭付款人 · 已連結陳婆婆</small>
          </span>
          ${icon("i-check")}
        </button>
      </div>
    `,
  );
}

function sheetNotifications() {
  const pending = state.request.status === "pending";
  return sheetShell(
    "最新通知",
    `
      <div class="notification-list">
        <article class="notification-item">
          <span class="notification-icon coral">${icon(pending ? "i-bell" : "i-check")}</span>
          <div>
            <strong>${pending ? "David 已收到你嘅香米要求" : "David 已確認同付款"}</strong>
            <p>${pending ? "佢會盡快睇清楚，確認後你就可以等送貨。" : "CareCart 而家正準備你嘅訂單。"}</p>
            <time>今日 · 10:04</time>
          </div>
        </article>
        <article class="notification-item">
          <span class="notification-icon">${icon("i-truck")}</span>
          <div>
            <strong>上一個訂單已送到</strong>
            <p>11月8日嘅三層軟抽紙已經送到門口。</p>
            <time>11月8日 · 15:42</time>
          </div>
        </article>
      </div>
    `,
  );
}

function sheetSupport() {
  return sheetShell(
    "廣東話支援",
    `
      <article class="support-sheet-card">
        <span class="support-big-icon">${icon("i-phone")}</span>
        <h3>真人接聽，慢慢講</h3>
        <p>唔清楚貨品、送貨或者付款，打畀我哋就得。星期一至日，早上 9 時至晚上 8 時。</p>
        <span class="support-number">2888 6428</span>
        <button class="primary-button coral button-wide sheet-primary" type="button" data-demo-call>
          ${icon("i-phone")}
          打畀支援同事
        </button>
      </article>
    `,
  );
}

function sheetChat() {
  return sheetShell(
    "同支援同事對話",
    `
      <div class="voice-sheet" style="min-height: 260px">
        <div>
          <span class="success-ring" style="display: grid; width: 66px; height: 66px; margin: 0 auto 16px; border-radius: 50%; color: var(--pine); background: var(--mint); place-items: center">
            ${icon("i-message")}
          </span>
          <h2>你已經連到玲姐</h2>
          <p>支援同事會喺幾分鐘內回覆。你亦可以繼續用廣東話傳語音訊息。</p>
          <button class="primary-button coral button-wide sheet-primary" type="button" data-demo-chat>
            ${icon("i-mic")}
            開始語音對話
          </button>
        </div>
      </div>
    `,
  );
}

function sheetSettings() {
  return sheetShell(
    "付款同私隱",
    `
      <div class="settings-list" style="margin-top: 18px">
        <div class="settings-row">
          <span class="settings-icon">${icon("i-card")}</span>
          <span>
            <strong>付款方法</strong>
            <small>Visa 結尾 4821 · 只限 David</small>
          </span>
          <span class="linked-badge">已確認</span>
        </div>
        <div class="settings-row">
          <span class="settings-icon">${icon("i-lock")}</span>
          <span>
            <strong>長者帳戶保護</strong>
            <small>陳婆婆嘅帳戶冇儲存付款卡</small>
          </span>
          <span class="linked-badge">已開啟</span>
        </div>
        <div class="settings-row">
          <span class="settings-icon">${icon("i-shield")}</span>
          <span>
            <strong>私隱同意</strong>
            <small>只分享處理訂單所需資料</small>
          </span>
          ${icon("i-chevron")}
        </div>
      </div>
    `,
  );
}

function sheetVoice() {
  return sheetShell(
    "講出你想買嘅嘢",
    `
      <div class="voice-sheet">
        <div class="voice-sheet-inner">
          <span class="voice-mic-large">${icon("i-mic")}</span>
          <h2>我聽緊你講</h2>
          <p>例如：「我想買同上次一樣嘅米」</p>
          <div class="transcript" aria-live="polite">⋯ 等你開始講</div>
          <button class="outline-button button-wide sheet-primary" type="button" data-close-sheet>取消</button>
        </div>
      </div>
    `,
  );
}

function renderSheet() {
  const overlay = document.getElementById("app-overlay");
  if (!overlay) return;

  const builders = {
    product: sheetProduct,
    account: sheetAccount,
    notifications: sheetNotifications,
    support: sheetSupport,
    chat: sheetChat,
    settings: sheetSettings,
    voice: sheetVoice,
  };

  const builder = builders[state.sheet];
  overlay.innerHTML = builder ? builder() : "";
  const sheet = overlay.querySelector(".bottom-sheet");
  if (sheet) {
    requestAnimationFrame(() => {
      sheet.classList.add("visible");
      overlay.querySelector(".sheet-scrim")?.classList.add("visible");
      sheet.focus({ preventScroll: true });
    });
  }
}

function confirmRequest() {
  if (!state.selectedProduct) return;
  const now = new Date();
  state.request = {
    product: state.selectedProduct,
    qty: state.qty,
    status: "pending",
    time: now.toLocaleTimeString("zh-HK", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }),
  };
  saveState();
  closeSheet(true);
  navigate("orders");
  showToast(`已通知 David：${PRODUCTS[state.request.product].name}`);
}

function approveRequest() {
  state.request.status = "paid";
  saveState();
  renderApp();
  navigate("orders");
  showToast("已確認並付款，CareCart 開始準備訂單。");
}

function speakCurrentPage() {
  if (!("speechSynthesis" in window)) {
    showToast("呢個瀏覽器暫時未支援讀出功能。");
    return;
  }
  speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(
    "陳婆婆，你好。今日想買啲咩？你可以撳一下「講出嚟」，然後慢慢講。唔識用可以撳「幫手」，我哋有廣東話真人接聽。",
  );
  utterance.lang = "zh-HK";
  utterance.rate = 0.83;
  speechSynthesis.speak(utterance);
  showToast("正在讀出主頁內容。");
}

function updateShopResults() {
  const target = document.getElementById("shop-results");
  if (target) target.outerHTML = renderShopResults();
}

function handleDelegatedClick(event) {
  const viewButton = event.target.closest("[data-view]");
  if (viewButton) {
    navigate(viewButton.dataset.view);
    return;
  }

  const productButton = event.target.closest("[data-product]");
  if (productButton) {
    openSheet("product", productButton.dataset.product);
    return;
  }

  const categoryButton = event.target.closest("[data-category]");
  if (categoryButton) {
    state.category = categoryButton.dataset.category;
    if (state.view === "home") {
      navigate("shop");
    } else {
      renderMain();
    }
    return;
  }

  const orderTab = event.target.closest("[data-order-tab]");
  if (orderTab) {
    state.orderTab = orderTab.dataset.orderTab;
    renderMain();
    return;
  }

  const sheetButton = event.target.closest("[data-sheet]");
  if (sheetButton) {
    openSheet(sheetButton.dataset.sheet);
    return;
  }

  const closeButton = event.target.closest("[data-close-sheet]");
  if (closeButton) {
    closeSheet();
    return;
  }

  const roleButton = event.target.closest("[data-role]");
  if (roleButton) {
    setRole(roleButton.dataset.role);
    showToast(roleButton.dataset.role === "family" ? "已轉到 David 嘅家庭帳戶。" : "已轉到陳婆婆嘅長者帳戶。");
    return;
  }

  const qtyButton = event.target.closest("[data-qty]");
  if (qtyButton) {
    state.qty = Math.max(1, Math.min(9, state.qty + Number(qtyButton.dataset.qty)));
    renderSheet();
    return;
  }

  if (event.target.closest("[data-confirm-request]")) {
    confirmRequest();
    return;
  }

  if (event.target.closest("[data-approve]")) {
    approveRequest();
    return;
  }

  if (event.target.closest("[data-adjust]")) {
    openSheet("product", state.request.product);
    return;
  }

  if (event.target.closest("[data-action='read-aloud']")) {
    speakCurrentPage();
    return;
  }

  if (event.target.closest("[data-demo-call]")) {
    closeSheet();
    showToast("課程原型：已模擬致電 2888 6428。");
    return;
  }

  if (event.target.closest("[data-demo-chat]")) {
    closeSheet();
    showToast("已排隊，支援同事大約 2 分鐘內回覆。");
  }
}

function initSearch() {
  mainElement().addEventListener("input", (event) => {
    if (event.target.id !== "shop-search") return;
    state.search = event.target.value;
    updateShopResults();
  });
}

function initKeyboard() {
  document.addEventListener("keydown", (event) => {
    if (event.key === "Escape" && state.sheet) {
      closeSheet();
    }
  });
}

function initHashNavigation() {
  window.addEventListener("hashchange", () => {
    parseLocation();
    renderApp();
  });
}

function initClock() {
  const update = () => {
    const time = new Date().toLocaleTimeString("en-HK", {
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    });
    const el = document.getElementById("status-time");
    if (el) el.textContent = time;
  };
  update();
}

function initSplash() {
  const splash = document.getElementById("app-splash");
  window.setTimeout(() => splash?.classList.add("hidden"), 850);
}

document.addEventListener("DOMContentLoaded", () => {
  parseLocation();
  renderApp();
  initSearch();
  initKeyboard();
  initHashNavigation();
  initClock();
  initSplash();
  document.addEventListener("click", handleDelegatedClick);
});
