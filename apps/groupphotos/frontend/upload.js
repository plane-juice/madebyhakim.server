const MAX_CONCURRENT_UPLOADS = 4;
let uploadQueue = [];
let activeUploads = 0;

function initUploads() {
  uploadInput.onchange = () => {
    if (!currentGroup || !currentAlbum) return;
    uploadQueue = [
      ...uploadQueue,
      ...[...uploadInput.files].map((file) => {
        const tracker = createUploadTracker(file, currentAlbum.name);
        return {
          file,
          groupId: currentGroup.id,
          albumId: currentAlbum.id,
          tracker,
        };
      }),
    ];
    uploadInput.value = "";
    processQueue();
  };
}

function createUploadTracker(file, albumName) {
  const el = document.createElement("div");
  el.className = "upload-tracker";

  const status = document.createElement("div");
  status.className = "upload-tracker-status";
  status.textContent = "Waiting to upload…";

  const name = document.createElement("div");
  name.className = "upload-tracker-name";
  name.textContent = file.name;

  const destination = document.createElement("div");
  destination.className = "upload-tracker-destination";
  destination.textContent = albumName;

  el.append(status, name, destination);
  document.getElementById("uploadTrackers").appendChild(el);
  return { el, status };
}

function processQueue() {
  while (activeUploads < MAX_CONCURRENT_UPLOADS && uploadQueue.length) {
    const upload = uploadQueue.shift();
    activeUploads++;
    uploadOne(upload).catch((error) => {
      console.error("Unexpected photo upload error:", error);
    }).finally(() => {
      activeUploads--;
      processQueue();
    });
  }
}

async function uploadOne(upload) {
  const { file: rawFile, groupId, albumId, tracker } = upload;
  const { el, status } = tracker;

  let file = rawFile;
  let result;
  try {
    status.textContent = "Preparing upload…";
    if (file.type.startsWith("image/") && !file.type.startsWith("image/gif")) {
      file = await resizeImage(file);
    }

    result = await uploadFile(groupId, albumId, file, (progress) => {
      status.textContent = progress === 100
        ? "Finalizing on server…"
        : `Uploading ${progress}%`;
      if (progress === 100) {
        status.dataset.state = "processing";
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
    status.textContent = "On server · processing video";
    status.dataset.state = "processing";
    waitForVideoProcessing(groupId, albumId, result.photo_id, (processingStatus) => {
      status.textContent = processingStatus === "queued"
        ? "On server · queued for video"
        : "On server · processing video";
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
      status.textContent = `On server · video processing needs attention: ${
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
