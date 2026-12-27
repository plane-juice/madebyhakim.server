(function () {
  function create({ range, display, onChange }) {
    range.addEventListener("input", () => {
      display.textContent = range.value;
      onChange(parseInt(range.value, 10));
    });
  }

  window.MorseActivation = window.MorseActivation || {};
  window.MorseActivation.createRangeControl = create;
})();
