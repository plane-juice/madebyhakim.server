(() => {
  const game = window.CampMarcus;
  const {
    fireGridWidth,
    fireGridHeight,
    firePixelSize,
    fireVerticalOffset,
    fireSpreadRate,
    fireSpreadChance,
    fireSourceArcHeight,
    maxFireValue,
  } = game.config;
  const fireRenderScale = Math.max(
    1,
    Math.round(game.config.pixelSize / firePixelSize),
  );
  const fireRenderPixelSize = firePixelSize * fireRenderScale;
  const fireColors = ["#8c2419", "#d64519", "#ef7921", "#f7b631", "#ffdf7b"];
  function createFire() {
    let grid = new Uint8Array(fireGridWidth * fireGridHeight);
    let nextGrid = new Uint8Array(fireGridWidth * fireGridHeight);
    let activeCells = new Set();

    function encodeKey(x, y) {
      return y * fireGridWidth + x;
    }

    function queueCell(cells, x, y) {
      if (x >= 0 && x < fireGridWidth && y >= 0 && y < fireGridHeight) {
        cells.add(encodeKey(x, y));
      }
    }

    function update() {
      const nextActiveCells = new Set();
      nextGrid.fill(0);
      const center = (fireGridWidth - 1) / 2;
      const distanceScale = 200 / fireGridWidth;

      for (let x = 0; x < fireGridWidth; x += 1) {
        const distance = Math.abs(center - x) * distanceScale;
        const normalizedDistance = Math.abs(center - x) / center;
        const arcOffset = Math.round(
          (fireSourceArcHeight * (1 - Math.cos(normalizedDistance * Math.PI))) /
            2,
        );
        const key = encodeKey(x, fireGridHeight - 1 - arcOffset);
        grid[key] = Math.round(maxFireValue * Math.exp(-0.001 * distance ** 2));
        activeCells.add(key);
      }

      for (const key of activeCells) {
        const x = key % fireGridWidth;
        const y = Math.floor(key / fireGridWidth);
        let value = grid[key];

        if (value > 0 && Math.random() < fireSpreadChance) {
          if (x > 0) {
            const leftKey = encodeKey(x - 1, y);
            nextGrid[leftKey] = Math.max(
              nextGrid[leftKey],
              Math.round(value * fireSpreadRate),
            );
            queueCell(nextActiveCells, x - 1, y);
          }
          if (x < fireGridWidth - 1) {
            const rightKey = encodeKey(x + 1, y);
            nextGrid[rightKey] = Math.max(
              nextGrid[rightKey],
              Math.round(value * fireSpreadRate),
            );
            queueCell(nextActiveCells, x + 1, y);
          }
          if (y > 0) {
            const aboveKey = encodeKey(x, y - 1);
            nextGrid[aboveKey] = Math.max(nextGrid[aboveKey], value);
            queueCell(nextActiveCells, x, y - 1);
          }
        }

        value = Math.round(value * fireSpreadRate);
        if (value >= 1) {
          nextGrid[key] = Math.max(nextGrid[key], value);
          queueCell(nextActiveCells, x, y);
        }
      }

      const currentGrid = grid;
      grid = nextGrid;
      nextGrid = currentGrid;
      activeCells = nextActiveCells;
    }

    function drawLog(context, startX, startY, endX, endY, bodySize) {
      const bodyPixelSize = Math.max(
        fireRenderPixelSize,
        Math.round(bodySize / fireRenderPixelSize) * fireRenderPixelSize,
      );
      const innerBodySize = Math.max(
        fireRenderPixelSize,
        bodyPixelSize - fireRenderPixelSize * 2,
      );
      const alignToPixel = (value) =>
        Math.round(value / fireRenderPixelSize) * fireRenderPixelSize;
      startX = alignToPixel(startX);
      startY = alignToPixel(startY);
      endX = alignToPixel(endX);
      endY = alignToPixel(endY);
      const distance = Math.max(
        Math.abs(endX - startX),
        Math.abs(endY - startY),
      );
      const steps = Math.ceil(distance / fireRenderPixelSize);
      const slope = endX === startX ? 0 : (endY - startY) / (endX - startX);
      const endFaceRows = Math.round(bodyPixelSize / fireRenderPixelSize);

      for (let step = 1; step < steps; step += 1) {
        const progress = step / steps;
        const x = alignToPixel(startX + (endX - startX) * progress);
        const y = alignToPixel(startY + (endY - startY) * progress);
        const bodyTop = alignToPixel(y - bodyPixelSize / 2);
        const innerBodyTop = alignToPixel(y - innerBodySize / 2);

        context.fillStyle = "#3a2419";
        context.fillRect(x, bodyTop, fireRenderPixelSize, bodyPixelSize);
        context.fillStyle = "#734929";
        context.fillRect(x, innerBodyTop, fireRenderPixelSize, innerBodySize);
        context.fillStyle = "#8c5931";
        context.fillRect(x, y, fireRenderPixelSize, fireRenderPixelSize);
      }
      function drawEndFace(centerX, centerY) {
        for (let row = 0; row < endFaceRows; row += 1) {
          const offsetY = (row - (endFaceRows - 1) / 2) * fireRenderPixelSize;
          const offsetX = alignToPixel(-slope * offsetY);

          context.fillStyle =
            row === 0 || row === endFaceRows - 1 ? "#3a2419" : "#9c6942";
          context.fillRect(
            centerX + offsetX,
            centerY + offsetY,
            fireRenderPixelSize,
            fireRenderPixelSize,
          );
        }
      }

      drawEndFace(startX, startY);
      drawEndFace(endX, endY);
    }

    function drawVerticalLog(context, centerX, startY, endY, bodySize) {
      const bodyPixelSize = Math.max(
        fireRenderPixelSize,
        Math.round(bodySize / fireRenderPixelSize) * fireRenderPixelSize,
      );
      const columnCount = Math.round(bodyPixelSize / fireRenderPixelSize);
      const left = centerX - bodyPixelSize / 2;
      const top =
        Math.round(startY / fireRenderPixelSize) * fireRenderPixelSize;
      const bottom =
        Math.round(endY / fireRenderPixelSize) * fireRenderPixelSize;
      const rowCount = Math.ceil((bottom - top) / fireRenderPixelSize);

      for (let row = 0; row < rowCount; row += 1) {
        const y = top + row * fireRenderPixelSize;
        for (let column = 0; column < columnCount; column += 1) {
          const x = left + column * fireRenderPixelSize;
          const color =
            column === 0 || column === columnCount - 1
              ? "#3a2419"
              : column === 1 || column === columnCount - 2
                ? "#734929"
                : row % 4 === 0
                  ? "#9c6942"
                  : "#8c5931";
          context.fillStyle = color;
          context.fillRect(
            x,
            y,
            fireRenderPixelSize,
            Math.min(fireRenderPixelSize, bottom - y),
          );
        }
      }

      for (let column = 0; column < columnCount; column += 1) {
        const x = left + column * fireRenderPixelSize;
        const color =
          column === 0 || column === columnCount - 1 ? "#3a2419" : "#9c6942";
        context.fillStyle = color;
        context.fillRect(x, top, fireRenderPixelSize, fireRenderPixelSize);
        context.fillRect(
          x,
          bottom - fireRenderPixelSize,
          fireRenderPixelSize,
          fireRenderPixelSize,
        );
      }
    }

    function drawStone(
      context,
      centerX,
      centerY,
      shapeIndex = 0,
      colorVariant = 0,
      angle = 0,
    ) {
      const cellSize = fireRenderPixelSize;

      // Taller boulder shapes (increased height from 4/5 rows to 6/7 rows)
      const shapes = [
        // 0: Taller blocky boulder (6x6)
        [
          [1, 2, 3, 4],
          [0, 1, 2, 3, 4, 5],
          [0, 1, 2, 3, 4, 5],
          [0, 1, 2, 3, 4, 5],
          [0, 1, 2, 3, 4, 5],
          [1, 2, 3, 4],
        ],
        // 1: Taller angular rock (7x7)
        [
          [2, 3, 4, 5],
          [1, 2, 3, 4, 5, 6],
          [0, 1, 2, 3, 4, 5, 6],
          [0, 1, 2, 3, 4, 5, 6],
          [0, 1, 2, 3, 4, 5, 6],
          [0, 1, 2, 3, 4, 5],
          [1, 2, 3, 4],
        ],
        // 2: Taller rounded river stone (5x6)
        [
          [1, 2, 3],
          [0, 1, 2, 3, 4],
          [0, 1, 2, 3, 4],
          [0, 1, 2, 3, 4],
          [0, 1, 2, 3, 4],
          [1, 2, 3],
        ],
        // 3: Taller craggy rock (6x6)
        [
          [1, 2, 4],
          [0, 1, 2, 3, 4, 5],
          [0, 1, 2, 3, 4, 5],
          [0, 1, 2, 3, 4, 5],
          [1, 2, 3, 4, 5],
          [2, 3, 4],
        ],
      ];

      const rows = shapes[shapeIndex % shapes.length];
      const height = rows.length;
      const width = Math.max(...rows.flat()) + 1;

      const palettes = [
        { light: "#8a8782", mid: "#5c5955", dark: "#33312e", alt: "#6e6b66" }, // Weathered Gray Granite
        { light: "#99826c", mid: "#695645", dark: "#3b2f25", alt: "#7d6753" }, // Warm Earthy Brown
        { light: "#6e7073", mid: "#46484a", dark: "#262729", alt: "#545659" }, // Dark Charcoal Basalt
      ];
      const palette = palettes[colorVariant % palettes.length];

      const filled = new Set();
      for (let r = 0; r < height; r += 1) {
        for (const c of rows[r]) {
          filled.add(`${c},${r}`);
        }
      }

      const cos = Math.cos(-angle);
      const sin = Math.sin(-angle);
      const bound = Math.ceil(Math.hypot(width, height) / 2) + 2;

      const snapX = Math.round(centerX / cellSize) * cellSize;
      const snapY = Math.round(centerY / cellSize) * cellSize;

      for (let wy = -bound; wy <= bound; wy += 1) {
        for (let wx = -bound; wx <= bound; wx += 1) {
          const lx = Math.round(wx * cos - wy * sin + (width - 1) / 2);
          const ly = Math.round(wx * sin + wy * cos + (height - 1) / 2);

          if (!filled.has(`${lx},${ly}`)) {
            continue;
          }

          const aboveLx = Math.round(
            wx * cos - (wy - 1) * sin + (width - 1) / 2,
          );
          const aboveLy = Math.round(
            wx * sin + (wy - 1) * cos + (height - 1) / 2,
          );

          // Expand shadow check further down (checking 1 and 2 steps below) to create a bigger shadow base
          const below1Lx = Math.round(
            wx * cos - (wy + 1) * sin + (width - 1) / 2,
          );
          const below1Ly = Math.round(
            wx * sin + (wy + 1) * cos + (height - 1) / 2,
          );
          const below2Lx = Math.round(
            wx * cos - (wy + 2) * sin + (width - 1) / 2,
          );
          const below2Ly = Math.round(
            wx * sin + (wy + 2) * cos + (height - 1) / 2,
          );

          const isTopEdge = !filled.has(`${aboveLx},${aboveLy}`);
          const isBottomArea =
            !filled.has(`${below1Lx},${below1Ly}`) ||
            !filled.has(`${below2Lx},${below2Ly}`) ||
            ly >= height - 2;

          let color = palette.mid;
          if (isTopEdge) {
            color = (wx + wy) % 2 === 0 ? palette.light : palette.alt;
          } else if (isBottomArea) {
            color = palette.dark; // Much larger dark shadow footprint at the base
          } else {
            color = (wx + wy) % 2 === 0 ? palette.alt : palette.mid;
          }

          context.fillStyle = color;
          context.fillRect(
            snapX + wx * cellSize,
            snapY + wy * cellSize,
            cellSize,
            cellSize,
          );
        }
      }
    }
    function drawStoneRing(context, centerX, centerY) {
      // Hand-crafted stone ring data to mimic the stacked, chunky look from the reference photo:
      // Each entry defines [angle, distanceRadius, shapeIndex, colorVariant]
      const ringStones = [
        // Inner / Lower stacked boulders
        [0.0, 13.5, 1, 0],
        [0.39, 13.0, 0, 1],
        [0.78, 13.8, 2, 2],
        [1.18, 13.2, 3, 0],
        [1.57, 13.6, 1, 1],
        [1.96, 13.1, 0, 2],
        [2.36, 13.7, 2, 0],
        [2.75, 13.4, 3, 1],
        [3.14, 13.6, 1, 2],
        [3.53, 13.2, 0, 0],
        [3.93, 13.8, 2, 1],
        [4.32, 13.3, 3, 2],
        [4.71, 13.7, 1, 0],
        [5.1, 13.1, 0, 1],
        [5.5, 13.5, 2, 2],
        [5.89, 13.4, 3, 0],

        // Outer / Upper stacked rim boulders (creates the thick wall depth)
        [0.15, 16.2, 2, 1],
        [0.65, 16.5, 0, 2],
        [1.1, 16.0, 1, 0],
        [1.65, 16.4, 3, 1],
        [2.1, 16.1, 2, 2],
        [2.6, 16.6, 0, 0],
        [3.2, 16.3, 1, 1],
        [3.75, 16.5, 3, 2],
        [4.2, 16.0, 2, 0],
        [4.8, 16.4, 0, 1],
        [5.35, 16.2, 1, 2],
        [5.95, 16.6, 3, 0],
      ];

      for (let i = 0; i < ringStones.length; i += 1) {
        const [angle, radiusInCells, shapeIndex, colorVariant] = ringStones[i];
        const currentRadius = radiusInCells * fireRenderPixelSize;

        // Tangent angle so stones follow the contour of the ring
        const tangentAngle = angle + Math.PI / 2;

        drawStone(
          context,
          centerX + Math.cos(angle) * currentRadius,
          centerY + Math.sin(angle) * currentRadius,
          shapeIndex,
          colorVariant,
          tangentAngle,
        );
      }
    }

    function draw(context, width, height) {
      const offsetX = Math.floor((width - fireGridWidth * firePixelSize) / 2);
      const offsetY = Math.floor((height - fireGridHeight * firePixelSize) / 2);
      const fireCenterX = offsetX + fireGridWidth;
      const logCenterX = fireCenterX - fireRenderPixelSize;
      const logY = offsetY + fireGridHeight * firePixelSize - 32;

      drawLog(
        context,
        logCenterX - 28,
        logY + 20,
        logCenterX + 28,
        logY - 20,
        18,
      );
      drawLog(
        context,
        logCenterX - 28,
        logY - 20,
        logCenterX + 28,
        logY + 20,
        18,
      );
      drawLog(context, logCenterX - 34, logY, logCenterX + 34, logY, 18);
      drawVerticalLog(context, fireCenterX, logY - 28, logY + 32, 18);
      drawStoneRing(context, fireCenterX, logY);

      context.save();
      context.translate(offsetX, offsetY + fireVerticalOffset);
      context.scale(firePixelSize, firePixelSize);

      for (let y = 0; y < fireGridHeight; y += fireRenderScale) {
        for (let x = 0; x < fireGridWidth; x += fireRenderScale) {
          let value = 0;
          for (
            let blockY = 0;
            blockY < fireRenderScale && y + blockY < fireGridHeight;
            blockY += 1
          ) {
            for (
              let blockX = 0;
              blockX < fireRenderScale && x + blockX < fireGridWidth;
              blockX += 1
            ) {
              value = Math.max(value, grid[encodeKey(x + blockX, y + blockY)]);
            }
          }

          if (value < 70) {
            continue;
          }

          const colorIndex =
            value < 112
              ? 0
              : value < 154
                ? 1
                : value < 196
                  ? 2
                  : value < 228
                    ? 3
                    : 4;
          context.fillStyle = fireColors[colorIndex];
          context.fillRect(
            x,
            y,
            Math.min(fireRenderScale, fireGridWidth - x),
            Math.min(fireRenderScale, fireGridHeight - y),
          );
        }
      }

      context.restore();
    }

    return { update, draw };
  }

  game.createFire = createFire;
})();
