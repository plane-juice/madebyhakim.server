(function () {
  function create({ transmitButton, stopButton, onTransmit, onStop }) {
    transmitButton.addEventListener("click", onTransmit);
    stopButton.addEventListener("click", onStop);
  }

  window.MorseActivation = window.MorseActivation || {};
  window.MorseActivation.createTransmitButton = create;
})();
