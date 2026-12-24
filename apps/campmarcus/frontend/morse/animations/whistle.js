(function () {
  let audioContext = null;
  let masterGain = null;
  let noiseBuffer = null;
  let signalSource = null;
  let signalGain = null;
  let lfo = null;

  function getAudioContext() {
    if (!audioContext) {
      const AudioContext = window.AudioContext || window.webkitAudioContext;
      audioContext = new AudioContext();
      masterGain = audioContext.createGain();
      masterGain.gain.value = 1;
      masterGain.connect(audioContext.destination);
    }

    return audioContext;
  }

  async function prepare() {
    const context = getAudioContext();
    if (context.state === "suspended") {
      await context.resume();
    }

    if (noiseBuffer) return;

    noiseBuffer = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const data = noiseBuffer.getChannelData(0);
    for (let i = 0; i < data.length; i++) {
      data[i] = Math.random() * 2 - 1;
    }

  }

  function setSignal(isOn) {
    if (!audioContext || !noiseBuffer) return;

    const now = audioContext.currentTime;
    if (!isOn) {
      stopSignal(now);
      return;
    }

    if (signalSource) return;

    const baseFrequency = 550 * 4;
    const source = audioContext.createBufferSource();
    source.buffer = noiseBuffer;
    source.loop = true;

    const band1 = audioContext.createBiquadFilter();
    band1.type = "bandpass";
    band1.frequency.value = baseFrequency;
    band1.Q.value = 18;

    const band2 = audioContext.createBiquadFilter();
    band2.type = "bandpass";
    band2.frequency.value = baseFrequency * 2.05;
    band2.Q.value = 25;

    const lfoOscillator = audioContext.createOscillator();
    const lfoGain = audioContext.createGain();
    lfoOscillator.frequency.value = 22;
    lfoGain.gain.value = 180;
    lfoOscillator.connect(lfoGain);
    lfoGain.connect(band1.frequency);
    lfoGain.connect(band2.frequency);

    const gain = audioContext.createGain();
    gain.gain.setValueAtTime(0, now);
    gain.gain.linearRampToValueAtTime(1, now + 0.008);

    source.connect(band1);
    source.connect(band2);
    band1.connect(gain);
    band2.connect(gain);
    gain.connect(masterGain);

    signalSource = source;
    signalGain = gain;
    lfo = lfoOscillator;

    source.onended = () => {
      [source, band1, band2, lfoOscillator, lfoGain, gain].forEach(node => node.disconnect());
      if (signalSource === source) {
        signalSource = null;
        signalGain = null;
        lfo = null;
      }
    };

    source.start(now);
    lfoOscillator.start(now);
  }

  function stopSignal(now) {
    if (!signalSource) return;

    const source = signalSource;
    const oscillator = lfo;
    signalGain.gain.cancelScheduledValues(now);
    signalGain.gain.linearRampToValueAtTime(0, now + 0.03);
    source.stop(now + 0.05);
    oscillator.stop(now + 0.05);
    signalSource = null;
    signalGain = null;
    lfo = null;
  }

  function stop() {
    if (!audioContext) return;
    stopSignal(audioContext.currentTime);
  }

  window.MorseAnimations = window.MorseAnimations || {};
  window.MorseAnimations.createHardWhistle = function () {
    return Object.freeze({ prepare, setSignal, stop });
  };
})();
