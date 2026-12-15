/* 預約行程頁專屬邏輯 */
const { ref } = Vue;

RJ.mountPage({
  setup() {
    const saved = RJ.loadJSON('ridejapan_quick_search', null);
    const quickSearch = ref(saved || {});
    const hasQuickSearched = ref(Boolean(saved));
    return { quickSearch, hasQuickSearched };
  }
});
