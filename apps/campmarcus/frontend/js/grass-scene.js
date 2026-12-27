(() => {
  const game = window.CampMarcus;
  const region = document.querySelector(".grass-region");
  const canvas = document.querySelector(".grass-ground");
  if (!region || !canvas) {
    throw new Error("Missing grass scene elements.");
  }

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create a 2D context for the grass.");
  }

  const pixelSize = game.config.pixelSize;

  function drawGround() {
    const bounds = region.getBoundingClientRect();
    const width = Math.max(1, Math.ceil(bounds.width / pixelSize));
    const height = Math.max(1, Math.ceil(bounds.height / pixelSize));

    if (canvas.width === width && canvas.height === height) {
      return;
    }

    canvas.width = width;
    canvas.height = height;
    context.imageSmoothingEnabled = false;
    game.drawGround(context, width, height);
  }

  if (typeof ResizeObserver !== "undefined") {
    const observer = new ResizeObserver(drawGround);
    observer.observe(region);
  } else {
    window.addEventListener("resize", drawGround);
  }

  drawGround();
})();