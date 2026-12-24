(() => {
  const game = window.CampMarcus;

  function drawBlade(context, x, y, height, direction, color) {
    context.fillStyle = color;
    for (let row = 0; row < height; row += 1) {
      const step = Math.floor(row / 2) * direction;
      context.fillRect(x + step, y - row, 1, 1);
    }
  }

  function drawGround(context, width, height) {
    const random = game.randomGenerator(2407);
    const groundColors = ["#427531", "#427931"];
    const bladeColors = ["#4a7931", "#4a7d3a", "#4a7d3a"];

    context.imageSmoothingEnabled = false;
    context.fillStyle = "#427131";
    context.fillRect(0, 0, width, height);

    const patchCount = Math.round(width * height * 0.006);
    for (let i = 0; i < patchCount; i += 1) {
      context.fillStyle =
        groundColors[Math.floor(random() * groundColors.length)];
      context.fillRect(
        Math.floor(random() * width),
        Math.floor(random() * height),
        1 + Math.floor(random() * 2),
        1 + Math.floor(random() * 2),
      );
    }

    const tuftCount = Math.min(4500, Math.round(width * height * 0.03));
    for (let i = 0; i < tuftCount; i += 1) {
      const x = Math.floor(random() * width);
      const y = Math.floor(random() * height);
      const color = bladeColors[Math.floor(random() * bladeColors.length)];
      const direction = random() > 0.5 ? 1 : -1;

      drawBlade(context, x, y, 2 + Math.floor(random() * 3), direction, color);
      drawBlade(
        context,
        x + 1,
        y,
        2 + Math.floor(random() * 3),
        -direction,
        color,
      );
      if (random() > 0.35) {
        drawBlade(context, x, y + 1, 2 + Math.floor(random() * 2), 0, color);
      }
    }

  }

  game.drawGround = drawGround;
})();
