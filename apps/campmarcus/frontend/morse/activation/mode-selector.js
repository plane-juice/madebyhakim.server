(function () {
  function create({ tabs, onChange }) {
    tabs.forEach(tab => {
      tab.addEventListener("click", () => {
        tabs.forEach(item => item.classList.remove("active"));
        tab.classList.add("active");
        onChange(tab.dataset.mode || tab.dataset.sound);
      });
    });
  }

  window.MorseActivation = window.MorseActivation || {};
  window.MorseActivation.createModeSelector = create;
})();
