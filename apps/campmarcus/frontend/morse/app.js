(function () {
  const modeTabs = document.querySelectorAll(".mode-tabs .pixel-btn");
  const soundSubControls = document.getElementById("sound-sub-controls");
  const soundTabs = soundSubControls.querySelectorAll(".pixel-btn");
  const lightOutput = document.getElementById("light-output");
  const canvasHost = document.getElementById("heliograph-canvas");
  const lightSettings = document.getElementById("light-settings");
  const manualLightControl = document.getElementById("manual-light-control");
  const manualLightAngle = document.getElementById("manual-light-angle");
  const manualLightAngleDisplay = document.getElementById("manual-light-angle-display");
  const manualSignalPad = document.getElementById("manual-signal-pad");
  const mirrorHeightRange = document.getElementById("mirror-height-range");
  const mirrorHeightDisplay = document.getElementById("mirror-height-display");
  const lightIntensityRange = document.getElementById("light-intensity-range");
  const lightIntensityDisplay = document.getElementById("light-intensity-display");
  const lightSpreadRange = document.getElementById("light-spread-range");
  const lightSpreadDisplay = document.getElementById("light-spread-display");
  const notice = document.getElementById("stage-notice");
  const messageInput = document.getElementById("message-input");
  const morsePreview = document.getElementById("morse-preview");
  const transmitButton = document.getElementById("btn-run");
  const stopButton = document.getElementById("btn-stop");
  const speedRange = document.getElementById("speed-range");
  const wpmDisplay = document.getElementById("wpm-display");
  const controlDeck = document.getElementById("control-deck");
  const quizDirection = document.getElementById("quiz-direction");
  const quizFormat = document.getElementById("quiz-format");
  const quizToggle = document.getElementById("quiz-toggle");
  const quizPanel = document.getElementById("quiz-panel");
  const quizPrompt = document.getElementById("quiz-prompt");
  const quizAnswer = document.getElementById("quiz-answer");
  const quizRetry = document.getElementById("quiz-retry");
  const quizStop = document.getElementById("quiz-stop");
  const quizCheck = document.getElementById("quiz-check");
  const quizNext = document.getElementById("quiz-next");
  const quizFeedback = document.getElementById("quiz-feedback");
  const quizScoreDisplay = document.getElementById("quiz-score");
  const quizRetriesDisplay = document.getElementById("quiz-retries");
  const manualMorseOutput = document.getElementById("manual-morse-output");

  let currentMode = "light";
  let currentSoundType = "buzzer";
  let maxSunAngle = 70;
  let currentLightIntensity = 70;
  let currentLightSpread = 55;
  let currentAnimation = null;
  let player = null;
  let transmissionRequest = 0;
  let quizActive = false;
  let quizQuestion = null;
  let quizCorrect = 0;
  let quizAttempts = 0;
  let quizRetries = 0;
  let quizWordPool = [];
  let questionCountdownTimer = null;
  let questionCountdownGeneration = 0;
  let quizPreparing = false;
  let manualMorse = "";
  let manualSignalStartedAt = null;
  let manualSignalEndedAt = null;
  let manualInputSource = null;

  function setNotice(message) {
    notice.innerHTML = message;
  }

  const preferencesStorageKey = "open-field-morse.preferences.v1";

  function restoreSliderPreferences() {
    try {
      const saved = window.localStorage.getItem(preferencesStorageKey);
      if (saved === null) return;

      const preferences = JSON.parse(saved);
      if (!preferences || typeof preferences !== "object" || Array.isArray(preferences)) {
        throw new TypeError("Saved slider preferences must be an object.");
      }

      [
        [mirrorHeightRange, "maxSunAngle"],
        [lightIntensityRange, "lightIntensity"],
        [lightSpreadRange, "lightSpread"],
        [speedRange, "speed"],
      ].forEach(([range, key]) => {
        const value = preferences[key];
        if (
          !Number.isInteger(value)
          || value < Number(range.min)
          || value > Number(range.max)
        ) {
          return;
        }

        range.value = String(value);
      });
    } catch (error) {
      console.error("Unable to load saved Morse slider preferences.", error);
      setNotice("[ SAVED SETTINGS COULD NOT BE LOADED ]");
    }
  }

  function saveSliderPreferences() {
    const preferences = {
      maxSunAngle: Number(mirrorHeightRange.value),
      lightIntensity: Number(lightIntensityRange.value),
      lightSpread: Number(lightSpreadRange.value),
      speed: Number(speedRange.value),
    };

    try {
      window.localStorage.setItem(preferencesStorageKey, JSON.stringify(preferences));
    } catch (error) {
      console.error("Unable to save Morse slider preferences.", error);
      setNotice("[ SETTINGS COULD NOT BE SAVED ]");
    }
  }

  restoreSliderPreferences();
  maxSunAngle = parseInt(mirrorHeightRange.value, 10);
  currentLightIntensity = parseInt(lightIntensityRange.value, 10);
  currentLightSpread = parseInt(lightSpreadRange.value, 10);
  mirrorHeightDisplay.textContent = String(maxSunAngle);
  lightIntensityDisplay.textContent = String(currentLightIntensity);
  lightSpreadDisplay.textContent = String(currentLightSpread);
  wpmDisplay.textContent = speedRange.value;

  function stopTransmission(message = "[ TRANSMISSION HALTED ]") {
    transmissionRequest++;
    if (player) player.stop();
    if (currentAnimation) currentAnimation.stop();
    setNotice(message);
  }

  function createAnimation() {
    if (currentAnimation) {
      currentAnimation.stop();
      if (currentAnimation.destroy) currentAnimation.destroy();
    }

    if (currentMode === "sound") {
      return currentSoundType === "hardWhistle"
        ? window.MorseAnimations.createHardWhistle()
        : window.MorseAnimations.createBuzzer();
    }

    const light = window.MorseAnimations.createLight({ notice, canvasHost });
    light.setMaxSunAngle(maxSunAngle);
    light.setLightSettings(currentLightIntensity, currentLightSpread);
    return light;
  }

  function selectMode(mode) {
    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }

    stopTransmission(`[ ${mode.toUpperCase()} FIELD ACTIVE ]<br>READY FOR TRANSMISSION`);
    currentMode = mode;
    currentAnimation = createAnimation();
    soundSubControls.classList.toggle("visible", mode === "sound");
    lightSettings.classList.toggle("visible", mode === "light");
    lightOutput.classList.toggle("visible", mode === "light");
    updateManualControls();
    if (isManualQuizQuestion() && currentMode === "sound") {
      prepareManualSound();
    }
    replayQuizSignalQuestion();
  }

  function selectSound(soundType) {
    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }

    stopTransmission(`[ ${soundType.toUpperCase()} ACTIVE ]<br>READY FOR TRANSMISSION`);
    currentSoundType = soundType;
    currentAnimation = createAnimation();
    if (isManualQuizQuestion() && currentMode === "sound") {
      prepareManualSound();
    }
    replayQuizSignalQuestion();
  }

  function selectMaxSunAngle(angle) {
    maxSunAngle = angle;
    if (currentMode === "light") {
      currentAnimation.setMaxSunAngle(angle);
    }
  }

  function selectLightIntensity(percent) {
    currentLightIntensity = percent;
    if (currentMode === "light") {
      currentAnimation.setLightSettings(currentLightIntensity, currentLightSpread);
    }
  }

  function selectLightSpread(percent) {
    currentLightSpread = percent;
    if (currentMode === "light") {
      currentAnimation.setLightSettings(currentLightIntensity, currentLightSpread);
    }
  }

  function handleSignal(animation, request, isOn, symbolType) {
    if (request !== transmissionRequest) return;

    animation.setSignal(isOn);

    if (isOn) {
      setNotice(`[ TRANSMITTING ${symbolType.toUpperCase()} ]`);
    }
  }

  async function playText(text, onComplete) {
    stopTransmission(`[ ${currentMode.toUpperCase()} FIELD ACTIVE ]<br>READY FOR TRANSMISSION`);
    const request = transmissionRequest;
    const animation = currentAnimation;
    await animation.prepare();
    if (request !== transmissionRequest) return;

    player = window.MorseTiming.createPlayer({
      onSignal: (isOn, symbolType) => handleSignal(animation, request, isOn, symbolType),
      onComplete: () => {
        if (request === transmissionRequest) {
          if (currentMode === "sound" && currentSoundType === "hardWhistle") {
            animation.stop();
          }
          onComplete();
        }
      }
    });

    player.play(text, parseInt(speedRange.value, 10));
  }

  async function transmit() {
    if (quizActive) return;
    const text = messageInput.value.trim();
    if (!text) {
      setNotice("[ ENTER A MESSAGE TO TRANSMIT ]");
      messageInput.focus();
      return;
    }

    messageInput.focus();
    await playText(text, () => setNotice("[ TRANSMISSION COMPLETE ]"));
  }

  function isManualQuizQuestion() {
    return quizActive
      && quizQuestion
      && quizQuestion.direction === "encode"
      && quizQuestion.format === "signal"
      && !quizPreparing;
  }

  function updateManualControls() {
    const manualQuestion = isManualQuizQuestion();
    manualLightControl.hidden = !manualQuestion || currentMode !== "light";
    manualSignalPad.hidden = !manualQuestion || currentMode !== "sound";
    manualMorseOutput.hidden = !manualQuestion;
  }

  function updateManualMorseOutput() {
    manualMorseOutput.textContent = `YOUR MORSE: ${manualMorse || "(waiting for signal)"}`;
  }

  async function prepareManualSound() {
    try {
      await currentAnimation.prepare();
      return true;
    } catch (error) {
      setNotice("[ AUDIO COULD NOT START ]");
      console.error("Unable to initialize audio for Morse practice.", error);
      return false;
    }
  }

  function getDotDurationMilliseconds() {
    return 1200 / parseInt(speedRange.value, 10);
  }

  function startManualSignal(source) {
    if (!isManualQuizQuestion() || manualSignalStartedAt !== null) return;

    const now = performance.now();
    if (
      manualSignalEndedAt !== null
      && now - manualSignalEndedAt >= getDotDurationMilliseconds() * 2
      && manualMorse
    ) {
      manualMorse += " ";
    }

    manualSignalStartedAt = now;
    manualInputSource = source;
    if (currentMode === "sound") {
      currentAnimation.setSignal(true);
    }
    updateManualMorseOutput();
    setNotice("[ SIGNAL ON ]");
  }

  function finishManualSignal() {
    if (manualSignalStartedAt === null) return;

    const now = performance.now();
    const duration = now - manualSignalStartedAt;
    manualMorse += duration >= getDotDurationMilliseconds() * 2 ? "-" : ".";
    manualSignalStartedAt = null;
    manualSignalEndedAt = now;
    if (currentMode === "sound") {
      currentAnimation.setSignal(false);
    }
    manualInputSource = null;
    updateManualMorseOutput();
    setNotice("[ SIGNAL OFF ]");
  }

  function getNextQuizWord() {
    if (quizWordPool.length === 0) {
      quizWordPool = Array.from(window.MorseWords);
      for (let index = quizWordPool.length - 1; index > 0; index--) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [quizWordPool[index], quizWordPool[swapIndex]] = [quizWordPool[swapIndex], quizWordPool[index]];
      }
    }

    return quizWordPool.pop();
  }

  async function startQuiz() {
    if (!window.MorseWords || window.MorseWords.length === 0) {
      setNotice("[ QUIZ WORD LIST FAILED TO LOAD ]");
      return;
    }

    stopTransmission("[ TEST STARTED ]");
    quizActive = true;
    quizQuestion = null;
    quizCorrect = 0;
    quizAttempts = 0;
    quizRetries = 0;
    quizWordPool = [];
    controlDeck.classList.add("quiz-active");
    quizPanel.hidden = false;
    quizDirection.disabled = true;
    quizFormat.disabled = true;
    quizToggle.textContent = "END TEST";
    quizScoreDisplay.textContent = "SCORE: 0 / 0";
    quizRetriesDisplay.textContent = "RETRIES: 0";
    if (
      currentMode === "sound"
      && quizFormat.value === "signal"
      && !await prepareManualSound()
    ) {
      endQuiz();
      return;
    }
    if (!quizActive) return;
    startNextQuizQuestion(true);
  }

  function cancelQuestionCountdown() {
    questionCountdownGeneration++;
    if (questionCountdownTimer !== null) {
      clearTimeout(questionCountdownTimer);
      questionCountdownTimer = null;
    }
    quizPreparing = false;
  }

  function startQuestionCountdown(label, onComplete) {
    quizPreparing = true;
    quizPrompt.textContent = label;
    quizAnswer.hidden = true;
    quizStop.hidden = !(
      quizQuestion
      && quizQuestion.direction === "decode"
      && quizQuestion.format === "signal"
    );
    updateManualControls();
    const generation = ++questionCountdownGeneration;
    questionCountdownTimer = setTimeout(() => {
      if (!quizActive || generation !== questionCountdownGeneration || !quizQuestion) return;
      questionCountdownTimer = null;
      quizPreparing = false;
      onComplete();
    }, 1000);
  }

  function endQuiz() {
    cancelQuestionCountdown();
    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }
    if (currentMode === "light") {
      manualLightAngle.value = "90";
      manualLightAngleDisplay.textContent = "90";
      currentAnimation.setManualAngle(90);
    }
    stopTransmission("[ TEST ENDED ]");
    quizActive = false;
    quizQuestion = null;
    controlDeck.classList.remove("quiz-active");
    quizPanel.hidden = true;
    quizDirection.disabled = false;
    quizFormat.disabled = false;
    quizToggle.textContent = "START TEST";
    quizStop.hidden = true;
    updateManualControls();
  }

  function startNextQuizQuestion(withCountdown) {
    cancelQuestionCountdown();
    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }
    quizQuestion = {
      word: getNextQuizWord(),
      direction: quizDirection.value,
      format: quizFormat.value,
    };
    manualMorse = "";
    manualSignalEndedAt = null;
    quizAnswer.value = "";
    quizFeedback.textContent = "";
    quizNext.hidden = true;
    quizRetry.hidden = true;
    quizStop.hidden = true;
    quizCheck.disabled = true;

    if (withCountdown) {
      startQuestionCountdown("STARTING IN 1...", presentQuizQuestion);
      return;
    }

    presentQuizQuestion();
  }

  function presentQuizQuestion() {
    if (!quizActive || !quizQuestion) return;
    quizPreparing = false;
    quizAnswer.hidden = quizQuestion.direction === "encode" && quizQuestion.format === "signal";
    quizRetry.hidden = false;
    quizStop.hidden = true;
    quizCheck.disabled = false;
    updateManualMorseOutput();
    updateManualControls();
    const morse = window.MorseCode.translate(quizQuestion.word);
    if (quizQuestion.direction === "decode") {
      quizPrompt.textContent = quizQuestion.format === "text"
        ? `TYPE THE WORD FOR THIS MORSE: ${morse}`
        : "DECODE THE SIGNAL, THEN TYPE THE WORD.";
      if (quizQuestion.format === "signal") {
        playQuizSignalQuestion(quizQuestion);
      } else {
        quizAnswer.focus();
      }
    } else {
      quizPrompt.textContent = quizQuestion.format === "text"
        ? `TYPE THE MORSE CODE FOR: ${quizQuestion.word.toUpperCase()}`
        : `SIGNAL THE MORSE CODE FOR: ${quizQuestion.word.toUpperCase()}`;
      if (quizQuestion.format === "text") {
        quizAnswer.focus();
      } else {
        setNotice("[ YOUR TURN TO SIGNAL ]");
      }
    }
  }

  function playQuizSignalQuestion(question) {
    quizRetry.hidden = true;
    quizStop.hidden = false;
    quizCheck.disabled = true;
    quizAnswer.focus();
    playText(question.word, () => {
      if (!quizActive || quizQuestion !== question) return;
      quizCheck.disabled = false;
      quizRetry.hidden = false;
      quizStop.hidden = true;
      setNotice("[ SIGNAL COMPLETE — ENTER THE WORD ]");
      quizAnswer.focus();
    });
  }

  function stopQuizSignal() {
    if (!quizActive || !quizQuestion) return;
    cancelQuestionCountdown();
    stopTransmission("[ SIGNAL STOPPED — ENTER THE WORD ]");
    quizPrompt.textContent = "DECODE THE SIGNAL, THEN TYPE THE WORD.";
    quizAnswer.hidden = false;
    quizRetry.hidden = false;
    quizStop.hidden = true;
    quizCheck.disabled = false;
    updateManualControls();
    quizAnswer.focus();
  }

  function retryQuizQuestion() {
    if (!quizActive || !quizQuestion) return;
    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }
    if (isManualQuizQuestion() && currentMode === "light") {
      manualLightAngle.value = "90";
      manualLightAngleDisplay.textContent = "90";
      currentAnimation.setManualAngle(90);
    }

    manualMorse = "";
    manualSignalEndedAt = null;
    quizAnswer.value = "";
    quizFeedback.textContent = "";
    quizNext.hidden = true;
    quizRetry.hidden = true;
    quizCheck.disabled = true;
    quizRetries++;
    quizRetriesDisplay.textContent = `RETRIES: ${quizRetries}`;
    updateManualMorseOutput();

    stopTransmission("[ RETRYING ]");
    startQuestionCountdown("RETRYING IN 1...", presentQuizQuestion);
  }

  function replayQuizSignalQuestion() {
    if (
      quizActive
      && quizQuestion
      && quizQuestion.direction === "decode"
      && quizQuestion.format === "signal"
    ) {
      playQuizSignalQuestion(quizQuestion);
    }
  }

  function normalizeMorse(value) {
    const text = value.trim();
    if (!text || /[^.\-/\s]/.test(text)) return null;

    const tokens = text.replace(/\//g, " / ").split(/\s+/);
    if (tokens.some(token => token !== "/" && !/^[.-]+$/.test(token))) return null;
    return tokens.join(" ").replace(/ \/ /g, " / ");
  }

  function checkQuizAnswer() {
    if (!quizActive || !quizQuestion) return;

    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }
    if (isManualQuizQuestion() && currentMode === "light") {
      manualLightAngle.value = "90";
      manualLightAngleDisplay.textContent = "90";
      currentAnimation.setManualAngle(90);
    }

    const expected = quizQuestion.direction === "decode"
      ? quizQuestion.word
      : window.MorseCode.translate(quizQuestion.word);
    let answer = quizAnswer.value;
    if (quizQuestion.direction === "encode" && quizQuestion.format === "signal") {
      answer = manualMorse;
    }

    const normalizedAnswer = quizQuestion.direction === "decode"
      ? answer.trim().toLowerCase()
      : normalizeMorse(answer);
    const normalizedExpected = quizQuestion.direction === "decode"
      ? expected
      : normalizeMorse(expected);
    const isCorrect = normalizedAnswer !== null && normalizedAnswer === normalizedExpected;

    quizAttempts++;
    if (isCorrect) quizCorrect++;
    quizScoreDisplay.textContent = `SCORE: ${quizCorrect} / ${quizAttempts}`;
    quizFeedback.textContent = isCorrect
      ? "CORRECT!"
      : `NOT QUITE. ANSWER: ${expected.toUpperCase()}`;
    quizCheck.disabled = true;
    quizRetry.hidden = true;
    quizStop.hidden = true;
    quizNext.hidden = false;
  }

  function isTextEntryTarget(target) {
    const tagName = target.tagName;
    return tagName === "INPUT"
      || tagName === "TEXTAREA"
      || tagName === "SELECT"
      || target.isContentEditable;
  }

  messageInput.addEventListener("input", () => {
    const translated = window.MorseCode.translate(messageInput.value);
    morsePreview.textContent = translated ? `MORSE: ${translated}` : "MORSE: ---";
  });

  manualLightAngle.addEventListener("input", () => {
    const angle = parseInt(manualLightAngle.value, 10);
    manualLightAngleDisplay.textContent = angle;
    if (!isManualQuizQuestion() || currentMode !== "light") return;

    currentAnimation.setManualAngle(angle);
    if (angle < 90) {
      startManualSignal("slider");
    } else if (manualInputSource === "slider") {
      finishManualSignal();
    }
  });

  manualSignalPad.addEventListener("pointerdown", event => {
    if (!isManualQuizQuestion() || currentMode !== "sound") return;
    event.preventDefault();
    manualSignalPad.setPointerCapture(event.pointerId);
    startManualSignal("pointer");
  });

  function finishPointerSignal(event) {
    if (manualInputSource !== "pointer") return;
    if (manualSignalPad.hasPointerCapture(event.pointerId)) {
      manualSignalPad.releasePointerCapture(event.pointerId);
    }
    finishManualSignal();
  }

  manualSignalPad.addEventListener("pointerup", finishPointerSignal);
  manualSignalPad.addEventListener("pointercancel", finishPointerSignal);

  document.addEventListener("keydown", event => {
    if (
      event.code !== "Space"
      || event.repeat
      || currentMode !== "sound"
      || !isManualQuizQuestion()
      || isTextEntryTarget(event.target)
    ) {
      return;
    }

    event.preventDefault();
    startManualSignal("keyboard");
  });

  document.addEventListener("keyup", event => {
    if (event.code === "Space" && manualInputSource === "keyboard") {
      event.preventDefault();
      finishManualSignal();
    }
  });

  window.addEventListener("blur", () => {
    if (manualSignalStartedAt !== null) {
      finishManualSignal();
    }
  });

  quizToggle.addEventListener("click", () => {
    if (quizActive) {
      endQuiz();
    } else {
      startQuiz();
    }
  });
  quizCheck.addEventListener("click", checkQuizAnswer);
  quizRetry.addEventListener("click", retryQuizQuestion);
  quizStop.addEventListener("click", stopQuizSignal);
  quizNext.addEventListener("click", () => startNextQuizQuestion(false));
  quizAnswer.addEventListener("keydown", event => {
    if (event.key === "Enter") {
      checkQuizAnswer();
    }
  });

  speedRange.addEventListener("input", () => {
    wpmDisplay.textContent = speedRange.value;
  });

  [mirrorHeightRange, lightIntensityRange, lightSpreadRange, speedRange].forEach(range => {
    range.addEventListener("input", saveSliderPreferences);
  });

  window.MorseActivation.createModeSelector({
    tabs: modeTabs,
    onChange: selectMode
  });

  window.MorseActivation.createModeSelector({
    tabs: soundTabs,
    onChange: selectSound
  });

  window.MorseActivation.createRangeControl({
    range: mirrorHeightRange,
    display: mirrorHeightDisplay,
    onChange: selectMaxSunAngle
  });

  window.MorseActivation.createRangeControl({
    range: lightIntensityRange,
    display: lightIntensityDisplay,
    onChange: selectLightIntensity
  });

  window.MorseActivation.createRangeControl({
    range: lightSpreadRange,
    display: lightSpreadDisplay,
    onChange: selectLightSpread
  });

  window.MorseActivation.createTransmitButton({
    transmitButton,
    stopButton,
    onTransmit: transmit,
    onStop: () => stopTransmission()
  });

  currentAnimation = createAnimation();
  updateManualControls();
})();
