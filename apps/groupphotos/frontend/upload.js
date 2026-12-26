let uploadQueue = [];
let uploading = false;

function initUploads() {
  uploadInput.onchange = async () => {
    uploadQueue = [...uploadQueue, ...uploadInput.files];
    uploadInput.value = "";
    if (!uploading) processQueue();
  };
}

async function processQueue() {
  if (!uploadQueue.length) return;
  uploading = true;
  const file = uploadQueue.shift();
  await uploadOne(file);
  uploading = false;
  if (uploadQueue.length) processQueue();
}

async function uploadOne(rawFile) {
  let file = rawFile;
  if (file.type.startsWith("image/") && !file.type.startsWith("image/gif")) {
    file = await resizeImage(file);
  }

  const trackersEl = document.getElementById("uploadTrackers");

  const el = document.createElement("div");
  el.className = "card";

  const status = document.createElement("div");
  status.textContent = "0%";

  const name = document.createElement("div");
  name.className = "card-name";
  name.textContent = file.name;

  el.appendChild(status);
  el.appendChild(name);
  trackersEl.appendChild(el);

  const groupId = currentGroup.id;
  const albumId = currentAlbum.id;
  let result;
  try {
    result = await uploadFile(groupId, albumId, file, (progress) => {
      status.textContent = progress + "%";
      if (progress === 100) {
        status.textContent = file.type.startsWith("video/")
          ? "Processing… (compressing video)"
          : "Processing…";
      }
    });
  } catch (error) {
    console.error("Photo upload failed:", error);
    status.textContent = `Upload failed: ${
      error instanceof Error ? error.message : String(error)
    }`;
    return;
  }

  if (result.status === "queued" || result.status === "processing") {
    waitForVideoProcessing(groupId, albumId, result.photo_id, (processingStatus) => {
      status.textContent = processingStatus === "queued"
        ? "Queued for video processing…"
        : "Compressing video…";
    }).then(() => {
      el.remove();
      if (
        currentGroup?.id === groupId &&
        currentAlbum?.id === albumId
      ) {
        showThumbnails(currentAlbum, currentGroup).catch((error) => {
          console.error("Could not refresh uploaded videos:", error);
        });
      }
    }).catch((error) => {
      console.error("Video processing failed:", error);
      status.textContent = `Upload failed: ${
        error instanceof Error ? error.message : String(error)
      }`;
    });
    return;
  }

  el.remove();
  if (
    currentGroup?.id === groupId &&
    currentAlbum?.id === albumId
  ) {
    await showThumbnails(currentAlbum, currentGroup);
  }
}

async function resizeImage(file) {
  return new Promise((resolve) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.onload = () => {
      URL.revokeObjectURL(url);
      const maxWidth = 1920, maxHeight = 1080;
      const scale = Math.min(maxWidth / img.width, maxHeight / img.height, 1);
      const w = Math.round(img.width * scale);
      const h = Math.round(img.height * scale);
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      canvas.getContext("2d").drawImage(img, 0, 0, w, h);
      canvas.toBlob(blob => {
        resolve(new File([blob], file.name, { type: file.type, lastModified: Date.now() }));
      }, file.type, 0.9);
    };
    img.src = url;
  });
}
