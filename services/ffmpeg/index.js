const { createRequire } = require("module");
const { once } = require("events");
const os = require("os");
const path = require("path");
const { spawn } = require("child_process");

const requireFromRouter = createRequire(
  path.resolve(__dirname, "../../router/package.json"),
);
const ffmpegPath = requireFromRouter("ffmpeg-static");

const MAX_QUEUED_JOBS = 8;
const MAX_STDERR_LENGTH = 8 * 1024;
const DEFAULT_TIMEOUT_MS = 15 * 60 * 1000;
const queue = [];
let isRunning = false;

function enqueue(job) {
  if (queue.length >= MAX_QUEUED_JOBS) {
    return Promise.reject(new Error("FFmpeg queue is full; try again later."));
  }

  return new Promise((resolve, reject) => {
    queue.push({ job, resolve, reject });
    runNext();
  });
}

function runNext() {
  if (isRunning) return;

  const queuedJob = queue.shift();
  if (!queuedJob) return;

  isRunning = true;
  Promise.resolve()
    .then(queuedJob.job)
    .then(queuedJob.resolve, queuedJob.reject)
    .finally(() => {
      isRunning = false;
      runNext();
    });
}

function runFfmpeg(args, { inputBuffers, collectStdout = false, timeoutMs = DEFAULT_TIMEOUT_MS } = {}) {
  return new Promise((resolve, reject) => {
    const ffmpeg = spawn(ffmpegPath, args, { windowsHide: true });
    let stderr = "";
    let timedOut = false;
    let inputError;
    let priorityError;
    const stdoutChunks = [];

    const timeout = setTimeout(() => {
      timedOut = true;
      ffmpeg.kill();
    }, timeoutMs);

    ffmpeg.stderr.setEncoding("utf8");
    ffmpeg.stderr.on("data", (chunk) => {
      stderr = (stderr + chunk).slice(-MAX_STDERR_LENGTH);
    });

    if (collectStdout) {
      ffmpeg.stdout.on("data", (chunk) => stdoutChunks.push(chunk));
    }

    ffmpeg.on("error", (error) => {
      clearTimeout(timeout);
      reject(error);
    });

    ffmpeg.once("spawn", () => {
      try {
        os.setPriority(ffmpeg.pid, os.constants.priority.PRIORITY_BELOW_NORMAL);
      } catch (error) {
        priorityError = error;
        ffmpeg.kill();
      }
    });

    ffmpeg.stdin.on("error", (error) => {
      if (error.code !== "EPIPE") {
        inputError = error;
        ffmpeg.kill();
      }
    });

    ffmpeg.on("close", (code, signal) => {
      clearTimeout(timeout);

      if (timedOut) {
        return reject(new Error(`FFmpeg timed out after ${timeoutMs} ms.${formatStderr(stderr)}`));
      }

      if (priorityError) {
        return reject(new Error(`Could not lower FFmpeg process priority: ${priorityError.message}`));
      }

      if (inputError) {
        return reject(new Error(`Could not send image data to FFmpeg: ${inputError.message}${formatStderr(stderr)}`));
      }

      if (code !== 0) {
        return reject(new Error(`FFmpeg exited with code ${code}${signal ? ` (signal ${signal})` : ""}.${formatStderr(stderr)}`));
      }

      resolve(collectStdout ? Buffer.concat(stdoutChunks) : undefined);
    });

    if (inputBuffers) {
      (async () => {
        for (const buffer of inputBuffers) {
          if (!ffmpeg.stdin.write(buffer)) {
            await once(ffmpeg.stdin, "drain");
          }
        }
        ffmpeg.stdin.end();
      })().catch((error) => {
        if (error.code !== "EPIPE") {
          inputError = error;
          ffmpeg.kill();
        }
      });
    }
  });
}

function formatStderr(stderr) {
  return stderr ? `\nFFmpeg output: ${stderr}` : "";
}

function compressVideo(inputPath, outputPath) {
  return enqueue(async () => {
    const args = [
      "-hide_banner",
      "-y",
      "-filter_threads", "1",
      "-i", inputPath,
      "-fflags", "+genpts",
      "-vf", "fps=30,scale=-2:min(780\\,ih)",
      "-pix_fmt", "yuv420p",
      "-c:v", "libx264",
      "-threads", "1",
      "-preset", "fast",
      "-crf", "28",
      "-maxrate", "1M",
      "-bufsize", "2M",
      "-fps_mode", "vfr",
      "-map", "0:v:0",
      "-map", "0:a:0?",
      "-g", "240",
      "-keyint_min", "24",
      "-c:a", "aac",
      "-b:a", "64k",
      "-movflags", "+faststart",
      "-f", "mp4",
      outputPath,
    ];

    await runFfmpeg(args);
    return outputPath;
  });
}

function getFirstFrame(videoPath) {
  return enqueue(() =>
    runFfmpeg([
      "-hide_banner",
      "-filter_threads", "1",
      "-i", videoPath,
      "-frames:v", "1",
      "-f", "image2pipe",
      "-vcodec", "png",
      "-threads", "1",
      "pipe:1",
    ], { collectStdout: true, timeoutMs: 2 * 60 * 1000 }),
  );
}

function imagesToVideo(buffers, fps, output) {
  if (!Array.isArray(buffers) || buffers.some((buffer) => !Buffer.isBuffer(buffer))) {
    return Promise.reject(new TypeError("imagesToVideo expects an array of image buffers."));
  }
  if (!Number.isFinite(fps) || fps <= 0) {
    return Promise.reject(new TypeError("imagesToVideo expects a positive frame rate."));
  }

  return enqueue(async () => {
    await runFfmpeg([
      "-hide_banner",
      "-y",
      "-filter_threads", "1",
      "-f", "image2pipe",
      "-vcodec", "png",
      "-r", String(fps),
      "-i", "pipe:0",
      "-threads", "1",
      "-c:v", "libx264",
      "-pix_fmt", "yuv420p",
      "-r", String(fps),
      output,
    ], { inputBuffers: buffers });

    return output;
  });
}

module.exports = { compressVideo, getFirstFrame, imagesToVideo };
