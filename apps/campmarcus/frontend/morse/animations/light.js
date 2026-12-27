(function () {
  function create({ notice, canvasHost }) {
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    const width = 270;
    const height = 210;
    const mirrorTransitionDuration = 120;
    let signalActive = false;
    let mirrorHeightPercent = 90;
    let maxSunAngle = 70;
    let lightIntensity = 70;
    let lightSpread = 55;
    let mirrorAnimationFrame = null;

    canvas.width = width * window.devicePixelRatio;
    canvas.height = height * window.devicePixelRatio;
    canvas.style.width = `${width}px`;
    canvas.style.height = `${height}px`;
    canvas.style.imageRendering = "pixelated";
    canvas.setAttribute("aria-label", "Three signal poles");
    context.scale(window.devicePixelRatio, window.devicePixelRatio);
    context.imageSmoothingEnabled = false;

    canvasHost.appendChild(canvas);

    function getMirrorStrength() {
      if (mirrorHeightPercent >= 90) {
        return 0;
      }

      if (mirrorHeightPercent <= maxSunAngle) {
        return 1;
      }

      return Math.max(0, (90 - mirrorHeightPercent) / (90 - maxSunAngle));
    }

    function sineHeightProfile(position) {
      if (position <= 0.7) {
        return Math.sin((position / 0.7) * Math.PI / 2);
      }

      return Math.sin(((1 - position) / 0.3) * Math.PI / 2);
    }

    function drawLightBeam(topX, mirrorCenterY) {
      const mirrorStrength = getMirrorStrength();
      const strengthSpread = 0.45 + mirrorStrength * 0.55;
      const radius = (18 + lightSpread * 0.72) * strengthSpread;
      const alpha = (lightIntensity / 100) * mirrorStrength;

      context.save();
      context.translate(topX, mirrorCenterY);
      const glow = context.createRadialGradient(0, 0, 2, 0, 0, radius);
      glow.addColorStop(0, `rgba(255, 248, 223, ${alpha * 0.95})`);
      glow.addColorStop(0.35, `rgba(255, 209, 102, ${alpha * 0.78})`);
      glow.addColorStop(0.7, `rgba(255, 209, 102, ${alpha * 0.28})`);
      glow.addColorStop(1, "rgba(255, 209, 102, 0)");
      context.fillStyle = glow;
      context.beginPath();
      context.arc(0, 0, radius, 0, Math.PI * 2);
      context.fill();

      context.restore();
    }

    function drawGlassLight(topX, mirrorCenterY, mirrorRadiusX, mirrorRadiusY) {
      const mirrorStrength = getMirrorStrength();
      const alpha = (lightIntensity / 100) * mirrorStrength;
      const glassHeight = mirrorRadiusY * 2;
      const rowCount = Math.ceil(glassHeight / 2);
      const spreadScale = (0.55 + lightSpread / 100 * 0.65) * (0.45 + mirrorStrength * 0.55);

      context.save();
      context.fillStyle = `rgba(255, 248, 223, ${Math.min(1, alpha * 1.35)})`;
      for (let row = 0; row < rowCount; row++) {
        const position = row / Math.max(1, rowCount - 1);
        const profile = sineHeightProfile(position);
        const lightWidth = Math.max(4, mirrorRadiusX * 1.8 * spreadScale * profile);
        context.fillRect(
          Math.round(topX - lightWidth / 2),
          Math.round(mirrorCenterY - mirrorRadiusY + row * 2),
          Math.round(lightWidth),
          2
        );
      }

      context.fillStyle = `rgba(255, 209, 102, ${Math.min(1, alpha * 1.1)})`;
      const peakRow = Math.round((rowCount - 1) * 0.7);
      context.fillRect(
        Math.round(topX - mirrorRadiusX * spreadScale * 0.7),
        Math.round(mirrorCenterY - mirrorRadiusY + peakRow * 2),
        Math.round(mirrorRadiusX * spreadScale * 1.4),
        4
      );

      context.restore();
    }

    function drawPole(x, top, lean = 0) {
      const baseY = 202;
      const topX = x + lean;
      const mirrorCenterY = top - 18;
      const mirrorRadiusX = 14;
      const mirrorRadiusY = (28 * mirrorHeightPercent) / 100 / 2;

      context.fillStyle = "#19120b";
      context.beginPath();
      context.moveTo(topX - 12, top - 4);
      context.lineTo(topX + 12, top - 4);
      context.lineTo(topX + 8, top + 4);
      context.lineTo(x + 8, baseY);
      context.lineTo(x - 8, baseY);
      context.lineTo(topX - 8, top + 4);
      context.closePath();
      context.fill();
      context.fillRect(x - 14, baseY - 8, 28, 8);

      context.fillStyle = "#79543a";
      context.beginPath();
      context.moveTo(topX - 4, top + 4);
      context.lineTo(topX + 4, top + 4);
      context.lineTo(x + 4, baseY);
      context.lineTo(x - 4, baseY);
      context.closePath();
      context.fill();

      context.fillStyle = "#19120b";
      context.beginPath();
      context.ellipse(
        topX,
        mirrorCenterY,
        mirrorRadiusX + 4,
        mirrorRadiusY + 4,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();

      context.fillStyle = signalActive
        ? "rgba(255, 221, 116, 0.96)"
        : "rgba(157, 211, 220, 0.58)";
      context.beginPath();
      context.ellipse(
        topX,
        mirrorCenterY,
        mirrorRadiusX,
        mirrorRadiusY,
        0,
        0,
        Math.PI * 2,
      );
      context.fill();

      drawGlassLight(topX, mirrorCenterY, mirrorRadiusX, mirrorRadiusY);

      context.fillStyle = signalActive
        ? "rgba(255, 209, 102, 0.82)"
        : "rgba(244, 235, 208, 0.72)";
      const highlightSize = Math.max(2, mirrorRadiusY * 0.45);
      context.fillRect(
        topX - mirrorRadiusX * 0.55,
        mirrorCenterY - mirrorRadiusY + 3,
        highlightSize,
        highlightSize
      );
      context.fillRect(
        topX - mirrorRadiusX * 0.28,
        mirrorCenterY - mirrorRadiusY,
        highlightSize * 0.65,
        highlightSize * 0.65
      );

      context.fillStyle = "#19120b";
      const darkDetailSize = 3 + (1 - mirrorHeightPercent / 100) * 2;
      context.fillRect(
        topX - darkDetailSize / 2,
        mirrorCenterY + mirrorRadiusY - darkDetailSize,
        darkDetailSize,
        darkDetailSize
      );

      const handleTop = mirrorCenterY;
      const handleRadius = mirrorRadiusX + 6;
      context.strokeStyle = "#19120b";
      context.lineWidth = 5;
      context.beginPath();
      context.arc(topX, handleTop, handleRadius, 0, Math.PI);
      context.stroke();

      context.lineWidth = 3;
      context.beginPath();
      context.moveTo(topX - handleRadius, handleTop);
      context.lineTo(topX - mirrorRadiusX, handleTop);
      context.moveTo(topX + handleRadius, handleTop);
      context.lineTo(topX + mirrorRadiusX, handleTop);
      context.stroke();

      context.fillStyle = "#19120b";
      context.fillRect(x - 18, baseY - 3, 36, 3);
      context.fillRect(x - 10, baseY, 20, 4);
    }

    function draw() {
      context.clearRect(0, 0, width, height);

      context.fillStyle = "#19120b";
      context.fillRect(18, 205, 234, 5);
      context.fillStyle = "#4f6f3e";
      context.fillRect(18, 200, 234, 5);

      const top = 70;
      drawPole(70, top, 65);
      drawPole(200, top, -65);
      drawPole(135, top);

      drawLightBeam(135, top - 18);
      drawLightBeam(70 + 65, top - 18);
      drawLightBeam(200 - 65, top - 18);
    }

    function setSignal(isOn) {
      notice.classList.toggle("signal-active", isOn);
      signalActive = isOn;
      animateMirrorTo(isOn ? maxSunAngle : 90);
    }

    function animateMirrorTo(target) {
      if (mirrorAnimationFrame !== null) {
        cancelAnimationFrame(mirrorAnimationFrame);
      }

      const startHeight = mirrorHeightPercent;
      const startTime = performance.now();

      function step(timestamp) {
        const progress = Math.min((timestamp - startTime) / mirrorTransitionDuration, 1);
        const easedProgress = progress * progress * (3 - 2 * progress);
        mirrorHeightPercent = startHeight + (target - startHeight) * easedProgress;
        draw();

        if (progress < 1) {
          mirrorAnimationFrame = requestAnimationFrame(step);
        } else {
          mirrorAnimationFrame = null;
        }
      }

      mirrorAnimationFrame = requestAnimationFrame(step);
    }

    function setMaxSunAngle(angle) {
      maxSunAngle = Math.max(30, Math.min(90, angle));
      if (signalActive) {
        animateMirrorTo(maxSunAngle);
      }
      draw();
    }

    function setManualAngle(angle) {
      if (mirrorAnimationFrame !== null) {
        cancelAnimationFrame(mirrorAnimationFrame);
        mirrorAnimationFrame = null;
      }

      mirrorHeightPercent = Math.max(30, Math.min(90, angle));
      signalActive = mirrorHeightPercent < 90;
      notice.classList.toggle("signal-active", signalActive);
      draw();
    }

    function setLightSettings(intensity, spread) {
      lightIntensity = Math.max(10, Math.min(100, intensity));
      lightSpread = Math.max(20, Math.min(100, spread));
      draw();
    }

    function stop() {
      setSignal(false);
    }

    function destroy() {
      if (mirrorAnimationFrame !== null) {
        cancelAnimationFrame(mirrorAnimationFrame);
      }
      canvas.remove();
    }

    draw();

    return Object.freeze({
      prepare: () => Promise.resolve(),
      setSignal,
      setMaxSunAngle,
      setManualAngle,
      setLightSettings,
      stop,
      destroy,
    });
  }

  window.MorseAnimations = window.MorseAnimations || {};
  window.MorseAnimations.createLight = create;
})();
