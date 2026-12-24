(function () {
  let audioContext = null;
  let masterGain = null;
  let oscillator = null;
  let toneGain = null;

  function getAudioContext() {
    if (!audioContext) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioContext();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 0.8;
      masterGain.connect(audioContext.destination);
    }

    return audioContext;
  }

  async function prepare() {
    const context = getAudioContext();
    if (context.state === "suspended") {
      await context.resume();
    }
  }

  function stopTone() {
    if (!oscillator) return;

    const now = audioContext.currentTime;
    toneGain.gain.cancelScheduledValues(now);
    toneGain.gain.setValueAtTime(toneGain.gain.value, now);
    toneGain.gain.linearRampToValueAtTime(0, now + 0.008);
    oscillator.stop(now + 0.01);
    oscillator.disconnect();
    toneGain.disconnect();
    oscillator = null;
    toneGain = null;
  }

  function setSignal(isOn) {
    if (!isOn) {
      stopTone();
      return;
    }

    if (oscillator) return;

    const context = getAudioContext();
    oscillator = context.createOscillator();
    toneGain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = 600;
    toneGain.gain.setValueAtTime(0.8, context.currentTime);
    oscillator.connect(toneGain).connect(masterGain);
    oscillator.start();
  }

  function stop() {
    stopTone();
  }

  window.MorseAnimations = window.MorseAnimations || {};
  window.MorseAnimations.createBuzzer = function () {
    return Object.freeze({ prepare, setSignal, stop });
  };
})();
