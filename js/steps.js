/* 租借服務頁專屬邏輯 */
const { ref } = Vue;

RJ.mountPage({
  setup() {
    const steps = ref([
      { num: 1, title: '註冊與駕照驗證', desc: '免費建立會員帳號，線上上傳台灣駕照與日文譯本進行資格審核。' },
      { num: 2, title: '選擇車款與租借方式', desc: '依旅程選擇日租或時租方案，挑選心儀的車款。' },
      { num: 3, title: '線上預約騎乘時段', desc: '透過線上預約自由選擇取車時間，抵達日本營業所即可快速交車。' },
      { num: 4, title: '享受日本壯麗風景', desc: '全車系配備完善保養與保險，盡情探索日本山道與在地美食。' }
    ]);
    return { steps };
  }
});
