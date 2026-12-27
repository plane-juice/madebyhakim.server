const canvas = document.createElement("canvas");
async function initCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({ video: true });
  videoStream = document.createElement("video");
  videoStream.srcObject = stream;
  videoStream.playsInline = true; // iOS Safari fix
  await videoStream.play();
}

// Capture frame as ImageData
function captureFrame() {
  if (!videoStream) {
    console.error("Camera not initialized!");
    return null;
  }
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  ctx.drawImage(videoStream, 0, 0, videoStream.videoWidth, videoStream.videoHeight);

  return ctx.getImageData(0, 0, videoStream.videoWidth, videoStream.videoHeight);
}

async function imageToImageData(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous"; // optional if from another domain
    img.src = src;

    img.onload = () => {
      const canvas = document.createElement("canvas");
      const ctx = canvas.getContext("2d");

      canvas.width = img.width;
      canvas.height = img.height;

      ctx.drawImage(img, 0, 0);

      const imageData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      resolve(imageData);
    };

    img.onerror = reject;
  });
}

// Show the frame on screen (for debugging)
function showImage(imageData, container) {
  try {
    // make a canvas with the *original* size
    
    canvas.width = imageData.width;
    canvas.height = imageData.height;

    const ctx = canvas.getContext("2d");
    ctx.putImageData(imageData, 0, 0);

    // clear container
    container.innerHTML = "";

    // wrap canvas in a responsive div or just style canvas
    canvas.style.width = "100%"; // fit container width
    canvas.style.height = "100%"; // auto adjust height
    canvas.style.display = "block"; // remove extra gaps

    container.appendChild(canvas);
  } catch (e) {
    console.log(e);
  }
}

function SmartSearch(search, list) {
  search = search.toLowerCase();
  const qLen = search.length;

  const distances = {};

  for (const originalWord of list) {
    const word = originalWord.toLowerCase();

    // We want the best match of ANY substring inside the word
    let best = Infinity;

    for (let start = 0; start < word.length; start++) {
      const slice = word.slice(start, start + qLen);

      // DP table (qLen × qLen)
      const dp = Array.from({ length: qLen }, () => Array(qLen).fill(0));

      // initialize
      dp[0][0] = search[0] === slice[0] ? 0 : 1;

      // first row
      for (let y = 1; y < qLen; y++) {
        dp[0][y] = dp[0][y - 1] + (search[0] === slice[y] ? 0 : 1);
      }

      // first column
      for (let x = 1; x < qLen; x++) {
        dp[x][0] = dp[x - 1][0] + (search[x] === slice[0] ? 0 : 1);
      }

      // fill DP
      for (let x = 1; x < qLen; x++) {
        for (let y = 1; y < qLen; y++) {
          const cost = search[x] === slice[y] ? 0 : 1;

          dp[x][y] = Math.min(
            dp[x - 1][y] + 1, // deletion
            dp[x][y - 1] + 1, // insertion
            dp[x - 1][y - 1] + cost // substitution
          );
        }
      }

      const finalDist = dp[qLen - 1][qLen - 1];
      if (finalDist < best) best = finalDist; // choose best substring
    }

    distances[originalWord] = best;
  }

  // sort
  const sorted = Object.entries(distances)
    .sort((a, b) => a[1] - b[1])
    .map((e) => e[0]);

  return {
    distances,
    sorted,
  };
}

async function imagesToWebM(
  imageDatas,
  imageMB,
  fps ,
  maxPixels = 1280 * 720
) {
    console.log(fps)
  if (!Array.isArray(imageDatas) || imageDatas.length === 0) {
    throw new Error("imageDatas must be a non-empty array");
  }

  const first = imageDatas[0];
  const srcWidth = first.width;
  const srcHeight = first.height;

  if (!Number.isInteger(srcWidth) || !Number.isInteger(srcHeight)) {
    throw new Error("Invalid ImageData dimensions");
  }

  // 🔒 Per-image raw size → resolution limit
  const maxImageBytes = imageMB * 1024 * 1024;
  const maxPixelsByMB = Math.floor(maxImageBytes / 4);
  const pixelLimit = Math.min(maxPixels, maxPixelsByMB);

  let dstWidth = srcWidth;
  let dstHeight = srcHeight;

  if (srcWidth * srcHeight > pixelLimit) {
    const scale = Math.sqrt(pixelLimit / (srcWidth * srcHeight));
    dstWidth = Math.max(1, Math.floor(srcWidth * scale));
    dstHeight = Math.max(1, Math.floor(srcHeight * scale));
  }

  // 🔒 Video size budget
  const maxVideoMB = imageMB * imageDatas.length;
  const duration = imageDatas.length / fps;
  const targetBitrate =
    (maxVideoMB * 8 * 1024 * 1024) / duration;

  // 🔹 Canvases
  const canvas = document.createElement("canvas");
  canvas.width = dstWidth;
  canvas.height = dstHeight;
  const ctx = canvas.getContext("2d");

  const srcCanvas = document.createElement("canvas");
  const srcCtx = srcCanvas.getContext("2d");

  // 🔹 MediaRecorder
  const stream = canvas.captureStream(fps);
  const recorder = new MediaRecorder(stream, {
    mimeType: "video/webm",
    videoBitsPerSecond: Math.floor(targetBitrate)
  });

  const chunks = [];
  recorder.ondataavailable = e => chunks.push(e.data);
  recorder.start();

  const images = [];
  const frameDelay = 1000 / fps;

  for (const imageData of imageDatas) {
    // draw source
    srcCanvas.width = imageData.width;
    srcCanvas.height = imageData.height;
    srcCtx.putImageData(imageData, 0, 0);

    ctx.clearRect(0, 0, dstWidth, dstHeight);
    ctx.drawImage(srcCanvas, 0, 0, dstWidth, dstHeight);

    // 🔹 capture finished photo as Blob
    const blob = await new Promise(resolve =>
      canvas.toBlob(resolve, "image/png")
    );
    images.push(blob);

    await new Promise(r => setTimeout(r, frameDelay));
  }

  recorder.stop();

  const video = await new Promise(resolve => {
    recorder.onstop = () =>
      resolve(new Blob(chunks, { type: "video/webm" }));
  });

  return { images, video };
}






const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
