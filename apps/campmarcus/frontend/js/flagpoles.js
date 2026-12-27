(() => {
  const canvas = document.querySelector(".signal-stand");
  if (!canvas) {
    throw new Error("Missing .signal-stand canvas.");
  }

  const context = canvas.getContext("2d");
  if (!context) {
    throw new Error("Could not create a 2D context for the flagpoles.");
  }

  const flagWidth = 64;
  const flagHeight = 42;
  context.imageSmoothingEnabled = false;

  function loadFlagImage(source) {
    return new Promise((resolve, reject) => {
      const image = new Image();
      image.addEventListener("load", () => resolve(image), { once: true });
      image.addEventListener(
        "error",
        () => reject(new Error(`Could not load ${source}.`)),
        { once: true },
      );
      image.src = source;
    });
  }

  function createFlag(draw) {
    const flag = document.createElement("canvas");
    flag.width = flagWidth;
    flag.height = flagHeight;
    const flagContext = flag.getContext("2d");
    if (!flagContext) {
      throw new Error("Could not create a 2D context for a flag.");
    }

    flagContext.imageSmoothingEnabled = false;
    draw(flagContext);
    return flag;
  }

  function drawWavingFlag(flag, poleX, y, time) {
    for (let x = 0; x < flagWidth; x += 1) {
      const progress = x / (flagWidth - 1);
      const phase = time * 0.003 - x * 0.12;
      const offsetY = Math.round(Math.sin(phase) * 4 * progress);
      context.drawImage(
        flag,
        x,
        0,
        1,
        flagHeight,
        poleX + 2 + x,
        y + offsetY,
        1,
        flagHeight,
      );
    }
  }

  function drawPole(x, top) {
    const bottom = 177;

    context.fillStyle = "#3a2819";
    context.fillRect(x - 2, top + 3, 5, bottom - top);
    context.fillStyle = "#8c5931";
    context.fillRect(x - 1, top + 3, 3, bottom - top);
    context.fillStyle = "#bd8652";
    context.fillRect(x - 1, top + 7, 1, bottom - top - 8);
    context.fillStyle = "#5a3d29";
    context.fillRect(x + 1, top + 8, 1, bottom - top - 8);
    context.fillStyle = "#e6b26b";
    context.fillRect(x - 1, top, 3, 3);
    context.fillStyle = "#3a2819";
    context.fillRect(x, top - 1, 1, 1);

    context.fillStyle = "#3a2819";
    context.fillRect(x - 8, bottom, 17, 4);
    context.fillStyle = "#8c5931";
    context.fillRect(x - 6, bottom + 1, 13, 2);
  }

  Promise.all([
    loadFlagImage("./assets/pramuka-pixel.png"),
    loadFlagImage("./assets/wosm-pixel.png"),
  ]).then(([pramukaFlag, wosmFlag]) => {
    const flags = [
      {
        image: createFlag((context) =>
          context.drawImage(pramukaFlag, 0, 0, flagWidth, flagHeight),
        ),
        poleX: 28,
      },
      {
        image: createFlag((context) =>
          context.drawImage(wosmFlag, 0, 0, flagWidth, flagHeight),
        ),
        poleX: 108,
      },
      {
        image: createFlag((context) => {
          context.fillStyle = "#ff0000";
          context.fillRect(0, 0, flagWidth, flagHeight / 2);
          context.fillStyle = "#ffffff";
          context.fillRect(0, flagHeight / 2, flagWidth, flagHeight / 2);
        }),
        poleX: 188,
      },
    ];

    function drawFrame(time) {
      context.clearRect(0, 0, canvas.width, canvas.height);
      for (const flag of flags) {
        drawWavingFlag(flag.image, flag.poleX, 24, time);
      }

      for (const flag of flags) {
        drawPole(flag.poleX, 20);
      }

      window.requestAnimationFrame(drawFrame);
    }

    window.requestAnimationFrame(drawFrame);
  });
})();
