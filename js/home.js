/* 首頁專屬邏輯 */
const { ref, reactive, computed, onMounted, onUnmounted } = Vue;

RJ.mountPage({
  setup() {
    /* ----- 1. 快速預約（航空公司風格日期＋時間選擇彈窗） ----- */
    const today = RJ.todayStr();
    const tomorrow = RJ.addDays(today, 1); // 擷取當天日期後，隔天起可點選顯示
    const datePlaceholder = tomorrow.replace(/-/g, '/');
    const businessHours = RJ.BUSINESS_HOURS;
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

    const quickSearch = ref({
      pickupDate: '',
      pickupTime: '',
      returnDate: '',
      returnTime: ''
    });

    const pickupFieldError = ref('');
    const returnFieldError = ref('');

    const showDateModal = ref(false);
    const showLineModal = ref(false);
    const pickupTimeError = ref('');
    const returnTimeError = ref('');
    const draft = reactive({
      pickupDate: '',
      pickupTime: '',
      returnDate: '',
      returnTime: ''
    });

    const openLineModal = () => { showLineModal.value = true; };
    const closeLineModal = () => { showLineModal.value = false; };

    const isPickupComplete = computed(() => Boolean(draft.pickupDate && draft.pickupTime));
    const isReturnComplete = computed(() => Boolean(draft.returnDate && draft.returnTime));

    const isDraftWithinOneWeek = computed(() =>
      Boolean(draft.pickupDate) && RJ.isWithinOneWeek(draft.pickupDate)
    );

    const hasMultiDayRange = computed(() =>
      Boolean(draft.pickupDate && draft.returnDate && draft.returnDate > draft.pickupDate)
    );

    // 隨時將使用者在彈窗內的點選同步回首頁資料
    const syncToQuickSearch = () => {
      quickSearch.value = {
        pickupDate: draft.pickupDate,
        pickupTime: draft.pickupTime,
        returnDate: draft.returnDate,
        returnTime: draft.returnTime
      };
    };

    const pad2 = (n) => String(n).padStart(2, '0');
    const formatSlash = (iso) => (iso ? iso.replace(/-/g, '/') : '');
    const toMinutes = (t) => {
      const [h, m] = t.split(':').map(Number);
      return h * 60 + m;
    };
    const addFourHours = (timeStr) => {
      const total = toMinutes(timeStr) + 240;
      if (total <= 19 * 60) {
        return { dayOffset: 0, time: `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}` };
      }
      return { dayOffset: 1, time: '08:00' };
    };

    // 日曆顯示月份（從隔天的月份開始，一次顯示兩個月）
    const [initY, initM] = tomorrow.split('-').map(Number);
    const baseYear = ref(initY);
    const baseMonth = ref(initM - 1); // 0-indexed

    const canPrevMonth = computed(() => {
      const now = new Date();
      return baseYear.value > now.getFullYear() ||
        (baseYear.value === now.getFullYear() && baseMonth.value > now.getMonth());
    });

    const shiftMonth = (delta) => {
      const d = new Date(baseYear.value, baseMonth.value + delta, 1);
      baseYear.value = d.getFullYear();
      baseMonth.value = d.getMonth();
    };

    const buildMonth = (year, monthIndex) => {
      const firstDow = new Date(year, monthIndex, 1).getDay();
      const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
      const cells = [];
      for (let i = 0; i < firstDow; i++) cells.push(null);
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = `${year}-${pad2(monthIndex + 1)}-${pad2(d)}`;
        cells.push({
          day: d,
          iso,
          disabled: iso < tomorrow
        });
      }
      return {
        key: `${year}-${monthIndex}`,
        title: `${year} 年 ${monthIndex + 1} 月`,
        cells
      };
    };

    const visibleMonths = computed(() => {
      const m1 = buildMonth(baseYear.value, baseMonth.value);
      const next = new Date(baseYear.value, baseMonth.value + 1, 1);
      const m2 = buildMonth(next.getFullYear(), next.getMonth());
      return [m1, m2];
    });

    const isInRange = (iso) => {
      if (!draft.pickupDate || !draft.returnDate) return false;
      return iso > draft.pickupDate && iso < draft.returnDate;
    };

    // 判斷還車時間選項是否小於 4 小時（同日租借或未選還車日時，小於取車時間 +4 小時皆灰字停用）
    const isReturnTimeDisabled = (timeStr) => {
      if (!draft.pickupTime) return false;
      const isSameDay = !draft.pickupDate || !draft.returnDate || draft.pickupDate === draft.returnDate;
      if (!isSameDay) return false;
      return toMinutes(timeStr) < toMinutes(draft.pickupTime) + 240;
    };

    const syncReturnTimeForSameDay = () => {
      if (!draft.pickupTime) return;
      const isSameDay = !draft.pickupDate || !draft.returnDate || draft.pickupDate === draft.returnDate;
      if (isSameDay) {
        const next = addFourHours(draft.pickupTime);
        if (next.dayOffset) {
          if (draft.pickupDate) draft.returnDate = RJ.addDays(draft.pickupDate, 1);
          draft.returnTime = '08:00';
        } else if (!draft.returnTime || toMinutes(draft.returnTime) < toMinutes(draft.pickupTime) + 240) {
          draft.returnTime = next.time;
        }
        returnTimeError.value = '';
      }
    };

    const selectCalDate = (iso) => {
      // 未選取車日、或已選完區間、或點選早於取車日時 -> 重新設定取車日
      if (!draft.pickupDate || (draft.pickupDate && draft.returnDate) || iso < draft.pickupDate) {
        draft.pickupDate = iso;
        draft.returnDate = '';
        if (draft.pickupTime) {
          const next = addFourHours(draft.pickupTime);
          draft.returnTime = next.dayOffset ? '08:00' : next.time;
          returnTimeError.value = '';
        }
        syncToQuickSearch();
        return;
      }
      draft.returnDate = iso;
      syncReturnTimeForSameDay();
      syncToQuickSearch();
    };

    const onDraftPickupTimeChange = () => {
      pickupTimeError.value = '';
      if (draft.pickupTime) {
        const next = addFourHours(draft.pickupTime);
        if (!draft.pickupDate || !draft.returnDate || draft.pickupDate === draft.returnDate) {
          if (next.dayOffset && draft.pickupDate) {
            draft.returnDate = RJ.addDays(draft.pickupDate, 1);
            draft.returnTime = '08:00';
          } else {
            draft.returnTime = next.time;
          }
          returnTimeError.value = '';
        }
      }
      syncToQuickSearch();
    };

    const onDraftReturnTimeChange = () => {
      returnTimeError.value = '';
      syncToQuickSearch();
    };

    const openDateModal = () => {
      draft.pickupDate = quickSearch.value.pickupDate || '';
      draft.pickupTime = quickSearch.value.pickupTime || '';
      draft.returnDate = quickSearch.value.returnDate || '';
      draft.returnTime = quickSearch.value.returnTime || '';
      pickupTimeError.value = '';
      returnTimeError.value = '';
      if (draft.pickupDate) {
        const [y, m] = draft.pickupDate.split('-').map(Number);
        baseYear.value = y;
        baseMonth.value = m - 1;
      }
      showDateModal.value = true;
    };

    const closeDateModal = () => {
      // 未按確認而直接關閉視窗：清空所有日期與時間資訊，回到預設
      draft.pickupDate = '';
      draft.pickupTime = '';
      draft.returnDate = '';
      draft.returnTime = '';
      pickupTimeError.value = '';
      returnTimeError.value = '';
      quickSearch.value = { pickupDate: '', pickupTime: '', returnDate: '', returnTime: '' };
      showDateModal.value = false;
    };

    const confirmDateModal = () => {
      if (isDraftWithinOneWeek.value) {
        openLineModal();
        return;
      }
      pickupTimeError.value = !draft.pickupTime ? '請選擇取車時間' : '';
      returnTimeError.value = !draft.returnTime ? '請選擇還車時間' : '';
      if (pickupTimeError.value || returnTimeError.value) {
        return;
      }
      if (draft.pickupDate && !draft.returnDate) {
        const next = addFourHours(draft.pickupTime);
        draft.returnDate = next.dayOffset ? RJ.addDays(draft.pickupDate, 1) : draft.pickupDate;
        draft.returnTime = next.time;
      }
      syncToQuickSearch();
      pickupFieldError.value = '';
      returnFieldError.value = '';
      showDateModal.value = false;
    };

    const handleQuickBooking = () => {
      const { pickupDate, pickupTime, returnDate, returnTime } = quickSearch.value;
      pickupFieldError.value = !pickupDate ? '請輸入日期' : (!pickupTime ? '請輸入時間' : '');
      returnFieldError.value = !returnDate ? '請輸入日期' : (!returnTime ? '請輸入時間' : '');
      if (pickupFieldError.value || returnFieldError.value) {
        return;
      }
      RJ.saveJSON('ridejapan_quick_search', quickSearch.value);
      window.location.href = 'fleet.html?from=home';
    };

    const scrollToFeatured = () => {
      const target = document.querySelector('#featured-bikes');
      if (target) target.scrollIntoView({ behavior: 'smooth' });
      else window.location.href = 'fleet.html';
    };

    /* ----- 2. Hero 輪播（自動、按鈕、鍵盤、觸控滑動） ----- */
    const heroSlides = ref(['./img/mumamoto-bg1.jpg', './img/mumamoto-bg2.jpg']);
    const currentSlide = ref(0);
    const slideDirection = ref('slide-left');
    let slideTimer = null;

    const startAutoSlide = () => {
      slideTimer = setInterval(() => {
        slideDirection.value = 'slide-left';
        currentSlide.value = (currentSlide.value + 1) % heroSlides.value.length;
      }, 5000);
    };
    const resetAutoSlide = () => { clearInterval(slideTimer); startAutoSlide(); };

    const nextSlide = () => {
      slideDirection.value = 'slide-left';
      currentSlide.value = (currentSlide.value + 1) % heroSlides.value.length;
      resetAutoSlide();
    };
    const prevSlide = () => {
      slideDirection.value = 'slide-right';
      currentSlide.value = (currentSlide.value - 1 + heroSlides.value.length) % heroSlides.value.length;
      resetAutoSlide();
    };
    const goToSlide = (index) => {
      if (index === currentSlide.value) return;
      slideDirection.value = index > currentSlide.value ? 'slide-left' : 'slide-right';
      currentSlide.value = index;
      resetAutoSlide();
    };

    let touchX = null;
    let touchY = null;
    const onTouchStart = (e) => { touchX = e.touches[0].clientX; touchY = e.touches[0].clientY; };
    const onTouchEnd = (e) => {
      if (touchX === null) return;
      const dx = e.changedTouches[0].clientX - touchX;
      const dy = e.changedTouches[0].clientY - touchY;
      touchX = touchY = null;
      if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
        dx < 0 ? nextSlide() : prevSlide();
      }
    };

    const onKeyDown = (e) => {
      if (showLineModal.value && e.key === 'Escape') { closeLineModal(); return; }
      if (showDateModal.value && e.key === 'Escape') closeDateModal();
    };

    onMounted(() => {
      startAutoSlide();
      document.addEventListener('keydown', onKeyDown);
    });
    onUnmounted(() => {
      clearInterval(slideTimer);
      document.removeEventListener('keydown', onKeyDown);
    });

    /* ----- 3. 靜態內容 ----- */
    const latestNews = ref([
      { id: 1, date: '2026-12-10', tag: '新車入庫', title: '2026 年式 Kawasaki Z900RS 與 YAMAHA XSR900 GP 正式開放預約！' },
      { id: 2, date: '2026-12-05', tag: '營業公告', title: '冬季熊本阿蘇地區氣溫較低，預約取車免費提供防風護具與保暖手套租借。' },
      { id: 3, date: '2026-11-28', tag: '優惠活動', title: '提早 30 天完成線上預約，即享多日租借基本費用專屬折扣。' }
    ]);

    const routes = ref([
      { id: 1, region: '熊本阿蘇', title: '熊本・阿蘇火山環線', distance: '154 km', difficulty: '中級', spots: '草千里ヶ浜 • 阿蘇山中岳 • 大觀峰展望台' },
      { id: 2, region: '富士山箱根', title: '富士山・箱根伊豆極致天際線', distance: '182 km', difficulty: '中級', spots: '蘆之湖 Skyway • 大觀山 • 富士五湖' },
      { id: 3, region: '京都美山', title: '京都・琵琶湖與美山茅葺之里', distance: '135 km', difficulty: '初級', spots: '美山かやぶきの里 • 周山街道 • 琵琶湖西岸' },
      { id: 4, region: '北海道富良野', title: '北海道・富良野與美瑛拼布之路', distance: '198 km', difficulty: '初級', spots: '雲霄飛車之路 • 青池 • 四季彩之丘' },
      { id: 5, region: '長野高原', title: '長野・維納斯公路雲海山道', distance: '142 km', difficulty: '中級', spots: '白樺湖 • 霧峰高原 • 美原高原美術館' },
      { id: 6, region: '瀨戶內海', title: '瀨戶內海・島波海道跨海巡禮', distance: '126 km', difficulty: '初級', spots: '尾道 • 來島海峽大橋 • 龜老山展望公園' }
    ]);

    const features = ref([
      { icon: '🏍️', title: '免除全額購車成本', desc: '透過彈性日租或時租，無需負擔高額購車稅金與折舊，輕鬆享受日本騎乘。' },
      { icon: '🔧', title: '專業保養與保險管理', desc: '所有車輛皆由合作車行定期維護並包含完整保險，取車即可安心上路。' },
      { icon: '📍', title: '熊本據點取還', desc: '營業所位於熊本縣大津町，鄰近阿蘇，取車後即可前往阿蘇山道與九州各大景點。' },
      { icon: '🧤', title: '騎乘裝備租借', desc: '提供安全帽、防風護具與保暖手套等裝備租借，輕裝來日本也能安心騎乘。' }
    ]);

    const bikes = RJ.bikes;
    const carouselBikes = computed(() => [...bikes, ...bikes]);

    return {
      datePlaceholder, businessHours, weekdays, quickSearch,
      pickupFieldError, returnFieldError,
      showDateModal, showLineModal, openLineModal, closeLineModal,
      pickupTimeError, returnTimeError,
      isPickupComplete, isReturnComplete,
      draft, visibleMonths, canPrevMonth,
      isDraftWithinOneWeek, hasMultiDayRange, isReturnTimeDisabled,
      formatSlash, isInRange, shiftMonth, selectCalDate,
      onDraftPickupTimeChange, onDraftReturnTimeChange,
      openDateModal, closeDateModal, confirmDateModal,
      handleQuickBooking, scrollToFeatured,
      heroSlides, currentSlide, slideDirection, nextSlide, prevSlide, goToSlide,
      onTouchStart, onTouchEnd,
      latestNews, routes, features, carouselBikes,
      modalOpen: computed(() => Boolean(RJ.store.activeBike)),
      openBookingModal: RJ.openBooking, openInfoAlert: RJ.openInfo
    };
  }
});
