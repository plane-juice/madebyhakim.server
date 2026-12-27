(function () {
  function createPlayer({ onSignal, onComplete }) {
    let session = 0;
    let timers = [];

    function clearTimers() {
      timers.forEach(timer => clearTimeout(timer));
      timers = [];
    }

    function schedule(callback, delay) {
      const timer = setTimeout(callback, Math.max(0, delay));
      timers.push(timer);
    }

    function stop() {
      session++;
      clearTimers();
      onSignal(false, "stopped");
    }

    function play(text, wpm) {
      stop();
      const activeSession = session;
      const morse = window.MorseCode.translate(text);
      const dotDuration = 1.2 / wpm;
      let cursor = 50;

      for (const symbol of morse) {
        if (symbol === "." || symbol === "-") {
          const duration = symbol === "." ? dotDuration : dotDuration * 3;
          const signalType = symbol === "." ? "dot" : "dash";

          schedule(() => {
            if (session === activeSession) onSignal(true, signalType);
          }, cursor);

          cursor += duration * 1000;

          schedule(() => {
            if (session === activeSession) onSignal(false, "pause");
          }, cursor);

          cursor += dotDuration * 1000;
        } else if (symbol === " ") {
          cursor += dotDuration * 2 * 1000;
        } else if (symbol === "/") {
          cursor += dotDuration * 6 * 1000;
        }
      }

      schedule(() => {
        if (session !== activeSession) return;
        onSignal(false, "done");
        onComplete();
      }, cursor);
    }

    return Object.freeze({ play, stop });
  }

  window.MorseTiming = Object.freeze({ createPlayer });
})();
