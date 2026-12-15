/* 車種一覽專屬邏輯 */
const { ref, reactive, computed, onMounted, onUnmounted } = Vue;

RJ.mountPage({
  setup() {
    const today = RJ.todayStr();
    const tomorrow = RJ.addDays(today, 1);
    const datePlaceholder = tomorrow.replace(/-/g, '/');
    const businessHours = RJ.BUSINESS_HOURS;
    const brands = RJ.BRANDS;
    const weekdays = ['日', '一', '二', '三', '四', '五', '六'];

    /* ----- 1. 日期與時間狀態（與首頁同步的航空公司風格行事曆彈窗） ----- */
    const pickupDate = ref('');
    const pickupTime = ref('');
    const returnDate = ref('');
    const returnTime = ref('');
    const isLoading = ref(false);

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

    const isPickupComplete = computed(() => Boolean(draft.pickupDate && draft.pickupTime));
    const isReturnComplete = computed(() => Boolean(draft.returnDate && draft.returnTime));
    const isDraftWithinOneWeek = computed(() =>
      Boolean(draft.pickupDate) && RJ.isWithinOneWeek(draft.pickupDate)
    );
    const hasMultiDayRange = computed(() =>
      Boolean(draft.pickupDate && draft.returnDate && draft.returnDate > draft.pickupDate)
    );

    // 目前畫面顯示的車輛（未按篩選區「確認」前不做變動）
    const availableBikes = ref([...RJ.bikes]);

    // 背景預載快取：使用者選好日期時間時先行向後台查詢，按下「確認」才顯示
    let prefetchedKey = '';
    let prefetchedBikes = null;
    let prefetchPromise = null;

    const getQueryKey = () => `${pickupDate.value}|${pickupTime.value}|${returnDate.value}|${returnTime.value}`;

    const clearPrefetch = () => {
      prefetchedKey = '';
      prefetchedBikes = null;
      prefetchPromise = null;
    };

    const prefetchAvailableBikes = () => {
      if (!pickupDate.value || !returnDate.value) { clearPrefetch(); return; }
      if (pickupDate.value < today || RJ.isWithinOneWeek(pickupDate.value)) { clearPrefetch(); return; }
      if (returnDate.value < pickupDate.value) { clearPrefetch(); return; }

      const key = getQueryKey();
      if (key === prefetchedKey && (prefetchedBikes || prefetchPromise)) return;

      prefetchedKey = key;
      prefetchedBikes = null;
      prefetchPromise = RJ.fetchAvailableBikes({
        pickupDate: pickupDate.value,
        pickupTime: pickupTime.value,
        returnDate: returnDate.value,
        returnTime: returnTime.value
      }).then((result) => {
        if (prefetchedKey === key) prefetchedBikes = result;
        return result;
      }).catch(() => {
        if (prefetchedKey === key) clearPrefetch();
        return null;
      });
    };

    // 隨時將彈窗點選同步至頁面上方欄位並背景預載（不更動下方車輛清單）
    const syncToFields = () => {
      pickupDate.value = draft.pickupDate;
      pickupTime.value = draft.pickupTime;
      returnDate.value = draft.returnDate;
      returnTime.value = draft.returnTime;
      prefetchAvailableBikes();
    };

    // 雙月曆狀態
    const [initY, initM] = tomorrow.split('-').map(Number);
    const baseYear = ref(initY);
    const baseMonth = ref(initM - 1);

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
        cells.push({ day: d, iso, disabled: iso < tomorrow });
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
      if (!draft.pickupDate || (draft.pickupDate && draft.returnDate) || iso < draft.pickupDate) {
        draft.pickupDate = iso;
        draft.returnDate = '';
        if (draft.pickupTime) {
          const next = addFourHours(draft.pickupTime);
          draft.returnTime = next.dayOffset ? '08:00' : next.time;
          returnTimeError.value = '';
        }
        syncToFields();
        return;
      }
      draft.returnDate = iso;
      syncReturnTimeForSameDay();
      syncToFields();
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
      syncToFields();
    };

    const onDraftReturnTimeChange = () => {
      returnTimeError.value = '';
      syncToFields();
    };

    const openDateModal = () => {
      draft.pickupDate = pickupDate.value || '';
      draft.pickupTime = pickupTime.value || '';
      draft.returnDate = returnDate.value || '';
      draft.returnTime = returnTime.value || '';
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
      // 未按確認直接關閉視窗：清空日期時間回到預設
      draft.pickupDate = '';
      draft.pickupTime = '';
      draft.returnDate = '';
      draft.returnTime = '';
      pickupTimeError.value = '';
      returnTimeError.value = '';
      pickupDate.value = '';
      pickupTime.value = '';
      returnDate.value = '';
      returnTime.value = '';
      clearPrefetch();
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
      syncToFields();
      showDateModal.value = false;
    };

    /* ----- 2. 篩選區塊「確認」與「清除」 ----- */
    const applyFilters = async () => {
      const hasPickup = Boolean(pickupDate.value);
      const hasReturn = Boolean(returnDate.value);

      if (!hasPickup && !hasReturn) {
        availableBikes.value = [...RJ.bikes];
        appliedBrands.value = [...draftBrands.value];
        return;
      }

      if (RJ.isWithinOneWeek(pickupDate.value)) {
        openLineModal();
        return;
      }

      isLoading.value = true;
      try {
        const key = getQueryKey();
        if (prefetchedKey === key && prefetchedBikes) {
          availableBikes.value = prefetchedBikes;
        } else if (prefetchedKey === key && prefetchPromise) {
          const result = await prefetchPromise;
          availableBikes.value = result || await RJ.fetchAvailableBikes({
            pickupDate: pickupDate.value,
            pickupTime: pickupTime.value,
            returnDate: returnDate.value,
            returnTime: returnTime.value
          });
        } else {
          availableBikes.value = await RJ.fetchAvailableBikes({
            pickupDate: pickupDate.value,
            pickupTime: pickupTime.value,
            returnDate: returnDate.value,
            returnTime: returnTime.value
          });
        }
        appliedBrands.value = [...draftBrands.value];
      } finally {
        isLoading.value = false;
      }
    };

    const clearDateTime = () => {
      pickupDate.value = '';
      pickupTime.value = '';
      returnDate.value = '';
      returnTime.value = '';
      draft.pickupDate = '';
      draft.pickupTime = '';
      draft.returnDate = '';
      draft.returnTime = '';
      draftBrands.value = [];
      appliedBrands.value = [];
      sortKey.value = '';
      clearPrefetch();
      availableBikes.value = [...RJ.bikes];
    };

    /* ----- 3. 品牌多選篩選與排序 ----- */
    const draftBrands = ref([]);
    const appliedBrands = ref([]);

    const sortOptions = [
      { key: 'grade', label: '等級' },
      { key: 'cc', label: '排氣量' },
      { key: 'year', label: '年份' }
    ];
    const sortKey = ref('');     // '' | 'grade' | 'cc' | 'year'
    const sortOrder = ref('desc'); // 'desc' (由大到小) | 'asc' (由小到大)

    const toggleSort = (key) => {
      if (sortKey.value !== key) {
        sortKey.value = key;
        sortOrder.value = 'desc';
      } else {
        sortOrder.value = sortOrder.value === 'desc' ? 'asc' : 'desc';
      }
    };

    const getSortVal = (bike, key) => {
      if (key === 'grade') return parseInt(String(bike.grade || '').replace(/\D/g, ''), 10) || 0;
      return Number(bike[key]) || 0;
    };

    const toggleBrand = (brandId) => {
      const idx = draftBrands.value.indexOf(brandId);
      if (idx === -1) draftBrands.value.push(brandId);
      else draftBrands.value.splice(idx, 1);
    };

    const filteredBikes = computed(() => {
      const list = appliedBrands.value.length === 0
        ? [...availableBikes.value]
        : availableBikes.value.filter((bike) => appliedBrands.value.includes(bike.brand));

      if (!sortKey.value) return list;
      const dir = sortOrder.value === 'asc' ? 1 : -1;
      return list.sort((a, b) => (getSortVal(a, sortKey.value) - getSortVal(b, sortKey.value)) * dir);
    });

    /* ----- 4. 車輛橫排輪播圖（不自動播放） ----- */
    const bikeSlides = reactive({});
    const getBikeImages = (bike) => (bike.images && bike.images.length ? bike.images : [bike.image]);
    const getBikeSlideIndex = (bikeId) => bikeSlides[bikeId] || 0;
    const getBikeSlideSrc = (bike) => getBikeImages(bike)[getBikeSlideIndex(bike.id)] || bike.image;

    const setBikeSlide = (bikeId, idx) => { bikeSlides[bikeId] = idx; };
    const nextBikeSlide = (bike) => {
      const len = getBikeImages(bike).length;
      bikeSlides[bike.id] = (getBikeSlideIndex(bike.id) + 1) % len;
    };
    const prevBikeSlide = (bike) => {
      const len = getBikeImages(bike).length;
      bikeSlides[bike.id] = (getBikeSlideIndex(bike.id) - 1 + len) % len;
    };

    /* ----- 5. 圖片燈箱彈窗（不自動輪播） ----- */
    const lightbox = reactive({ bike: null, index: 0 });

    const openLightbox = (bike) => {
      lightbox.bike = bike;
      lightbox.index = getBikeSlideIndex(bike.id);
    };
    const closeLightbox = () => { lightbox.bike = null; };
    const nextLightboxSlide = () => {
      if (!lightbox.bike) return;
      const len = getBikeImages(lightbox.bike).length;
      lightbox.index = (lightbox.index + 1) % len;
    };
    const prevLightboxSlide = () => {
      if (!lightbox.bike) return;
      const len = getBikeImages(lightbox.bike).length;
      lightbox.index = (lightbox.index - 1 + len) % len;
    };

    /* ----- 全域鍵盤事件 ----- */
    const onKeyDown = (e) => {
      if (showLineModal.value && e.key === 'Escape') { closeLineModal(); return; }
      if (showDateModal.value && e.key === 'Escape') { closeDateModal(); return; }
      if (!lightbox.bike) return;
      if (e.key === 'Escape') closeLightbox();
      else if (e.key === 'ArrowRight') nextLightboxSlide();
      else if (e.key === 'ArrowLeft') prevLightboxSlide();
    };

    onMounted(async () => {
      document.addEventListener('keydown', onKeyDown);

      // 若從首頁「立即搜尋」導引過來，同步帶入日期時間並自動篩選可預約車輛
      const params = new URLSearchParams(window.location.search);
      if (params.get('from') === 'home') {
        const saved = RJ.loadJSON('ridejapan_quick_search', null);
        if (saved && saved.pickupDate && saved.returnDate) {
          pickupDate.value = saved.pickupDate;
          pickupTime.value = saved.pickupTime || '';
          returnDate.value = saved.returnDate;
          returnTime.value = saved.returnTime || '';
          await applyFilters();
        }
      }
    });

    onUnmounted(() => {
      document.removeEventListener('keydown', onKeyDown);
    });

    return {
      datePlaceholder, businessHours, brands, weekdays,
      pickupDate, pickupTime, returnDate, returnTime, isLoading,
      showDateModal, showLineModal, openLineModal, closeLineModal,
      pickupTimeError, returnTimeError,
      isPickupComplete, isReturnComplete,
      draft, visibleMonths, canPrevMonth,
      isDraftWithinOneWeek, hasMultiDayRange, isReturnTimeDisabled,
      formatSlash, isInRange, shiftMonth, selectCalDate,
      onDraftPickupTimeChange, onDraftReturnTimeChange,
      openDateModal, closeDateModal, confirmDateModal,
      applyFilters, clearDateTime,
      draftBrands, toggleBrand, filteredBikes,
      sortOptions, sortKey, sortOrder, toggleSort,
      getBikeImages, getBikeSlideIndex, getBikeSlideSrc,
      setBikeSlide, nextBikeSlide, prevBikeSlide,
      lightbox, openLightbox, closeLightbox, nextLightboxSlide, prevLightboxSlide,
      openBookingModal: RJ.openBooking
    };
  }
});
