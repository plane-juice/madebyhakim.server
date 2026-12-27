(() => {
  const game = (window.CampMarcus = window.CampMarcus || {});
  const pixelSize = Number.parseFloat(
    window
      .getComputedStyle(document.documentElement)
      .getPropertyValue("--pixel-size"),
  );
  if (!Number.isFinite(pixelSize) || pixelSize <= 0) {
    throw new Error("Missing a valid --pixel-size CSS value.");
  }

  game.config = Object.freeze({
    pixelSize,
    targetFrameRate: 20,
    fireGridWidth: 84,
    fireGridHeight: 128,
    firePixelSize: 2,
    fireVerticalOffset: -15,
    maxFireValue: 255,
    fireSpreadRate: 0.8,
    fireSpreadChance: 0.8,
    fireSourceArcHeight: 25,
  });

  game.randomGenerator = (seed) => {
    let value = seed;
    return () => {
      value = (value * 1664525 + 1013904223) % 4294967296;
      return value / 4294967296;
    };
  };
})();
