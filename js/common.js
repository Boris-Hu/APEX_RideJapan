/* 騋日本 RideJapan - 共用邏輯（所有頁面載入）
 * 內容：車款資料、預約清單（localStorage）、共用元件（頁首／頁尾／彈窗）、mountPage()
 * 各頁專屬邏輯請放在 js/<頁面>.js，並呼叫 RJ.mountPage({ setup() {...} })
 */
(function () {
  const { createApp, reactive, computed } = Vue;

  /* ---------- 工具函式 ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const toDateStr = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const todayStr = () => toDateStr(new Date());
  const addDays = (str, n) => {
    const [y, m, d] = str.split('-').map(Number);
    return toDateStr(new Date(y, m - 1, d + n));
  };
  const loadJSON = (key, fallback) => {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      return v === null || v === undefined ? fallback : v;
    } catch (e) {
      return fallback;
    }
  };
  const saveJSON = (key, value) => {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch (e) { /* 隱私模式等情況忽略 */ }
  };
  const openPicker = (e) => {
    try {
      if (e && e.target && typeof e.target.showPicker === 'function') {
        e.target.showPicker();
      }
    } catch (err) { /* 部分瀏覽器不支援或非使用者手勢時忽略 */ }
  };
  // 一周內（今天起至 7 天後）皆須透過官方 LINE 聯繫，線上預約須大於一周後
  const isWithinOneWeek = (dateStr) => Boolean(dateStr) && dateStr >= todayStr() && dateStr <= addDays(todayStr(), 7);

  // 營業時間 08:00 ~ 19:00（每 30 分鐘一格）
  const BUSINESS_HOURS = [];
  for (let h = 8; h <= 19; h++) {
    BUSINESS_HOURS.push(`${pad(h)}:00`);
    if (h < 19) BUSINESS_HOURS.push(`${pad(h)}:30`);
  }

  /* ---------- 品牌清單（圖片稍後補上） ---------- */
  const BRANDS = [
    { id: 'KAWASAKI', name: 'KAWASAKI', logo: '' },
    { id: 'YAMAHA', name: 'YAMAHA', logo: '' },
    { id: 'TRIUMPH', name: 'TRIUMPH', logo: '' },
    { id: 'SUZUKI', name: 'SUZUKI', logo: '' }
  ];

  /* ---------- 車款資料（營業所僅熊本，目前統一基本費用 ¥15,250，等級與年份設不同數值以測試排序） ---------- */
  const bikes = [
    { id: 1, name: 'Kawasaki Z900RS', brand: 'KAWASAKI', cc: 900, grade: 'P-5', year: 2025, baseFee: 15250, hourlyRate: 3390,
      image: 'https://images.unsplash.com/photo-1622185135505-2d795003994a?auto=format&fit=crop&w=800&q=80',
      images: [
        'https://images.unsplash.com/photo-1622185135505-2d795003994a?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80'
      ] },
    { id: 2, name: 'YAMAHA XSR900 GP', brand: 'YAMAHA', cc: 900, grade: 'P-6', year: 2026, baseFee: 15250, hourlyRate: 3390,
      image: 'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
      images: [
        'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1622185135505-2d795003994a?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=80'
      ] },
    { id: 3, name: 'Triumph Daytona 765 Moto2', brand: 'TRIUMPH', cc: 765, grade: 'P-7', year: 2023, baseFee: 15250, hourlyRate: 3390,
      image: 'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
      images: [
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1558980394-4c7c9299fe96?auto=format&fit=crop&w=800&q=80'
      ] },
    { id: 4, name: 'Kawasaki Eliminator 400', brand: 'KAWASAKI', cc: 400, grade: 'P-3', year: 2024, baseFee: 15250, hourlyRate: 3390,
      image: 'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=80',
      images: [
        'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1622185135505-2d795003994a?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80'
      ] },
    { id: 5, name: 'Kawasaki ZX-25R SE', brand: 'KAWASAKI', cc: 250, grade: 'P-4', year: 2022, baseFee: 15250, hourlyRate: 3390,
      image: 'https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&w=800&q=80',
      images: [
        'https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1568772585407-9361f9bf3a87?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1591637333184-19aa84b3e01f?auto=format&fit=crop&w=800&q=80'
      ] },
    { id: 6, name: 'SUZUKI V-STROM 250', brand: 'SUZUKI', cc: 250, grade: 'P-2', year: 2021, baseFee: 15250, hourlyRate: 3390,
      image: 'https://images.unsplash.com/photo-1558980394-4c7c9299fe96?auto=format&fit=crop&w=800&q=80',
      images: [
        'https://images.unsplash.com/photo-1558980394-4c7c9299fe96?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1558981806-ec527fa84c39?auto=format&fit=crop&w=800&q=80',
        'https://images.unsplash.com/photo-1609630875171-b1321377ee65?auto=format&fit=crop&w=800&q=80'
      ] }
  ];

  /* ---------- 查詢可預約車輛 API（後端串接預留區） ---------- */
  const fetchAvailableBikes = async ({ pickupDate, pickupTime, returnDate, returnTime }) => {
    /*
    // === 後端 API 串接區（後端上線後取消此段註解，並移除下方本地模擬） ===
    const params = new URLSearchParams({
      pickupDate: pickupDate || '',
      pickupTime: pickupTime || '',
      returnDate: returnDate || '',
      returnTime: returnTime || ''
    });
    const res = await fetch(`/api/bikes/available?${params.toString()}`, {
      method: 'GET',
      headers: { 'Accept': 'application/json' }
    });
    if (!res.ok) {
      throw new Error(`查詢可預約車輛失敗 (HTTP ${res.status})`);
    }
    const data = await res.json();
    // 預期回傳格式：{ availableBikeIds: [1, 2, 3] } 或 { bikes: [...] }
    return Array.isArray(data.availableBikeIds)
      ? bikes.filter((b) => data.availableBikeIds.includes(b.id))
      : (data.bikes || bikes);
    */

    // === 本地模擬：排除在指定日期區間內已加入預約清單的車輛 ===
    if (!pickupDate || !returnDate) return [...bikes];
    const bookedIds = new Set(
      store.bookings
        .filter((b) => b.pickupDate >= pickupDate && b.pickupDate <= returnDate)
        .map((b) => b.bikeId)
    );
    return bikes.filter((b) => !bookedIds.has(b.id));
  };

  /* ---------- 全站共用狀態 ---------- */
  const BOOKINGS_KEY = 'ridejapan_bookings';
  const store = reactive({
    bookings: loadJSON(BOOKINGS_KEY, []),
    activeBike: null,
    rentType: 'daily',
    rentDuration: 2,
    pickupDate: '',
    pickupTime: '09:00',
    formError: '',
    showBookings: false,
    showLogin: false,
    loginEmail: '',
    loginPassword: '',
    infoTitle: '',
    toast: ''
  });

  let toastTimer = null;
  const showToast = (msg) => {
    store.toast = msg;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { store.toast = ''; }, 3500);
  };

  const closeAll = () => {
    store.activeBike = null;
    store.showBookings = false;
    store.showLogin = false;
    store.infoTitle = '';
  };

  const openBooking = (bike) => {
    closeAll();
    store.activeBike = bike;
    store.rentType = 'daily';
    store.rentDuration = 2;
    store.pickupDate = addDays(todayStr(), 8);
    store.pickupTime = '09:00';
    store.formError = '';
  };
  const closeBooking = () => { store.activeBike = null; };

  const validateModalPickupDate = () => {
    if (!store.pickupDate) { store.formError = ''; return; }
    if (store.pickupDate < todayStr()) {
      store.formError = '取車日期不能早於今天。';
    } else if (isWithinOneWeek(store.pickupDate)) {
      store.formError = '一周內預約請洽官方LINE聯繫';
    } else {
      store.formError = '';
    }
  };

  const maxDuration = () => (store.rentType === 'daily' ? 30 : 24);

  const calculatedTotal = computed(() => {
    if (!store.activeBike) return 0;
    const rate = store.rentType === 'daily' ? store.activeBike.baseFee : store.activeBike.hourlyRate;
    const n = Number(store.rentDuration);
    return Number.isFinite(n) && n > 0 ? rate * n : 0;
  });

  const submitBooking = () => {
    const bike = store.activeBike;
    if (!bike) return;
    const n = Number(store.rentDuration);
    if (!store.pickupDate) { store.formError = '請選擇取車日期。'; return; }
    if (store.pickupDate < todayStr()) { store.formError = '取車日期不能早於今天。'; return; }
    if (isWithinOneWeek(store.pickupDate)) { store.formError = '一周內預約請洽官方LINE聯繫'; return; }
    if (!Number.isInteger(n) || n < 1 || n > maxDuration()) {
      store.formError = `${store.rentType === 'daily' ? '租借天數' : '租借時數'}請輸入 1 ~ ${maxDuration()} 的整數。`;
      return;
    }
    store.bookings.push({
      uid: Date.now() + '-' + Math.random().toString(36).slice(2, 7),
      bikeId: bike.id,
      bikeName: bike.name,
      rentType: store.rentType,
      duration: n,
      pickupDate: store.pickupDate,
      pickupTime: store.pickupTime,
      total: calculatedTotal.value
    });
    saveJSON(BOOKINGS_KEY, store.bookings);
    store.activeBike = null;
    showToast(`已加入預約：${bike.name}（${store.pickupDate} ${store.pickupTime}）`);
  };

  const removeBooking = (uid) => {
    store.bookings = store.bookings.filter((b) => b.uid !== uid);
    saveJSON(BOOKINGS_KEY, store.bookings);
  };

  const openBookings = () => { closeAll(); store.showBookings = true; };
  const openLogin = () => { closeAll(); store.showLogin = true; };
  const openInfo = (title) => { closeAll(); store.infoTitle = title; };
  const submitLogin = () => {
    store.showLogin = false;
    showToast('會員登入功能建置中，敬請期待。');
  };

  /* ---------- 共用元件 ---------- */
  const navItems = [
    { href: 'index.html', label: '首頁' },
    { href: 'news.html', label: '最新消息' },
    { href: 'fleet.html', label: '車種一覽' },
    { href: 'steps.html', label: '租借服務' },
    { href: 'gear-shop.html', label: '部品商城' }
    // { href: 'bookings.html', label: '預約行程' } // 待會員功能完成後取消註解啟用
  ];

  const SiteHeader = {
    props: { active: { type: String, default: '' } },
    setup() {
      return { s: store, nav: navItems, openLogin, openBookings };
    },
    template: `
      <header class="navbar">
        <div class="container nav-content">
          <a href="index.html" class="logo"><img src="./img/title.jpg" alt="騋日本 Logo"></a>
          <nav class="nav-links" aria-label="主選單">
            <a v-for="n in nav" :key="n.href" :href="n.href" :class="{ active: n.href === active }">{{ n.label }}</a>
          </nav>
          <div class="nav-actions">
            <button class="btn btn-primary" @click="openLogin">會員登入</button>
            <button class="btn btn-outline" @click="openBookings">預約車輛 ({{ s.bookings.length }})</button>
          </div>
        </div>
      </header>`
  };

  const SiteFooter = {
    setup() {
      const scrollToTop = () => window.scrollTo({ top: 0, behavior: 'smooth' });
      return { nav: navItems, openInfo, scrollToTop };
    },
    template: `
      <footer class="footer">
        <div class="container">
          <div class="footer-qr-section">
            <div class="footer-qr-columns">
              <div class="footer-qr-group">
                <p class="footer-qr-title">聯絡我們:</p>
                <div class="social-qr-grid">
                  <a href="https://www.instagram.com/ridejapan_demo" target="_blank" rel="noopener" class="social-qr-box social-ig" aria-label="Instagram"><span class="qr-label">IG</span><span class="qr-sub">QR Code</span></a>
                  <a href="https://www.facebook.com/ridejapan_demo" target="_blank" rel="noopener" class="social-qr-box social-fb" aria-label="Facebook"><span class="qr-label">FB</span><span class="qr-sub">QR Code</span></a>
                  <a href="https://www.youtube.com/@ridejapan_demo" target="_blank" rel="noopener" class="social-qr-box social-yt social-hidden" aria-label="YouTube"><span class="qr-label">YT</span><span class="qr-sub">QR Code</span></a>
                  <a href="https://line.me/R/ti/p/@ridejapan_demo" target="_blank" rel="noopener" class="social-qr-box social-line" aria-label="LINE"><span class="qr-label">LINE</span><span class="qr-sub">QR Code</span></a>
                </div>
              </div>

              <div class="footer-qr-group footer-qr-community">
                <p class="footer-qr-title">LINE社群</p>
                <div class="social-qr-grid">
                  <a href="https://line.me/ti/g2/GhLRz9DjUzK34aO2j8LOYMDo9dGWUMYsyM6d6w?utm_source=invitation&utm_medium=link_copy&utm_campaign=default" target="_blank" rel="noopener" class="social-qr-box social-line social-line-community" aria-label="LINE社群">
                    <img src="./Line_QR.jpg" alt="LINE社群 QR Code">
                  </a>
                </div>
              </div>
            </div>
          </div>

          <div class="footer-grid">
            <div class="footer-col footer-brand">
              <a href="index.html"><img src="./img/title.jpg" alt="騋日本 Logo" class="footer-logo"></a>
              <p class="footer-desc">專為台灣與海外騎士打造的日本重機租賃平台。提供完善保養與保險，讓你輕鬆展開日本自駕騎乘之旅。</p>
            </div>

            <div class="footer-col">
              <h4>快速導覽</h4>
              <ul class="footer-list">
                <li v-for="n in nav" :key="n.href"><a :href="n.href">{{ n.label }}</a></li>
              </ul>
            </div>

            <div class="footer-col">
              <h4>服務與條款</h4>
              <ul class="footer-list">
                <li><a href="steps.html">租借服務與流程</a></li>
                <li><a href="#" @click.prevent="openInfo('租車條款與保險說明')">租車條款與保險</a></li>
                <li><a href="#" @click.prevent="openInfo('日本駕照譯本辦理教學')">駕照譯本須知</a></li>
                <li><a href="#" @click.prevent="openInfo('常見問題 FAQ')">常見問題 (FAQ)</a></li>
              </ul>
            </div>

            <div class="footer-col">
              <h4>聯絡方式</h4>
              <p class="company-name">ApexHP株式會社</p>
              <ul class="footer-contact">
                <li>📍 地址：熊本県菊池郡大津町大字大津1518番地14</li>
                <li>✉️ 信箱：service@ridejapan.co</li>
                <li>🕒 營業時間：08:00 - 19:00 (JST)</li>
              </ul>
            </div>
          </div>

          <div class="footer-bottom"><p>© 2026 騋日本 RideJapan. All rights reserved.</p></div>
        </div>
        <button class="floating-back-to-top" @click="scrollToTop" aria-label="回到頂部">↑ 頂部</button>
      </footer>`
  };

  const SiteOverlays = {
    setup() {
      const onKey = (e) => { if (e.key === 'Escape') closeAll(); };
      Vue.onMounted(() => document.addEventListener('keydown', onKey));
      Vue.onUnmounted(() => document.removeEventListener('keydown', onKey));
      const rentTypeLabel = (t) => (t === 'daily' ? '日' : '時');
      return {
        s: store, calculatedTotal, maxDuration,
        closeAll, closeBooking, submitBooking, removeBooking, submitLogin,
        validateModalPickupDate, openPicker, businessHours: BUSINESS_HOURS,
        minDate: todayStr, rentTypeLabel
      };
    },
    template: `
      <div>
        <!-- 預約與費用試算 -->
        <div class="modal-backdrop" v-if="s.activeBike" @click.self="closeBooking" role="dialog" aria-modal="true">
          <div class="modal-card">
            <button class="modal-close" @click="closeBooking" aria-label="關閉">✕</button>
            <h2>{{ s.activeBike.name }}</h2>
            <p class="modal-subtitle">{{ s.activeBike.brand }} • {{ s.activeBike.cc }}cc • 等級 {{ s.activeBike.grade }} • {{ s.activeBike.year }}年式</p>
            <form @submit.prevent="submitBooking" novalidate>
              <div class="form-group">
                <label for="m-rent-type">計費方式</label>
                <select id="m-rent-type" v-model="s.rentType">
                  <option value="daily">日租計算 (¥{{ s.activeBike.baseFee.toLocaleString() }}/日)</option>
                  <option value="hourly">時租計算 (¥{{ s.activeBike.hourlyRate.toLocaleString() }}/時)</option>
                </select>
              </div>
              <div class="form-group">
                <label for="m-duration">{{ s.rentType === 'daily' ? '租借天數' : '租借時數' }}（1 ~ {{ maxDuration() }}）</label>
                <input id="m-duration" type="number" v-model.number="s.rentDuration" min="1" :max="maxDuration()" step="1">
              </div>
              <div class="form-group">
                <label for="m-pickup">取車日期與時間</label>
                <div class="modal-datetime">
                  <input id="m-pickup" type="date" v-model="s.pickupDate" :min="minDate()" @click="openPicker" @keydown.prevent @paste.prevent @change="validateModalPickupDate">
                  <select id="m-pickup-time" v-model="s.pickupTime" aria-label="取車時間">
                    <option v-for="t in businessHours" :key="t" :value="t">{{ t }}</option>
                  </select>
                </div>
              </div>
              <p class="form-error" v-if="s.formError" role="alert">{{ s.formError }}</p>
              <div class="total-price">預估總金額：<span>¥{{ calculatedTotal.toLocaleString() }}</span></div>
              <button type="submit" class="btn btn-primary btn-block modal-submit">送出預約申請</button>
            </form>
          </div>
        </div>

        <!-- 預約車輛清單 -->
        <div class="modal-backdrop" v-if="s.showBookings" @click.self="closeAll" role="dialog" aria-modal="true">
          <div class="modal-card">
            <button class="modal-close" @click="closeAll" aria-label="關閉">✕</button>
            <h2>預約車輛清單</h2>
            <p class="modal-subtitle" v-if="s.bookings.length === 0">目前尚無預約車輛，請至「車種一覽」選擇車款。</p>
            <ul class="booking-list" v-else>
              <li v-for="b in s.bookings" :key="b.uid">
                <div>
                  <strong>{{ b.bikeName }}</strong>
                  <div class="booking-meta">取車 {{ b.pickupDate }}{{ b.pickupTime ? ' ' + b.pickupTime : '' }} • {{ b.duration }} {{ rentTypeLabel(b.rentType) }}租 • ¥{{ b.total.toLocaleString() }}</div>
                </div>
                <button class="booking-remove" @click="removeBooking(b.uid)" :aria-label="'移除 ' + b.bikeName">移除</button>
              </li>
            </ul>
            <a href="fleet.html" class="btn btn-outline btn-block modal-submit">瀏覽車種一覽</a>
          </div>
        </div>

        <!-- 會員登入 -->
        <div class="modal-backdrop" v-if="s.showLogin" @click.self="closeAll" role="dialog" aria-modal="true">
          <div class="modal-card">
            <button class="modal-close" @click="closeAll" aria-label="關閉">✕</button>
            <h2>會員登入</h2>
            <p class="modal-subtitle">登入後可管理預約並上傳駕照資料（功能建置中）。</p>
            <form @submit.prevent="submitLogin">
              <div class="form-group">
                <label for="l-email">電子信箱</label>
                <input id="l-email" type="email" v-model="s.loginEmail" autocomplete="email" required>
              </div>
              <div class="form-group">
                <label for="l-pass">密碼</label>
                <input id="l-pass" type="password" v-model="s.loginPassword" autocomplete="current-password" required>
              </div>
              <button type="submit" class="btn btn-primary btn-block">登入</button>
            </form>
          </div>
        </div>

        <!-- 資訊彈窗 -->
        <div class="modal-backdrop" v-if="s.infoTitle" @click.self="closeAll" role="dialog" aria-modal="true">
          <div class="modal-card">
            <button class="modal-close" @click="closeAll" aria-label="關閉">✕</button>
            <h2>{{ s.infoTitle }}</h2>
            <p class="modal-subtitle">內容建置中，之後可串接獨立頁面。</p>
            <button class="btn btn-primary btn-block" @click="closeAll">我知道了</button>
          </div>
        </div>

        <!-- 提示訊息 -->
        <div class="toast" v-if="s.toast" role="status" aria-live="polite">{{ s.toast }}</div>
      </div>`
  };

  /* ---------- 頁面掛載 ---------- */
  function mountPage(options) {
    const app = createApp(options || {});
    app.component('site-header', SiteHeader);
    app.component('site-footer', SiteFooter);
    app.component('site-overlays', SiteOverlays);
    return app.mount('#app');
  }

  window.RJ = {
    bikes, BRANDS, store, mountPage,
    todayStr, addDays, loadJSON, saveJSON,
    openPicker, isWithinOneWeek, BUSINESS_HOURS, fetchAvailableBikes,
    openBooking, openInfo, openBookings, openLogin
  };
})();
