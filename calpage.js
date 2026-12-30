/* Logic phân trang lịch sprint (FR-021) — thuần, dùng chung cho app.js và test node.
   Mỗi trang tối đa 3 sprint; trang chứa ngày đang chọn; biên nút trước/sau. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.CalPage = factory();
})(typeof self !== 'undefined' ? self : this, function () {
  const SIZE = 3;
  function pagesOf(sprints) {
    return Math.max(1, Math.ceil(sprints.length / SIZE));
  }
  function pageOf(sprints, date) {
    const i = sprints.findIndex(s => s.start <= date && date <= s.end);
    return i < 0 ? 0 : Math.floor(i / SIZE);
  }
  function clampPage(page, pages) {
    return Math.max(0, Math.min(pages - 1, page));
  }
  function pageSprints(sprints, page) {
    const p = clampPage(page, pagesOf(sprints));
    return sprints.slice(p * SIZE, p * SIZE + SIZE);
  }
  function canPrev(page) { return page > 0; }
  function canNext(page, pages) { return page < pages - 1; }
  return { SIZE, pagesOf, pageOf, clampPage, pageSprints, canPrev, canNext };
});
