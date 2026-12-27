const { createRequire } = require("module");
const fs = require("fs");
const path = require("path");
const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../../router/package.json"),
);
const sharp = requireFromRouter("sharp");
const pool = require("../../../../services/sql");
const { compressVideo, getFirstFrame } = require("../../../services/ffmpeg");
const storage = require("../../../services/storage");

const BASE_DIR = storage.resolve("groupPhotos");
const JOBS_TABLE = "groupphotos.video_processing_jobs";
const POLL_INTERVAL_MS = 1000;
const RETRY_INTERVAL_MS = 5000;
const LEASE_INTERVAL_MINUTES = 5;
const MAX_ATTEMPTS = 3;

let createTablePromise;
let workerStarted = false;

function ensureJobsTable() {
  if (!createTablePromise) {
    createTablePromise = pool
      .execute(
        `
        CREATE TABLE IF NOT EXISTS ${JOBS_TABLE} (
          id BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
          photo_id BIGINT UNSIGNED NOT NULL,
          album_id BIGINT UNSIGNED NOT NULL,
          status ENUM('queued', 'processing', 'ready', 'failed') NOT NULL DEFAULT 'queued',
          attempts INT UNSIGNED NOT NULL DEFAULT 0,
          claimed_at DATETIME(3) NULL,
          error_message TEXT NULL,
          created_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3),
          updated_at DATETIME(3) NOT NULL DEFAULT CURRENT_TIMESTAMP(3)
            ON UPDATE CURRENT_TIMESTAMP(3),
          PRIMARY KEY (id),
          UNIQUE KEY uq_video_jobs_photo_id (photo_id),
          KEY idx_video_jobs_claim (status, created_at, claimed_at)
        )
      `,
      )
      .then(() => undefined)
      .catch((error) => {
        createTablePromise = undefined;
        throw error;
      });
  }

  return createTablePromise;
}

async function enqueueVideoProcessing(photoId, albumId) {
  await ensureJobsTable();
  await pool.execute(
    `INSERT INTO ${JOBS_TABLE} (photo_id, album_id, status)
     VALUES (?, ?, 'queued')`,
    [photoId, albumId],
  );
}

async function getVideoProcessingStatus(photoId, albumId) {
  await ensureJobsTable();
  const [rows] = await pool.execute(
    `SELECT status FROM ${JOBS_TABLE} WHERE photo_id = ? AND album_id = ?`,
    [photoId, albumId],
  );
  return rows[0]?.status ?? null;
}

async function getVideoProcessingStatuses(photoIds, albumId) {
  if (!photoIds.length) return new Map();
  await ensureJobsTable();
  const placeholders = photoIds.map(() => "?").join(",");
  const [rows] = await pool.execute(
    `SELECT photo_id, status
     FROM ${JOBS_TABLE}
     WHERE album_id = ? AND photo_id IN (${placeholders})`,
    [albumId, ...photoIds],
  );
  return new Map(rows.map((row) => [String(row.photo_id), row.status]));
}

async function claimNextJob() {
  const [jobs] = await pool.execute(
    `SELECT id, photo_id, album_id, attempts
     FROM ${JOBS_TABLE}
     WHERE status = 'queued'
        OR (
          status = 'processing'
          AND claimed_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${LEASE_INTERVAL_MINUTES} MINUTE)
        )
     ORDER BY created_at ASC
     LIMIT 1`,
  );
  const job = jobs[0];
  if (!job) return null;

  if (job.attempts >= MAX_ATTEMPTS) {
    await pool.execute(
      `UPDATE ${JOBS_TABLE}
       SET status = 'failed',
           claimed_at = NULL,
           error_message = 'Processing stopped after repeated worker interruptions'
       WHERE id = ?
         AND status = 'processing'
         AND claimed_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${LEASE_INTERVAL_MINUTES} MINUTE)`,
      [job.id],
    );
    return null;
  }

  const [result] = await pool.execute(
    `UPDATE ${JOBS_TABLE}
     SET status = 'processing',
         attempts = attempts + 1,
         claimed_at = UTC_TIMESTAMP(3),
         error_message = NULL
     WHERE id = ?
       AND (
         status = 'queued'
         OR (
           status = 'processing'
           AND claimed_at < DATE_SUB(UTC_TIMESTAMP(3), INTERVAL ${LEASE_INTERVAL_MINUTES} MINUTE)
         )
       )`,
    [job.id],
  );

  return result.affectedRows === 1 ? job : null;
}

