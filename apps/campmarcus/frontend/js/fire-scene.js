(() => {
  const game = window.CampMarcus;
  const canvas = document.querySelector(".campfire");
  if (!canvas) {
    throw new Error("Missing .campfire canvas.");
  }

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create a 2D context for the campfire.");
  }

  canvas.width = game.config.fireGridWidth * game.config.firePixelSize;
  canvas.height = (game.config.fireGridHeight + 40) * game.config.firePixelSize;
  context.imageSmoothingEnabled = false;

  const fire = game.createFire();
  const targetFrameDuration = 1000 / game.config.targetFrameRate;
  let lastFrameTime = 0;

  function drawFrame() {
    context.clearRect(0, 0, canvas.width, canvas.height);
    fire.draw(context, canvas.width, canvas.height);
  }

  function frame(time) {
    requestAnimationFrame(frame);
    if (time - lastFrameTime < targetFrameDuration) {
      return;
    }

    lastFrameTime = time;
    fire.update();
    drawFrame();
  }

  fire.update();
  drawFrame();
  requestAnimationFrame(frame);
})();