async function writeVideoThumbnail(videoPath, thumbnailPath) {
  try {
    const frame = await getFirstFrame(videoPath);
    const thumbnail = await sharp(frame)
      .rotate()
      .resize(160, 160, { fit: "cover" })
      .jpeg({ quality: 70, mozjpeg: true })
      .toBuffer();
    const tempPath = `${thumbnailPath}.tmp`;
    await fs.promises.writeFile(tempPath, thumbnail);
    await fs.promises.rm(thumbnailPath, { force: true });
    await fs.promises.rename(tempPath, thumbnailPath);
  } catch (error) {
    console.error("Could not generate video thumbnail:", error);
    const placeholder = Buffer.from(
      '<svg width="320" height="240" xmlns="http://www.w3.org/2000/svg"><rect width="100%" height="100%" fill="#e5e7eb"/><text x="50%" y="50%" text-anchor="middle" dominant-baseline="middle" font-family="sans-serif" font-size="24" fill="#374151">Video</text></svg>',
    );
    await fs.promises.writeFile(
      thumbnailPath,
      await sharp(placeholder).jpeg().toBuffer(),
    );
  }
}

async function processVideo(job) {
  const videoPath = path.join(BASE_DIR, "fulls", String(job.photo_id));
  const thumbnailPath = path.join(BASE_DIR, "thumbnails", String(job.photo_id));
  const previewPath = path.join(BASE_DIR, "previews", String(job.photo_id));
  const tempPreviewPath = `${previewPath}.tmp`;

  await writeVideoThumbnail(videoPath, thumbnailPath);
  await fs.promises.rm(tempPreviewPath, { force: true });

  try {
    await compressVideo(videoPath, tempPreviewPath);
    await fs.promises.rm(previewPath, { force: true });
    await fs.promises.rename(tempPreviewPath, previewPath);
  } catch (error) {
    await fs.promises.rm(tempPreviewPath, { force: true });
    throw error;
  }
}

async function processJob(job) {
  const heartbeat = setInterval(() => {
    pool
      .execute(
        `UPDATE ${JOBS_TABLE}
         SET claimed_at = UTC_TIMESTAMP(3)
         WHERE id = ? AND status = 'processing'`,
        [job.id],
      )
      .catch((error) => console.error("Video job heartbeat failed:", error));
  }, 60_000);

  try {
    await processVideo(job);
    await pool.execute(
      `UPDATE ${JOBS_TABLE}
       SET status = 'ready', claimed_at = NULL, error_message = NULL
       WHERE id = ?`,
      [job.id],
    );
  } catch (error) {
    console.error(`Video processing failed for photo ${job.photo_id}:`, error);
    await pool.execute(
      `UPDATE ${JOBS_TABLE}
       SET status = 'failed', claimed_at = NULL, error_message = ?
       WHERE id = ?`,
      [String(error.message || error).slice(0, 4000), job.id],
    );
  } finally {
    clearInterval(heartbeat);
  }
}

function delay(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function runWorker() {
  while (true) {
    try {
      await ensureJobsTable();
      const job = await claimNextJob();
      if (job) {
        await processJob(job);
      } else {
        await delay(POLL_INTERVAL_MS);
      }
    } catch (error) {
      console.error("Video processing worker failed:", error);
      await delay(RETRY_INTERVAL_MS);
    }
  }
}

function startVideoProcessingWorker() {
  if (workerStarted) return;
  workerStarted = true;
  void runWorker();
}

module.exports = {
  enqueueVideoProcessing,
  getVideoProcessingStatus,
  getVideoProcessingStatuses,
  startVideoProcessingWorker,
};
