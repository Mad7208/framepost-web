"use strict";

const FORMATS = {
  portrait: { width: 1080, height: 1350, label: "4x5" },
  square: { width: 1080, height: 1080, label: "1x1" },
  landscape: { width: 1080, height: 566, label: "1.91x1" },
  story: { width: 1080, height: 1920, label: "9x16" }
};

const MAX_PHOTOS = 20;
const MAX_VIDEO_SECONDS = 5 * 60;
const FALLBACK_VIDEO_FRAME_RATE = 30;
const MAX_GIF_SECONDS = 8;
const VIDEO_BLUR_PRESETS = {
  soft: { strength: 20, shade: 0.20 },
  smooth: { strength: 50, shade: 0.36 },
  cinematic: { strength: 90, shade: 0.50 }
};

const state = {
  photos: [],
  video: null,
  videoPurpose: "video",
  mode: null,
  selectedIndex: 0,
  format: "portrait",
  backdrop: "blur",
  shade: 0.36,
  videoBlur: { ...VIDEO_BLUR_PRESETS.smooth },
  blurMode: /iPhone|iPad|iPod/.test(navigator.userAgent) ||
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1) ? "iphone" : "enhanced",
  busy: false,
  cancelExport: false,
  deferredInstallPrompt: null,
  renderRequest: 0,
  previewPlaybackToken: 0,
  activeConversion: null,
  lastVideoFile: null,
  lastVideoUrl: "",
  gifStart: 0,
  gifEnd: 1,
  gifFps: 12,
  gifWidth: 480,
  lastGifFile: null,
  lastGifUrl: ""
};

const elements = {
  emptyState: document.querySelector("#emptyState"),
  workspace: document.querySelector("#workspace"),
  photoInputEmpty: document.querySelector("#photoInputEmpty"),
  photoInputAdd: document.querySelector("#photoInputAdd"),
  videoInputEmpty: document.querySelector("#videoInputEmpty"),
  gifInputEmpty: document.querySelector("#gifInputEmpty"),
  canvas: document.querySelector("#previewCanvas"),
  canvasStage: document.querySelector("#canvasStage"),
  count: document.querySelector("#photoCount"),
  thumbnails: document.querySelector("#thumbnailRow"),
  videoControls: document.querySelector("#videoControls"),
  playPauseButton: document.querySelector("#playPauseButton"),
  videoSeek: document.querySelector("#videoSeek"),
  videoTime: document.querySelector("#videoTime"),
  formatOptions: document.querySelector("#formatOptions"),
  backdropOptions: document.querySelector("#backdropOptions"),
  shadeControl: document.querySelector("#shadeControl"),
  shadeRange: document.querySelector("#shadeRange"),
  shadeValue: document.querySelector("#shadeValue"),
  videoBlurControls: document.querySelector("#videoBlurControls"),
  blurPresets: document.querySelector("#blurPresets"),
  blurRange: document.querySelector("#blurRange"),
  blurValue: document.querySelector("#blurValue"),
  blurMode: document.querySelector("#blurMode"),
  videoIssue: document.querySelector("#videoIssue"),
  videoIssueText: document.querySelector("#videoIssueText"),
  videoSaveStatus: document.querySelector("#videoSaveStatus"),
  pixelSize: document.querySelector("#pixelSize"),
  shareAllButton: document.querySelector("#shareAllButton"),
  shareAllLabel: document.querySelector("#shareAllLabel"),
  saveCurrentButton: document.querySelector("#saveCurrentButton"),
  saveCurrentLabel: document.querySelector("#saveCurrentButton span"),
  actionStack: document.querySelector(".action-stack"),
  videoHint: document.querySelector("#videoHint"),
  gifHint: document.querySelector("#gifHint"),
  gifControls: document.querySelector("#gifControls"),
  gifDurationLabel: document.querySelector("#gifDurationLabel"),
  gifStartRange: document.querySelector("#gifStartRange"),
  gifStartValue: document.querySelector("#gifStartValue"),
  gifEndRange: document.querySelector("#gifEndRange"),
  gifEndValue: document.querySelector("#gifEndValue"),
  gifFpsOptions: document.querySelector("#gifFpsOptions"),
  gifSizeOptions: document.querySelector("#gifSizeOptions"),
  exportProgress: document.querySelector("#exportProgress"),
  exportProgressLabel: document.querySelector("#exportProgressLabel"),
  exportProgressTime: document.querySelector("#exportProgressTime"),
  exportProgressBar: document.querySelector("#exportProgressBar"),
  cancelExportButton: document.querySelector("#cancelExportButton"),
  clearButton: document.querySelector("#clearButton"),
  toast: document.querySelector("#toast"),
  helpButton: document.querySelector("#helpButton"),
  installDialog: document.querySelector("#installDialog"),
  closeDialog: document.querySelector("#closeDialog"),
  installButton: document.querySelector("#installButton"),
  videoResultDialog: document.querySelector("#videoResultDialog"),
  closeResultDialog: document.querySelector("#closeResultDialog"),
  videoResultPreview: document.querySelector("#videoResultPreview"),
  videoResultDetails: document.querySelector("#videoResultDetails"),
  shareVideoButton: document.querySelector("#shareVideoButton"),
  downloadVideoButton: document.querySelector("#downloadVideoButton"),
  gifResultDialog: document.querySelector("#gifResultDialog"),
  closeGifResultDialog: document.querySelector("#closeGifResultDialog"),
  gifResultPreview: document.querySelector("#gifResultPreview"),
  gifResultDetails: document.querySelector("#gifResultDetails"),
  shareGifButton: document.querySelector("#shareGifButton"),
  downloadGifButton: document.querySelector("#downloadGifButton")
};

const context = elements.canvas.getContext("2d", { alpha: false });
const mediaInputs = [elements.photoInputEmpty, elements.photoInputAdd, elements.videoInputEmpty, elements.gifInputEmpty];
let toastTimer = 0;
let mediabunnyModulePromise = null;
let gifencModulePromise = null;

function getMediabunny() {
  mediabunnyModulePromise ||= import("./vendor/mediabunny-1.66.5.mjs");
  return mediabunnyModulePromise;
}

function getGifenc() {
  gifencModulePromise ||= import("./vendor/gifenc-1.0.3.mjs");
  return gifencModulePromise;
}

function makeId() {
  return crypto.randomUUID?.() || `${Date.now()}-${Math.random().toString(16).slice(2)}`;
}

function setBusy(isBusy, message = "Working…") {
  state.busy = isBusy;
  elements.shareAllButton.disabled = isBusy;
  elements.saveCurrentButton.disabled = isBusy;
  elements.clearButton.disabled = isBusy;
  elements.playPauseButton.disabled = isBusy;
  elements.videoSeek.disabled = isBusy;
  mediaInputs.forEach((input) => { input.disabled = isBusy; });
  elements.formatOptions.querySelectorAll("button").forEach((button) => { button.disabled = isBusy; });
  elements.backdropOptions.querySelectorAll("button").forEach((button) => { button.disabled = isBusy; });
  elements.gifControls.querySelectorAll("button, input").forEach((control) => { control.disabled = isBusy; });
  elements.shadeRange.disabled = isBusy;
  elements.videoBlurControls.querySelectorAll("button, input, select").forEach(control => { control.disabled = isBusy; });
  if (isBusy) {
    showToast(message, 10000);
    elements.toast.dataset.busy = "true";
  } else if (elements.toast.dataset.busy === "true") {
    window.clearTimeout(toastTimer);
    elements.toast.classList.remove("visible");
    delete elements.toast.dataset.busy;
  }
}

function showToast(message, duration = 2400) {
  window.clearTimeout(toastTimer);
  delete elements.toast.dataset.busy;
  elements.toast.textContent = message;
  elements.toast.classList.add("visible");
  toastTimer = window.setTimeout(() => elements.toast.classList.remove("visible"), duration);
}

function selectOption(container, selector, selectedValue, dataName) {
  container.querySelectorAll(selector).forEach((button) => {
    const selected = button.dataset[dataName] === selectedValue;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-checked", String(selected));
  });
}

function updateLayout() {
  state.mode = state.video ? state.videoPurpose : state.photos.length ? "photo" : null;
  const hasMedia = state.mode !== null;
  const videoMode = state.mode === "video";
  const gifMode = state.mode === "gif";
  const movingMediaMode = videoMode || gifMode;
  elements.emptyState.hidden = hasMedia;
  elements.workspace.hidden = !hasMedia;
  elements.thumbnails.hidden = movingMediaMode;
  elements.videoControls.hidden = !movingMediaMode;
  elements.videoHint.hidden = !videoMode;
  elements.videoIssue.hidden = true;
  syncBackdropControls();
  elements.gifHint.hidden = !gifMode;
  elements.gifControls.hidden = !gifMode;
  elements.saveCurrentButton.hidden = movingMediaMode;
  elements.actionStack.classList.toggle("single", movingMediaMode);
  elements.shareAllLabel.textContent = gifMode
    ? "Create GIF"
    : videoMode
    ? "Create Vertical Video"
    : state.photos.length === 1
      ? "Share Post"
      : `Share All ${state.photos.length} Posts`;
  elements.saveCurrentLabel.textContent = "Save Current";
  elements.clearButton.textContent = "Start over";
  if (movingMediaMode) syncVideoControls();
}

function waitForVideoReady(video, readyState = 1, timeoutMs = 20000) {
  if (video.readyState >= readyState) return Promise.resolve();
  const eventNames = readyState >= 2
    ? ["loadeddata", "canplay", "canplaythrough"]
    : ["loadedmetadata", "durationchange"];
  return new Promise((resolve, reject) => {
    let timeout = 0;
    const onReady = () => {
      if (video.readyState < readyState) return;
      cleanup();
      resolve();
    };
    const onError = () => {
      cleanup();
      reject(new Error("This browser couldn’t open the video" + (video.error ? " (media error " + video.error.code + ")" : "") + "."));
    };
    const onTimeout = () => {
      cleanup();
      reject(new Error("The video took too long to open. Make sure it is downloaded to your iPhone, then try again."));
    };
    const cleanup = () => {
      window.clearTimeout(timeout);
      eventNames.forEach((eventName) => video.removeEventListener(eventName, onReady));
      video.removeEventListener("error", onError);
    };
    eventNames.forEach((eventName) => video.addEventListener(eventName, onReady));
    video.addEventListener("error", onError, { once: true });
    timeout = window.setTimeout(onTimeout, timeoutMs);
    onReady();
  });
}

async function decodePhoto(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  try {
    await image.decode();
    return { id: makeId(), kind: "photo", file, url, image };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function decodeVideo(file, purpose) {
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.className = "source-video";
  video.src = url;
  video.preload = "auto";
  video.playsInline = true;
  video.muted = true;
  video.defaultMuted = true;
  video.setAttribute("playsinline", "");
  video.setAttribute("muted", "");
  document.body.append(video);
  video.load();
  try {
    await waitForVideoReady(video, 1);
    if (!Number.isFinite(video.duration) || video.duration <= 0) throw new Error("This video has an unreadable duration.");
    const warmupPlayback = video.play().catch(() => null);
    await waitForVideoReady(video, 2, 30000);
    video.pause();
    await warmupPlayback;
    if (!video.videoWidth || !video.videoHeight) {
      throw new Error("This browser couldn’t decode a picture. Try a copy in H.264 with the original frame timing.");
    }
    video.currentTime = 0;
    video.muted = false;
    video.defaultMuted = false;
    video.removeAttribute("muted");
    const item = { id: makeId(), kind: "video", file, url, video, duration: video.duration };
    wireVideoPreview(item);
    return item;
  } catch (error) {
    video.pause();
    video.remove();
    video.removeAttribute("src");
    video.load();
    URL.revokeObjectURL(url);
    if (purpose === "video") {
      const jpeg = await openJpegPreview(file);
      if (jpeg) return { id: makeId(), kind: "video", file, video, jpeg, duration: jpeg.duration };
    }
    throw error;
  }
}

function isLikelyVideoFile(file) {
  if (!file) return false;
  if ((file.type || "").toLowerCase().startsWith("video/")) return true;
  return /\.(mov|mp4|m4v|webm)$/i.test(file.name || "");
}

async function addPhotoFiles(fileList) {
  const imageFiles = Array.from(fileList).filter((file) => file.type.startsWith("image/"));
  if (!imageFiles.length) return;
  const available = Math.max(0, MAX_PHOTOS - state.photos.length);
  if (!available) {
    showToast(`FramePost supports up to ${MAX_PHOTOS} photos at a time.`);
    return;
  }

  setBusy(true, `Loading ${Math.min(available, imageFiles.length)} photo${imageFiles.length === 1 ? "" : "s"}…`);
  const results = await Promise.allSettled(imageFiles.slice(0, available).map(decodePhoto));
  const loaded = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  state.photos.push(...loaded);
  if (state.photos.length === loaded.length) state.selectedIndex = 0;
  mediaInputs.forEach((input) => { input.value = ""; });
  setBusy(false);
  updateLayout();
  buildThumbnails();
  schedulePreview();

  const failures = results.length - loaded.length;
  if (failures) showToast(`${failures} photo${failures === 1 ? "" : "s"} couldn’t be opened.`);
}

function syncGifControls() {
  const duration = state.video?.video?.duration || 1;
  const start = Math.max(0, Math.min(state.gifStart, Math.max(0, duration - 0.5)));
  const end = Math.max(start + 0.5, Math.min(state.gifEnd, duration, start + MAX_GIF_SECONDS));
  state.gifStart = start;
  state.gifEnd = end;
  elements.gifStartRange.max = String(Math.max(0, duration - 0.5));
  elements.gifEndRange.max = String(duration);
  elements.gifStartRange.value = String(start);
  elements.gifEndRange.value = String(end);
  elements.gifStartValue.value = `${start.toFixed(1)}s`;
  elements.gifEndValue.value = `${end.toFixed(1)}s`;
  elements.gifDurationLabel.textContent = `${(end - start).toFixed(1)} sec`;
}

async function loadVideoFile(fileList, purpose = "video") {
  const candidates = Array.from(fileList || []);
  const file = candidates.find(isLikelyVideoFile) || candidates[0];
  if (!file) {
    showToast("Choose a video from Photos or Files.", 4200);
    return;
  }
  setBusy(true, "Opening video…");
  elements.videoIssue.hidden = true;
  try {
    const nextVideo = await decodeVideo(file, purpose);
    cleanupVideo(state.video);
    state.video = nextVideo;
    state.videoPurpose = purpose;
    state.format = purpose === "gif" ? "square" : "story";
    state.backdrop = "fill";
    if (purpose === "gif") {
      state.gifStart = 0;
      state.gifEnd = Math.min(state.video.video.duration, 6, MAX_GIF_SECONDS);
      syncGifControls();
    }
    selectOption(elements.formatOptions, ".segment", state.format, "format");
    selectOption(elements.backdropOptions, ".backdrop-option", state.backdrop, "backdrop");
    mediaInputs.forEach((input) => { input.value = ""; });
    updateLayout();
    schedulePreview();
  } catch (error) {
    const info = { stage: "Open video", error: videoErrorText(error) };
    let input;
    try {
      const { Input, ALL_FORMATS, BlobSource } = await getMediabunny();
      input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
      info.video = await describeTrack(await input.getPrimaryVideoTrack());
      info.audio = await describeTrack(await input.getPrimaryAudioTrack());
    } catch (probeError) {
      info.trackError = videoErrorText(probeError);
    } finally {
      input?.dispose();
    }
    showVideoError({ file }, error, [info]);
  } finally {
    elements.videoInputEmpty.value = "";
    elements.gifInputEmpty.value = "";
    setBusy(false);
  }
}

function buildThumbnails() {
  elements.thumbnails.replaceChildren();
  state.photos.forEach((photo, index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `thumb${index === state.selectedIndex ? " active" : ""}`;
    button.setAttribute("aria-label", `Show photo ${index + 1}`);
    button.innerHTML = `<img src="${photo.url}" alt=""><span class="thumb-number">${index + 1}</span>`;
    button.addEventListener("click", () => {
      state.selectedIndex = index;
      buildThumbnails();
      schedulePreview();
    });
    elements.thumbnails.append(button);
  });

  const addButton = document.createElement("button");
  addButton.type = "button";
  addButton.className = "thumb add-thumb";
  addButton.setAttribute("aria-label", "Add more photos");
  addButton.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14"></path></svg>`;
  addButton.addEventListener("click", () => elements.photoInputAdd.click());
  elements.thumbnails.append(addButton);
}

function getSourceDimensions(source) {
  return {
    width: source.displayWidth || source.videoWidth || source.naturalWidth || source.width,
    height: source.displayHeight || source.videoHeight || source.naturalHeight || source.height
  };
}

function getCoverRect(source, width, height, overscan = 0) {
  const size = getSourceDimensions(source);
  const targetWidth = width + overscan * 2;
  const targetHeight = height + overscan * 2;
  const scale = Math.max(targetWidth / size.width, targetHeight / size.height);
  const drawWidth = size.width * scale;
  const drawHeight = size.height * scale;
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight };
}

function getFitRect(source, width, height) {
  const size = getSourceDimensions(source);
  const scale = Math.min(width / size.width, height / size.height);
  const drawWidth = size.width * scale;
  const drawHeight = size.height * scale;
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight };
}

function backdropBuffer(canvas, width, height, readPixels = false) {
  const buffer = canvas._framePostBlurBuffer ||= document.createElement("canvas");
  if (buffer.width !== width || buffer.height !== height) {
    buffer.width = width;
    buffer.height = height;
  }
  const ctx = buffer.getContext("2d", { alpha: false, willReadFrequently: readPixels });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  return ctx;
}

// A property check alone misses browsers which accept filter but ignore it.
let nativeBlur;
function supportsCanvasBlur() {
  if (nativeBlur !== undefined) return nativeBlur;
  nativeBlur = false;
  try {
    const probe = document.createElement("canvas");
    probe.width = probe.height = 9;
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    if (!("filter" in ctx)) return false;
    ctx.filter = "blur(1px)";
    ctx.fillRect(3, 3, 3, 3);
    nativeBlur = ctx.getImageData(2, 4, 1, 1).data[3] > 0;
  } catch { /* Fall back to the separable blur. */ }
  return nativeBlur;
}

// Sliding windows keep the cost independent of radius. Transpose while writing
// so a second identical pass processes the columns with contiguous reads.
function blurRows(src, dest, width, height, radius) {
  const weight = 1 / (2 * radius + 1);
  for (let y = 0; y < height; y++) {
    const row = y * width * 4;
    let r = src[row] * (radius + 1);
    let g = src[row + 1] * (radius + 1);
    let b = src[row + 2] * (radius + 1);
    for (let i = row + 4; i <= row + radius * 4; i += 4) {
      r += src[i]; g += src[i + 1]; b += src[i + 2];
    }
    for (let x = 0, out = y * 4; x < width; x++, out += height * 4) {
      dest[out] = r * weight;
      dest[out + 1] = g * weight;
      dest[out + 2] = b * weight;
      const add = row + Math.min(width - 1, x + radius + 1) * 4;
      const sub = row + Math.max(0, x - radius) * 4;
      r += src[add] - src[sub];
      g += src[add + 1] - src[sub + 1];
      b += src[add + 2] - src[sub + 2];
    }
  }
}

function portableBlur(ctx, sigma) {
  const canvas = ctx.canvas;
  const { width, height } = canvas;
  const pixels = ctx.getImageData(0, 0, width, height);
  if (canvas._blurScratch?.length !== pixels.data.length) {
    canvas._blurScratch = new Uint8ClampedArray(pixels.data.length);
  }
  // Three box blurs approximate a Gaussian. Each box has variance r(r+1)/3.
  const fine = Math.sqrt(sigma * sigma + 0.25) - 0.5;
  for (let pass = 0; pass < 3; pass++) {
    const radius = Math.min(width - 1, height - 1, Math.round(fine + (pass - 1) / 3));
    if (!radius) continue;
    blurRows(pixels.data, canvas._blurScratch, width, height, radius);
    blurRows(canvas._blurScratch, pixels.data, height, width, radius);
  }
  ctx.putImageData(pixels, 0, 0);
}

// Blend shifted copies into a running weighted average. Padding keeps the
// uncovered edges outside the visible crop. No full-frame pixel readbacks.
function gaussianAxis(source, target, sigma, horizontal) {
  target.save();
  try {
    target.drawImage(source, 0, 0);
    let sum = 1;
    for (let d = 1; d <= Math.ceil(3 * sigma); d++) {
      const weight = Math.exp(-0.5 * (d / sigma) ** 2);
      for (let offset = -d; offset <= d; offset += 2 * d) {
        sum += weight;
        target.globalAlpha = weight / sum;
        target.drawImage(source, horizontal ? offset : 0, horizontal ? 0 : offset);
      }
    }
  } finally { target.restore(); }
}

function iphoneBlur(buffer, sigma) {
  const base = buffer.canvas;
  const levels = base._levels ||= [];
  let used = 0;
  function level(width, height) {
    const canvas = levels[used++] ||= document.createElement("canvas");
    if (canvas.width !== width) canvas.width = width;
    if (canvas.height !== height) canvas.height = height;
    const ctx = canvas.getContext("2d", { alpha: false });
    ctx.imageSmoothingEnabled = true;
    return ctx;
  }

  // Sample at half output resolution first, then low-pass in 2x steps.
  // The small final level keeps the Gaussian kernel under ten pixels per side.
  let current = buffer;
  while (sigma * current.canvas.width / base.width > 3) {
    const { width, height } = current.canvas;
    const next = level(Math.ceil(width / 2), Math.ceil(height / 2));
    next.drawImage(current.canvas, 0, 0, next.canvas.width, next.canvas.height);
    current = next;
  }
  const { width, height } = current.canvas;
  const scratch = level(width, height);
  while (levels.length > used) {
    const extra = levels.pop();
    extra.width = extra.height = 0;
  }
  gaussianAxis(current.canvas, scratch, sigma * width / base.width, true);
  gaussianAxis(scratch.canvas, current, sigma * height / base.height, false);
  return current.canvas;
}

function drawVideoBlur(ctx, source, draw, strength, mode) {
  const { width, height } = ctx.canvas;
  const sigma = width * (0.005 + 0.0005 * strength);
  // Render beyond every edge so the filter never mixes in transparent black.
  const pad = Math.ceil(3 * sigma);
  const optimized = mode === "iphone";
  const native = !optimized && supportsCanvasBlur();
  // Native filtering works at the final resolution. The pixel fallback samples
  // at half size, still several pixels per blur radius even at minimum strength.
  const scale = native ? 1 : 0.5;
  const buffer = backdropBuffer(ctx.canvas, Math.ceil((width + 2 * pad) * scale),
    Math.ceil((height + 2 * pad) * scale), !native && !optimized);
  const cover = getCoverRect(source, buffer.canvas.width, buffer.canvas.height);
  draw(buffer, cover.x, cover.y, cover.width, cover.height);
  ctx.save();
  try {
    let blurred = buffer.canvas;
    if (optimized) blurred = iphoneBlur(buffer, sigma * scale);
    else if (native) ctx.filter = `blur(${sigma}px)`;
    else portableBlur(buffer, sigma * scale);
    ctx.drawImage(blurred, -pad, -pad, width + 2 * pad, height + 2 * pad);
  } finally {
    ctx.restore();
  }
}

function drawBlurredBackdrop(ctx, source, draw, settings) {
  const { width, height } = ctx.canvas;
  if (settings.mode === "video" && settings.blurMode !== "classic") {
    try {
      drawVideoBlur(ctx, source, draw, settings.videoBlur.strength, settings.blurMode);
    } catch (error) {
      if (ctx.canvas !== elements.canvas) throw error;
      clearBlurBuffers(ctx.canvas);
      if (settings.blurMode === "enhanced") {
        state.blurMode = "iphone";
        syncBackdropControls();
        showToast("Switched to iPhone optimized blur.");
        return drawBlurredBackdrop(ctx, source, draw, state);
      }
      ctx.clearRect(0, 0, width, height);
      showToast("Can’t preview this blur. Export will still use your selection.");
    }
  } else {
    // Original v19 renderer. No readback, pixel scratch arrays or large buffers.
    const w = Math.min(180, width);
    const h = Math.max(1, Math.round(w * height / width));
    const buffer = backdropBuffer(ctx.canvas, w, h);
    const cover = getCoverRect(source, w, h, 4);
    buffer.clearRect(0, 0, w, h);
    draw(buffer, cover.x, cover.y, cover.width, cover.height);
    const bleed = Math.max(14, Math.round(width * 0.035));
    ctx.save();
    if ("filter" in ctx) ctx.filter = `blur(${Math.max(10, Math.round(width * 0.016))}px)`;
    ctx.drawImage(buffer.canvas, -bleed, -bleed, width + bleed * 2, height + bleed * 2);
    ctx.restore();
  }
  const shade = settings.mode === "video" ? settings.videoBlur.shade : settings.shade;
  ctx.fillStyle = `rgba(0, 0, 0, ${shade})`;
  ctx.fillRect(0, 0, width, height);
}

function getPreviewSize(format) {
  const width = Math.min(540, format.width);
  return { width, height: Math.round(width * format.height / format.width) };
}

function renderItem(item, targetCanvas = elements.canvas, fullSize = false, settings = state) {
  const format = FORMATS[settings.format];
  const output = fullSize ? format : getPreviewSize(format);
  if (item.jpeg) return renderJpeg(item.jpeg.bitmap, item.jpeg, targetCanvas, output, settings);
  const source = item.kind === "photo" ? item.image : item.video;
  if (!source || (item.kind === "video" && source.readyState < 2)) return targetCanvas;
  return renderFrame(source, targetCanvas, output, settings,
    (ctx, x, y, w, h) => ctx.drawImage(source, x, y, w, h));
}

function renderVideoSample(sample, targetCanvas, settings, outputSize = null) {
  return renderFrame(sample, targetCanvas, outputSize || FORMATS[settings.format], settings,
    (ctx, x, y, w, h) => sample.draw(ctx, x, y, w, h));
}

// Keep the DOM preview and decoded export frames aligned.
function renderFrame(source, targetCanvas, output, settings, draw) {
  if (targetCanvas.width !== output.width || targetCanvas.height !== output.height) {
    targetCanvas.width = output.width;
    targetCanvas.height = output.height;
  }
  const ctx = targetCanvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (settings.backdrop === "fill") {
    const cover = getCoverRect(source, output.width, output.height);
    draw(ctx, cover.x, cover.y, cover.width, cover.height);
    return targetCanvas;
  }

  if (settings.backdrop === "blur") {
    drawBlurredBackdrop(ctx, source, draw, settings);
  } else {
    ctx.fillStyle = settings.backdrop === "white" ? "#ffffff" : "#000000";
    ctx.fillRect(0, 0, output.width, output.height);
  }

  const fit = getFitRect(source, output.width, output.height);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = Math.max(10, output.width * 0.022);
  ctx.shadowOffsetY = Math.max(4, output.width * 0.009);
  draw(ctx, fit.x, fit.y, fit.width, fit.height);
  ctx.restore();
  return targetCanvas;
}

function currentItem() {
  return state.mode === "video" || state.mode === "gif" ? state.video : state.photos[state.selectedIndex];
}

function schedulePreview() {
  cancelAnimationFrame(state.renderRequest);
  state.renderRequest = requestAnimationFrame(() => {
    const item = currentItem();
    if (!item) return;
    renderItem(item);
    const format = FORMATS[state.format];
    elements.count.textContent = state.mode === "video" || state.mode === "gif"
      ? `${format.label} ${state.mode === "gif" ? "GIF" : "VIDEO"}`
      : `${state.selectedIndex + 1} / ${state.photos.length}`;
    const outputSize = state.mode === "gif" ? getGifOutputSize() : format;
    elements.pixelSize.textContent = `${outputSize.width} × ${outputSize.height}`;
    if (state.mode === "video" || state.mode === "gif") syncVideoControls();
  });
}

function formatTime(seconds) {
  const safeSeconds = Number.isFinite(seconds) ? Math.max(0, seconds) : 0;
  const minutes = Math.floor(safeSeconds / 60);
  const remainder = Math.floor(safeSeconds % 60);
  return `${minutes}:${String(remainder).padStart(2, "0")}`;
}

function syncVideoControls() {
  const video = state.video?.video;
  if (!video) return;
  const jpeg = state.video.jpeg;
  elements.playPauseButton.hidden = !!jpeg;
  elements.videoControls.classList.toggle("jpeg-preview", !!jpeg);
  if (jpeg) {
    elements.videoSeek.max = String(jpeg.duration);
    elements.videoSeek.value = String(jpeg.time);
    elements.videoTime.value = `${formatTime(jpeg.time)} / ${formatTime(jpeg.duration)}`;
    return;
  }
  const duration = Number.isFinite(video.duration) ? video.duration : 0;
  elements.videoSeek.max = String(duration || 1);
  elements.videoSeek.value = String(Math.min(video.currentTime || 0, duration || 1));
  elements.videoTime.value = `${formatTime(video.currentTime)} / ${formatTime(duration)}`;
  const playing = !video.paused && !video.ended;
  elements.playPauseButton.classList.toggle("playing", playing);
  elements.playPauseButton.setAttribute("aria-label", playing ? "Pause video" : "Play video");
}

function startPreviewPlaybackLoop(item) {
  const token = ++state.previewPlaybackToken;
  const paint = () => {
    if (token !== state.previewPlaybackToken || item !== state.video || item.video.paused || item.video.ended || state.busy) return;
    if (state.mode === "gif" && item.video.currentTime >= state.gifEnd) item.video.currentTime = state.gifStart;
    // requestVideoFrameCallback already runs when a decoded frame is ready.
    // Sending it through schedulePreview() added a second animation-frame wait;
    // on fast videos, the next callback could cancel that pending paint.
    renderItem(item);
    syncVideoControls();
    if (typeof item.video.requestVideoFrameCallback === "function") {
      item.video.requestVideoFrameCallback(paint);
    } else {
      requestAnimationFrame(paint);
    }
  };
  paint();
}

function wireVideoPreview(item) {
  item.video.addEventListener("play", () => {
    syncVideoControls();
    startPreviewPlaybackLoop(item);
  });
  item.video.addEventListener("pause", syncVideoControls);
  item.video.addEventListener("ended", () => {
    syncVideoControls();
    schedulePreview();
  });
  item.video.addEventListener("timeupdate", syncVideoControls);
  item.video.addEventListener("seeked", () => {
    if (!state.busy) schedulePreview();
  });
}

async function toggleVideoPlayback() {
  const item = state.video;
  if (!item || state.busy) return;
  if (!item.video.paused && !item.video.ended) {
    item.video.pause();
    return;
  }
  if (state.mode === "gif" && (item.video.currentTime < state.gifStart || item.video.currentTime >= state.gifEnd)) item.video.currentTime = state.gifStart;
  else if (item.video.ended) item.video.currentTime = 0;
  try {
    await item.video.play();
  } catch (error) {
    showToast("Tap play again to preview the video.");
  }
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("JPEG export failed.")), "image/jpeg", 0.94);
  });
}

async function makePhotoOutput(photo, index) {
  const exportCanvas = document.createElement("canvas");
  renderItem(photo, exportCanvas, true);
  const blob = await canvasToBlob(exportCanvas);
  const name = `framepost-${String(index + 1).padStart(2, "0")}-${FORMATS[state.format].label}.jpg`;
  return new File([blob], name, { type: "image/jpeg", lastModified: Date.now() });
}

function downloadFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}

async function shareFiles(files, title = "FramePost exports", text = "Social-ready media from FramePost") {
  if (navigator.share && navigator.canShare?.({ files })) {
    await navigator.share({ files, title, text });
    return true;
  }
  return false;
}

async function exportCurrentPhoto() {
  const photo = state.photos[state.selectedIndex];
  if (!photo || state.busy) return;
  setBusy(true, "Rendering full-size post…");
  try {
    const file = await makePhotoOutput(photo, state.selectedIndex);
    if (!(await shareFiles([file], "FramePost photo", "Instagram-ready photo from FramePost"))) {
      downloadFile(file);
      showToast("Saved to your Downloads.");
    }
  } catch (error) {
    if (error?.name !== "AbortError") showToast(error?.message || "Couldn’t export this photo.");
  } finally {
    setBusy(false);
  }
}

async function exportAllPhotos() {
  if (!state.photos.length || state.busy) return;
  setBusy(true, `Rendering ${state.photos.length} posts…`);
  try {
    const files = [];
    for (let index = 0; index < state.photos.length; index += 1) {
      files.push(await makePhotoOutput(state.photos[index], index));
    }
    if (!(await shareFiles(files, "FramePost photos", "Instagram-ready photos from FramePost"))) {
      files.forEach((file, index) => window.setTimeout(() => downloadFile(file), index * 280));
      showToast(`Downloading ${files.length} posts…`, 3000);
    }
  } catch (error) {
    if (error?.name !== "AbortError") showToast(error?.message || "Couldn’t export the photos.");
  } finally {
    setBusy(false);
  }
}


function videoBitrate(frameRate, settings) {
  if (settings.blurMode === "enhanced") return frameRate >= 50 ? 22_000_000 : 14_000_000;
  return frameRate >= 50 ? 12_000_000 : 8_000_000;
}

function videoSettings() {
  return { mode: "video", format: state.format, backdrop: state.backdrop, videoBlur: { ...state.videoBlur },
    blurMode: state.backdrop === "blur" ? state.blurMode : null };
}

function canEncodeFrames() { return !!(window.VideoEncoder && window.VideoDecoder); }

function clearBlurBuffers(canvas) {
  const buffer = canvas._framePostBlurBuffer;
  if (buffer) {
    buffer._blurScratch = null;
    for (const level of buffer._levels || []) level.width = level.height = 0;
    buffer.width = buffer.height = 0;
    canvas._framePostBlurBuffer = null;
  }
}

function releaseVideoCanvas(canvas) {
  clearBlurBuffers(canvas);
  canvas.width = canvas.height = 0;
}


function abortError() {
  try {
    return new DOMException("Video export canceled.", "AbortError");
  } catch (error) {
    const fallback = new Error("Video export canceled.");
    fallback.name = "AbortError";
    return fallback;
  }
}


function progressVideo(label, ratio) {
  const bounded = Math.min(1, Math.max(0, ratio));
  elements.exportProgressLabel.textContent = label;
  elements.exportProgressBar.value = bounded;
  elements.exportProgressTime.textContent = Math.round(bounded * 100) + "%";
}

// Use presentation order, including B-frames. Never infer the number of
// frames from duration times nominal FPS, particularly for screen recordings.
async function readFrameTimeline(track) {
  const { EncodedPacketSink } = await getMediabunny();
  const sink = new EncodedPacketSink(track);
  const frames = [];
  for await (const packet of sink.packets(undefined, undefined, { metadataOnly: true })) {
    if (state.cancelExport) throw abortError();
    frames.push({ time: packet.timestamp, duration: packet.duration });
  }
  frames.sort((a, b) => a.time - b.time);
  if (!frames.length) throw new Error("No video frames found.");
  for (let i = 0; i < frames.length; i++) {
    if (!Number.isFinite(frames[i].time) || (i && frames[i].time <= frames[i - 1].time)) {
      throw new Error("The source has missing or duplicate frame timestamps.");
    }
  }
  return frames;
}

function verifyFrame(frames, index, time, tolerance = 0.00001) {
  if (index >= frames.length) throw new Error("Unexpected extra frame " + (index + 1) + ".");
  const expected = frames[index].time;
  // Never accept a neighboring frame, even if the container clock is coarse.
  const gap = Math.min(expected - (frames[index - 1]?.time ?? -Infinity),
    (frames[index + 1]?.time ?? Infinity) - expected);
  if (!Number.isFinite(time) || Math.abs(time - expected) > Math.min(tolerance, gap / 3)) {
    throw new Error(`Frame ${index + 1} of ${frames.length} expected at ${expected.toFixed(6)}s, got ${time.toFixed(6)}s. Export stopped.`);
  }
}

function verifyCount(frames, count) {
  if (count !== frames.length) throw new Error(`Only ${count} of ${frames.length} frames verified. Export stopped.`);
}

async function describeTrack(track) {
  if (!track) return "none";
  const tag = await track.getInternalCodecId();
  if (track.isVideoTrack() && await isJpegTrack(track)) return "Motion JPEG / " + tag;
  const codec = await track.getCodec();
  return [codec || "unknown", typeof tag === "string" ? tag.slice(0, 32) : ""].filter(Boolean).join(" / ");
}

// QuickTime's "jpeg" entry contains one independent JPEG per video sample.
// Use the packet timestamp from the MOV table. A paused player can report
// the requested seek time instead of the timestamp of the displayed image.
async function isJpegTrack(track) {
  return track && String(await track.getInternalCodecId()).toLowerCase() === "jpeg";
}

async function jpegReader(track) {
  const { EncodedPacketSink } = await getMediabunny();
  return {
    sink: new EncodedPacketSink(track),
    width: await track.getDisplayWidth(), height: await track.getDisplayHeight(),
    codedWidth: await track.getCodedWidth(), codedHeight: await track.getCodedHeight(),
    rotation: await track.getRotation(), flip: await track.getFlip()
  };
}

async function decodeJpegPacket(packet, jpeg) {
  if (!packet?.data?.length) throw new Error("Missing Motion JPEG data.");
  const blob = new Blob([packet.data], { type: "image/jpeg" });
  const bitmap = await createImageBitmap(blob);
  if (bitmap.width !== jpeg.codedWidth || bitmap.height !== jpeg.codedHeight) {
    bitmap.close();
    throw new Error("JPEG dimensions don’t match the video track.");
  }
  return bitmap;
}

function renderJpeg(bitmap, jpeg, canvas, size, settings) {
  const swap = jpeg.rotation % 180 !== 0;
  return renderFrame(jpeg, canvas, size, settings, (ctx, x, y, w, h) => {
    ctx.save();
    try {
      ctx.translate(x + w / 2, y + h / 2);
      if (jpeg.flip) ctx.scale(-1, 1);
      ctx.rotate(jpeg.rotation * Math.PI / 180);
      const width = swap ? h : w, height = swap ? w : h;
      ctx.drawImage(bitmap, -width / 2, -height / 2, width, height);
    } finally { ctx.restore(); }
  });
}

// Keep native playback when available. Otherwise let the user scrub the
// JPEG track directly, even when the native player only recognizes audio.
async function openJpegPreview(file) {
  const { ALL_FORMATS, BlobSource, Input } = await getMediabunny();
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(file) });
  let keep = false;
  try {
    const track = await input.getPrimaryVideoTrack();
    if (!(await isJpegTrack(track))) return null;
    const jpeg = await jpegReader(track);
    const duration = await track.computeDuration();
    const bitmap = await decodeJpegPacket(await jpeg.sink.getFirstPacket(), jpeg);
    keep = true;
    return { ...jpeg, bitmap, input, duration, time: 0 };
  } finally {
    if (!keep) input.dispose();
  }
}

async function seekJpegPreview(jpeg, time) {
  jpeg.time = time;
  syncVideoControls();
  if (jpeg.seeking) return;
  jpeg.seeking = true;
  try {
    // Coalesce rapid scrubbing so only one image decode is pending.
    while (state.video?.jpeg === jpeg) {
      const requested = jpeg.time;
      const packet = await jpeg.sink.getPacket(Math.min(requested, jpeg.duration - 0.000001));
      const bitmap = await decodeJpegPacket(packet, jpeg);
      if (state.video?.jpeg === jpeg && requested === jpeg.time) {
        jpeg.bitmap.close();
        jpeg.bitmap = bitmap;
        schedulePreview();
        return;
      }
      bitmap.close();
    }
  } catch (error) {
    if (state.video?.jpeg === jpeg) showToast(videoErrorText(error));
  } finally { jpeg.seeking = false; }
}

// Some MOV tracks play in the native player but lack a WebCodecs decoder.
// Seek while paused and inspect the actual decoded frame, never currentTime
// alone. A slow seek only delays the export. A wrong timestamp stops it.
function seekPausedVideo(video, time) {
  return new Promise((resolve, reject) => {
    const finish = error => {
      clearTimeout(timer);
      clearInterval(cancel);
      video.removeEventListener("seeked", ready);
      video.removeEventListener("error", failed);
      if (error) reject(error);
      else resolve();
    };
    const ready = () => finish();
    const failed = () => finish(new Error("The player couldn’t seek to the requested frame."));
    const timer = setTimeout(failed, 15000);
    const cancel = setInterval(() => { if (state.cancelExport) finish(abortError()); }, 100);
    video.addEventListener("seeked", ready);
    video.addEventListener("error", failed);
    try { video.currentTime = time; } catch (error) { finish(error); }
  });
}

async function exportCanvasFrames(item, input, output, canvas, settings, frames, quality, info, jpeg) {
  const { CanvasSource, Conversion } = await getMediabunny();
  const video = item.video;
  const originalTime = video.currentTime;
  const size = FORMATS[settings.format];
  canvas.width = size.width;
  canvas.height = size.height;
  const source = new CanvasSource(canvas, { codec: "avc", quality, keyFrameInterval: 2 });
  output.addVideoTrack(source);
  const audio = await Conversion.init({
    input, output, composable: true, tracks: "primary",
    video: { discard: true }, trim: { start: 0 }
  });
  const rejected = audio.discardedTracks.find(entry => entry.track.isAudioTrack());
  if (rejected) throw new Error("Cannot preserve the audio track (" + rejected.reason + ").");
  let stopped = false;
  const writeFrames = async () => {
    for (let i = 0; i < frames.length; i++) {
      if (stopped || state.cancelExport) throw abortError();
      const { time, duration } = frames[i];
      const span = i + 1 < frames.length ? frames[i + 1].time - time : duration || item.duration - time;
      if (time < 0 || !(span > 0)) throw new Error("Can’t verify this MOV timeline.");
      if (jpeg) {
        jpeg.packet = i ? await jpeg.sink.getNextPacket(jpeg.packet) : await jpeg.sink.getFirstPacket();
        if (!jpeg.packet) throw new Error("Missing JPEG frame " + (i + 1) + ".");
        verifyFrame(frames, i, jpeg.packet.timestamp);
        const bitmap = await decodeJpegPacket(jpeg.packet, jpeg);
        try {
          renderJpeg(bitmap, jpeg, canvas, size, settings);
        } finally { bitmap.close(); }
      } else {
        await seekPausedVideo(video, time + span / 2);
        if (stopped || state.cancelExport) throw abortError();
        const frame = new VideoFrame(video);
        try {
          verifyFrame(frames, i, frame.timestamp / 1e6, 0.0005);
          renderFrame(frame, canvas, size, settings, (ctx, x, y, w, h) => ctx.drawImage(frame, x, y, w, h));
        } finally { frame.close(); }
      }
      if (stopped || state.cancelExport) throw abortError();
      await source.add(time, span);
      info.rendered = i + 1;
      progressVideo("Reading frame " + (i + 1) + " of " + frames.length, (i + 1) / frames.length);
    }
    source.close();
  };
  video.pause();
  let tasks = [];
  try {
    await output.start();
    state.activeConversion = output;
    tasks = [writeFrames(), audio.execute()];
    await Promise.all(tasks);
    await output.finalize();
  } catch (error) {
    stopped = true;
    await Promise.allSettled([output.cancel(), audio.cancel(), ...tasks]);
    throw error;
  } finally {
    if (!jpeg) {
      video.currentTime = originalTime;
      schedulePreview();
    }
  }
}

async function makePreciseVideoOutput(item, snapshot, info) {
  const {
    ALL_FORMATS, BlobSource, BufferTarget, Conversion, Input, Mp4OutputFormat, Output, Quality
  } = await getMediabunny();
  const format = FORMATS[snapshot.format];
  const processingCanvas = document.createElement("canvas");
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(item.file) });
  try {
    info.stage = "Read tracks";
    const videoTrack = await input.getPrimaryVideoTrack();
    if (!videoTrack) throw new Error("This file doesn’t contain a video track.");
    const audioTrack = await input.getPrimaryAudioTrack();
    info.video = await describeTrack(videoTrack);
    info.audio = await describeTrack(audioTrack);
    if (!canEncodeFrames()) throw new Error("Frame-by-frame export needs a browser with VideoEncoder and VideoDecoder.");
    info.stage = "Read source timing";
    const frames = await readFrameTimeline(videoTrack);
    info.frames = frames.length;
    const metrics = await videoTrack.computeFrameRateMetrics();
    const sourceFrameRate = metrics.bestGuessFrameRate || FALLBACK_VIDEO_FRAME_RATE;
    info.fps = sourceFrameRate;
    info.bitrate = videoBitrate(sourceFrameRate, snapshot);
    info.stage = "Check codecs";
    const target = new BufferTarget();
    const output = new Output({ format: new Mp4OutputFormat({ fastStart: "in-memory" }), target });
    const quality = new Quality({ bitrate: info.bitrate });
    info.rendered = 0;
    const codec = await videoTrack.getCodec();
    if (await isJpegTrack(videoTrack)) {
      info.stage = "Motion JPEG export";
      info.decoder = "MOV JPEG packets";
      const jpeg = await jpegReader(videoTrack);
      await exportCanvasFrames(item, input, output, processingCanvas, snapshot, frames, quality, info, jpeg);
    } else if (!codec || !(await videoTrack.canDecode())) {
      info.stage = "Paused player decode";
      info.decoder = "Player / " + (codec ? "unsupported_decoder" : "unknown_source_codec");
      if (!window.VideoFrame) throw new Error("This browser can’t verify the frames of " + info.video + ".");
      await exportCanvasFrames(item, input, output, processingCanvas, snapshot, frames, quality, info);
    } else {
      info.decoder = "WebCodecs";
      const conversion = await Conversion.init({
        input, output, tracks: "primary", trim: { start: 0 },
        video: {
          codec: "avc", quality, hardwareAcceleration: "prefer-hardware", keyFrameInterval: 2,
          forceTranscode: true, processedWidth: format.width, processedHeight: format.height,
          process: sample => {
            if (state.cancelExport) throw abortError();
            verifyFrame(frames, info.rendered, sample.timestamp);
            const result = renderVideoSample(sample, processingCanvas, snapshot);
            info.rendered++;
            return result;
          }
        }
      });
      const rejected = conversion.discardedTracks.filter(e => e.track.isVideoTrack() || e.track.isAudioTrack());
      if (!conversion.isValid || rejected.length) {
        const reasons = rejected.map(e => (e.track.isVideoTrack() ? "video" : "audio") + " " + e.reason);
        throw new Error("Cannot preserve the source tracks. " + reasons.join(", "));
      }
      info.stage = "Render and encode";
      state.activeConversion = conversion;
      if (state.cancelExport) throw abortError();
      conversion.onProgress = progress => progressVideo("Matching source frames…", progress);
      await conversion.execute();
    }
    verifyCount(frames, info.rendered);
    if (!target.buffer?.byteLength) throw new Error("The encoder didn’t produce a video file.");
    const file = new File([target.buffer], `framepost-${format.label}-video.mp4`, { type: "video/mp4" });
    return { file, frameRate: sourceFrameRate, frames, hasAudio: !!audioTrack };
  } catch (error) {
    if (state.cancelExport || error?.name === "ConversionCanceledError") throw abortError();
    throw error;
  } finally {
    state.activeConversion = null;
    input.dispose();
    releaseVideoCanvas(processingCanvas);
  }
}

// Decode the completed file in presentation order. Inspect every timestamp
// and count, retaining just a thumbnail for the result dialog.
async function checkVideoFile(result, item, info) {
  const { ALL_FORMATS, BlobSource, Input, VideoSampleSink } = await getMediabunny();
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(result.file) });
  const thumb = document.createElement("canvas");
  const { frames } = result;
  try {
    info.stage = "Verify saved video";
    info.verified = 0;
    progressVideo("Checking every frame…", 0);
    const track = await input.getPrimaryVideoTrack();
    if (!track || !(await track.canDecode())) throw new Error("The exported video couldn’t be decoded.");
    if (result.hasAudio && !(await input.getPrimaryAudioTrack())) throw new Error("The exported audio is missing.");
    const tolerance = Math.min(0.0005, 1 / await track.getTimeResolution() + 0.000002);
    const format = FORMATS[state.format];
    thumb.width = 270;
    thumb.height = Math.round(270 * format.height / format.width);
    const ctx = thumb.getContext("2d", { willReadFrequently: true });
    let visible = false;
    for await (const frame of new VideoSampleSink(track).samples()) {
      try {
        if (state.cancelExport) throw abortError();
        verifyFrame(frames, info.verified, frame.timestamp, tolerance);
        if (!visible) {
          frame.draw(ctx, 0, 0, thumb.width, thumb.height);
          visible = hasPicture(ctx) !== false;
          if (visible) {
            try { result.poster = thumb.toDataURL("image/jpeg", 0.85); }
            catch { /* The thumbnail is optional. */ }
          }
        }
        info.verified++;
        if (info.verified % 15 === 0) progressVideo("Checking every frame…", info.verified / frames.length);
      } finally { frame.close(); }
    }
    verifyCount(frames, info.verified);
    if (!visible && (item.jpeg || item.video.readyState >= 2)) {
      ctx.drawImage(item.jpeg?.bitmap || item.video, 0, 0, thumb.width, thumb.height);
      if (hasPicture(ctx)) throw new Error("The exported frames look blank.");
    }
  } finally {
    input.dispose();
    releaseVideoCanvas(thumb);
  }
}

function hasPicture(ctx) {
  const { width, height } = ctx.canvas;
  let data;
  try { data = ctx.getImageData(0, 0, width, height).data; }
  catch { return null; } // A blocked canvas read is not a blank frame.
  for (let i = 0; i < data.length; i += 16) {
    if (Math.abs(data[i] - data[0]) > 12 || Math.abs(data[i + 1] - data[1]) > 12 ||
        Math.abs(data[i + 2] - data[2]) > 12) return true;
  }
  return false;
}

function videoErrorText(error) {
  const name = error?.name && error.name !== "Error" ? error.name : "";
  const message = typeof error === "string" ? error : error?.message;
  return [name, message].filter(part => part && !/^error$/i.test(part)).join(" · ") || "The browser stopped processing the video.";
}

async function makeVideoOutput(item, attempts) {
  const settings = videoSettings();
  while (true) {
    if (state.cancelExport) throw abortError();
    const info = { stage: "Initialize", blur: settings.blurMode || "off" };
    attempts.push(info);
    try {
      const result = await makePreciseVideoOutput(item, settings, info);
      if (state.cancelExport) throw abortError();
      await checkVideoFile(result, item, info);
      if (state.cancelExport) throw abortError();
      result.blurMode = settings.blurMode;
      return result;
    } catch (error) {
      if (state.cancelExport) throw abortError();
      info.error = videoErrorText(error);
      if (settings.blurMode !== "enhanced" || !["Render and encode", "Motion JPEG export", "Verify saved video"].includes(info.stage)) throw error;
      settings.blurMode = "iphone";
      progressVideo("Retrying with iPhone optimized blur…", 0);
    }
  }
}

function showVideoError(item, error, attempts) {
  const video = item.video;
  const info = attempts.at(-1);
  const message = videoErrorText(error);
  const report = [
    "FramePost v23 · " + (video ? "Video export" : "Video import"),
    navigator.userAgent,
    "Input: " + (item.file.type || "unknown MIME") + " · " + formatBytes(item.file.size),
    video && `Video: ${item.jpeg?.width || video.videoWidth}×${item.jpeg?.height || video.videoHeight} · ${item.duration.toFixed(3)}s`,
    video && `Output: ${state.format} · ${state.backdrop} · strength ${state.videoBlur.strength} · shade ${state.videoBlur.shade}`,
    ...attempts.map((attempt, i) => "Attempt " + (i + 1) + "\n" +
      Object.entries(attempt).map(([key, value]) => key + ": " + value).join("\n"))
  ].filter(Boolean).join("\n").replace(/blob:\S+/g, "[local clip]");
  document.querySelector("#videoErrorDetails").value = item.file.name ? report.replaceAll(item.file.name, "[file]") : report;
  elements.videoIssue.querySelector("strong").textContent = video ? "Video export failed" : "Video couldn’t open";
  if (video) elements.videoHint.before(elements.videoIssue);
  else elements.emptyState.after(elements.videoIssue);
  document.querySelector("#errorReport").open = false;
  elements.videoIssueText.textContent = [info?.stage, info?.video, message].filter(Boolean).join(" · ");
  elements.videoIssue.hidden = false;
  elements.videoIssue.scrollIntoView({block: "end"});
}

document.querySelector("#copyVideoError").addEventListener("click", async () => {
  const details = document.querySelector("#videoErrorDetails");
  try {
    await navigator.clipboard.writeText(details.value);
    showToast("Error details copied.");
  } catch {
    document.querySelector("#errorReport").open = true;
    details.focus();
    details.select();
    showToast("Select Copy to copy the details.");
  }
});

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function releaseVideoResult() {
  if (state.lastVideoUrl) URL.revokeObjectURL(state.lastVideoUrl);
  state.lastVideoUrl = "";
  state.lastVideoFile = null;
  elements.videoResultPreview.removeAttribute("poster");
  elements.videoResultPreview.removeAttribute("src");
  elements.videoResultPreview.load();
}

function videoSaveStatus(message) {
  elements.videoSaveStatus.textContent = message;
  elements.videoSaveStatus.hidden = !message;
}

function showVideoResult({file, frameRate, frames, blurMode, poster}) {
  releaseVideoResult();
  state.lastVideoFile = file;
  state.lastVideoUrl = URL.createObjectURL(file);
  if (poster) elements.videoResultPreview.poster = poster;
  elements.videoResultPreview.src = state.lastVideoUrl;
  elements.videoResultPreview.load();
  const label = { iphone: "iPhone optimized", classic: "Original (v19)", enhanced: "High bitrate" };
  videoSaveStatus(`${frames.length} frames verified` + (blurMode ? " · " + label[blurMode] + " blur" : ""));
  const format = FORMATS[state.format];
  const container = file.type.includes("webm") ? "WebM" : "MP4";
  const roundedFrameRate = Math.round(frameRate * 100) / 100;
  elements.videoResultDetails.textContent = `${format.width} × ${format.height} · ${roundedFrameRate} FPS · Source matched · ${container} · ${formatBytes(file.size)}`;
  elements.videoResultDialog.showModal();
}

async function exportVideo() {
  if (!state.video || state.busy) return;
  if (state.video.duration > MAX_VIDEO_SECONDS) {
    showToast(`This video is ${formatTime(state.video.duration)}. Trim it to 5:00 or shorter before exporting.`, 7000);
    return;
  }
  state.video.video.pause();
  state.cancelExport = false;
  elements.videoIssue.hidden = true;
  releaseVideoResult();
  setBusy(true, "Preparing video export…");
  elements.exportProgress.hidden = false;
  elements.exportProgressBar.value = 0;
  elements.exportProgressTime.textContent = "0%";
  elements.exportProgressLabel.textContent = "Creating video…";
  const attempts = [];
  try {
    const result = await makeVideoOutput(state.video, attempts);
    showVideoResult(result);
  } catch (error) {
    if (state.cancelExport) {
      showToast("Video export canceled.");
    } else {
      showVideoError(state.video, error, attempts);
    }
  } finally {
    elements.exportProgress.hidden = true;
    state.cancelExport = false;
    setBusy(false);
  }
}

function getGifOutputSize() {
  const format = FORMATS[state.format];
  const width = state.gifWidth;
  return { width, height: Math.max(1, Math.round(width * format.height / format.width)) };
}

async function makeGifOutput(item) {
  const [{ ALL_FORMATS, BlobSource, Input, VideoSampleSink }, { GIFEncoder, quantize, applyPalette }] = await Promise.all([
    getMediabunny(),
    getGifenc()
  ]);
  const snapshot = {
    format: state.format,
    backdrop: state.backdrop,
    shade: state.shade,
    start: state.gifStart,
    end: state.gifEnd,
    fps: state.gifFps,
    size: getGifOutputSize()
  };
  const duration = snapshot.end - snapshot.start;
  const frameCount = Math.max(1, Math.ceil(duration * snapshot.fps));
  const timestamps = Array.from({ length: frameCount }, (_, index) => snapshot.start + Math.min(duration - 0.001, index / snapshot.fps));
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(item.file) });
  const track = await input.getPrimaryVideoTrack();
  if (!track) {
    input.dispose();
    throw new Error("This file doesn’t contain a video track.");
  }
  const firstTimestamp = await track.getFirstTimestamp();
  const sink = new VideoSampleSink(track, { hardwareAcceleration: "prefer-hardware" });
  const gif = GIFEncoder();
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d", { alpha: false, willReadFrequently: true });
  let index = 0;
  try {
    for await (const sample of sink.samplesAtTimestamps(timestamps.map((time) => firstTimestamp + time))) {
      if (state.cancelExport) throw abortError();
      if (!sample) throw new Error("A GIF frame couldn’t be decoded.");
      try {
        renderVideoSample(sample, canvas, snapshot, snapshot.size);
        const rgba = ctx.getImageData(0, 0, snapshot.size.width, snapshot.size.height).data;
        const palette = quantize(rgba, 256, { format: "rgb565" });
        const indexed = applyPalette(rgba, palette, "rgb565");
        gif.writeFrame(indexed, snapshot.size.width, snapshot.size.height, {
          palette,
          delay: Math.round(1000 / snapshot.fps),
          repeat: 0
        });
      } finally {
        sample.close();
      }
      index += 1;
      const ratio = index / frameCount;
      elements.exportProgressBar.value = ratio;
      elements.exportProgressTime.textContent = `${Math.round(ratio * 100)}%`;
      elements.exportProgressLabel.textContent = `Encoding GIF · ${index} / ${frameCount} frames`;
      if (index % 4 === 0) await new Promise((resolve) => requestAnimationFrame(resolve));
    }
  } finally {
    input.dispose();
  }
  gif.finish();
  const blob = new Blob([gif.bytes()], { type: "image/gif" });
  const fileName = `framepost-${FORMATS[snapshot.format].label}-animated.gif`;
  return new File([blob], fileName, { type: "image/gif", lastModified: Date.now() });
}

function releaseGifResult() {
  if (state.lastGifUrl) URL.revokeObjectURL(state.lastGifUrl);
  state.lastGifUrl = "";
  state.lastGifFile = null;
  elements.gifResultPreview.removeAttribute("src");
}

function showGifResult(file) {
  releaseGifResult();
  state.lastGifFile = file;
  state.lastGifUrl = URL.createObjectURL(file);
  elements.gifResultPreview.src = state.lastGifUrl;
  const size = getGifOutputSize();
  elements.gifResultDetails.textContent = `${size.width} × ${size.height} · ${state.gifFps} FPS · ${formatBytes(file.size)}`;
  elements.gifResultDialog.showModal();
}

async function exportGif() {
  if (!state.video || state.busy) return;
  const duration = state.gifEnd - state.gifStart;
  if (duration <= 0 || duration > MAX_GIF_SECONDS + 0.01) {
    showToast("Choose a GIF clip between 0.5 and 8 seconds.", 5000);
    return;
  }
  setBusy(true, "Preparing GIF…");
  state.cancelExport = false;
  elements.exportProgress.hidden = false;
  elements.exportProgressBar.value = 0;
  elements.exportProgressTime.textContent = "0%";
  elements.exportProgressLabel.textContent = "Creating GIF…";
  try {
    const file = await makeGifOutput(state.video);
    showGifResult(file);
  } catch (error) {
    showToast(error?.name === "AbortError" ? "GIF export canceled." : (error?.message || "Couldn’t create this GIF."), 6000);
  } finally {
    elements.exportProgress.hidden = true;
    state.cancelExport = false;
    setBusy(false);
  }
}

function cleanupVideo(item) {
  if (!item) return;
  item.video.pause();
  item.video.remove();
  if (item.url) URL.revokeObjectURL(item.url);
  if (item.jpeg) {
    item.jpeg.bitmap.close();
    item.jpeg.input.dispose();
  }
}

function clearMedia() {
  if (state.busy) return;
  state.photos.forEach((photo) => URL.revokeObjectURL(photo.url));
  cleanupVideo(state.video);
  releaseVideoResult();
  releaseGifResult();
  state.photos = [];
  state.video = null;
  state.videoPurpose = "video";
  state.mode = null;
  clearBlurBuffers(elements.canvas);
  state.selectedIndex = 0;
  state.format = "portrait";
  state.backdrop = "blur";
  state.gifStart = 0;
  state.gifEnd = 1;
  selectOption(elements.formatOptions, ".segment", state.format, "format");
  selectOption(elements.backdropOptions, ".backdrop-option", state.backdrop, "backdrop");
  elements.thumbnails.replaceChildren();
  context.clearRect(0, 0, elements.canvas.width, elements.canvas.height);
  updateLayout();
}

elements.photoInputEmpty.addEventListener("change", (event) => addPhotoFiles(event.target.files));
elements.photoInputAdd.addEventListener("change", (event) => addPhotoFiles(event.target.files));
elements.videoInputEmpty.addEventListener("change", (event) => loadVideoFile(event.target.files, "video"));
elements.gifInputEmpty.addEventListener("change", (event) => loadVideoFile(event.target.files, "gif"));

elements.formatOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-format]");
  if (!button || state.busy) return;
  state.format = button.dataset.format;
  selectOption(elements.formatOptions, ".segment", state.format, "format");
  schedulePreview();
});

elements.backdropOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-backdrop]");
  if (!button || state.busy) return;
  state.backdrop = button.dataset.backdrop;
  selectOption(elements.backdropOptions, ".backdrop-option", state.backdrop, "backdrop");
  syncBackdropControls();
  schedulePreview();
});

function syncBackdropControls() {
  const isVideo = state.mode === "video";
  elements.blurMode.value = state.blurMode;
  elements.videoBlurControls.classList.toggle("classic", state.blurMode === "classic");
  if (state.backdrop !== "blur") clearBlurBuffers(elements.canvas);
  elements.workspace.classList.toggle("editing-video-blur", isVideo && state.backdrop === "blur");
  elements.shadeControl.hidden = state.backdrop !== "blur";
  elements.videoBlurControls.hidden = !isVideo;
  elements.shadeRange.value = Math.round(100 * (isVideo ? state.videoBlur.shade : state.shade));
  elements.shadeValue.value = `${elements.shadeRange.value}%`;
  if (!isVideo) return;
  const { strength, shade } = state.videoBlur;
  elements.blurRange.value = strength;
  elements.blurValue.value = `${strength}%`;
  for (const button of elements.blurPresets.querySelectorAll("[data-blur]")) {
    const preset = VIDEO_BLUR_PRESETS[button.dataset.blur];
    const active = preset.strength === strength && preset.shade === shade;
    button.classList.toggle("active", active);
    button.setAttribute("aria-pressed", String(active));
  }
}

elements.blurMode.addEventListener("change", () => {
  state.blurMode = elements.blurMode.value;
  clearBlurBuffers(elements.canvas);
  syncBackdropControls();
  schedulePreview();
});

elements.blurPresets.addEventListener("click", event => {
  const button = event.target.closest("[data-blur]");
  if (!button || state.busy) return;
  state.videoBlur = { ...VIDEO_BLUR_PRESETS[button.dataset.blur] };
  syncBackdropControls();
  schedulePreview();
});

elements.blurRange.addEventListener("input", () => {
  state.videoBlur.strength = Number(elements.blurRange.value);
  syncBackdropControls();
  schedulePreview();
});

elements.shadeRange.addEventListener("input", () => {
  const settings = state.mode === "video" ? state.videoBlur : state;
  settings.shade = Number(elements.shadeRange.value) / 100;
  syncBackdropControls();
  schedulePreview();
});

elements.playPauseButton.addEventListener("click", toggleVideoPlayback);
elements.videoSeek.addEventListener("input", () => {
  if (!state.video || state.busy) return;
  if (state.video.jpeg) {
    seekJpegPreview(state.video.jpeg, Number(elements.videoSeek.value));
    return;
  }
  state.video.video.currentTime = Number(elements.videoSeek.value);
  schedulePreview();
});

elements.gifStartRange.addEventListener("input", () => {
  if (!state.video || state.busy) return;
  state.gifStart = Math.min(Number(elements.gifStartRange.value), state.gifEnd - 0.5);
  if (state.gifEnd - state.gifStart > MAX_GIF_SECONDS) state.gifEnd = state.gifStart + MAX_GIF_SECONDS;
  syncGifControls();
  state.video.video.currentTime = state.gifStart;
  schedulePreview();
});

elements.gifEndRange.addEventListener("input", () => {
  if (!state.video || state.busy) return;
  state.gifEnd = Math.max(Number(elements.gifEndRange.value), state.gifStart + 0.5);
  state.gifEnd = Math.min(state.gifEnd, state.gifStart + MAX_GIF_SECONDS, state.video.video.duration);
  syncGifControls();
  state.video.video.currentTime = Math.max(state.gifStart, state.gifEnd - 0.05);
  schedulePreview();
});

elements.gifFpsOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-gif-fps]");
  if (!button || state.busy) return;
  state.gifFps = Number(button.dataset.gifFps);
  selectOption(elements.gifFpsOptions, ".gif-option", String(state.gifFps), "gifFps");
});

elements.gifSizeOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-gif-width]");
  if (!button || state.busy) return;
  state.gifWidth = Number(button.dataset.gifWidth);
  selectOption(elements.gifSizeOptions, ".gif-option", String(state.gifWidth), "gifWidth");
  const size = getGifOutputSize();
  elements.pixelSize.textContent = `${size.width} × ${size.height}`;
});

elements.shareAllButton.addEventListener("click", () => {
  if (state.mode === "gif") exportGif();
  else if (state.mode === "video") exportVideo();
  else exportAllPhotos();
});
elements.saveCurrentButton.addEventListener("click", exportCurrentPhoto);
elements.cancelExportButton.addEventListener("click", () => {
  state.cancelExport = true;
  state.video?.video.pause();
  state.activeConversion?.cancel().catch(() => {});
});
elements.clearButton.addEventListener("click", clearMedia);

elements.helpButton.addEventListener("click", () => elements.installDialog.showModal());
elements.closeDialog.addEventListener("click", () => elements.installDialog.close());
elements.installDialog.addEventListener("click", (event) => {
  if (event.target === elements.installDialog) elements.installDialog.close();
});

elements.closeResultDialog.addEventListener("click", () => {
  elements.videoResultPreview.pause();
  elements.videoResultDialog.close();
});
elements.videoResultDialog.addEventListener("click", (event) => {
  if (event.target === elements.videoResultDialog) {
    elements.videoResultPreview.pause();
    elements.videoResultDialog.close();
  }
});
elements.videoResultPreview.addEventListener("error", () => {
  if (!state.lastVideoFile || !elements.videoResultPreview.getAttribute("src")) return;
  const error = elements.videoResultPreview.error;
  videoSaveStatus("Preview error " + (error?.code || "") + ". " +
    (error?.message || "This device couldn’t play the exported file.") + " Try Download to open it in Files.");
});

function downloadVideoResult() {
  if (!state.lastVideoFile) return;
  // Keep the file URL alive for the whole result, including a slow iOS save.
  const link = document.createElement("a");
  link.href = state.lastVideoUrl;
  link.download = state.lastVideoFile.name;
  elements.videoResultDialog.append(link);
  link.click();
  link.remove();
  videoSaveStatus("Check Downloads in Files. To add the video to Photos, open it there and choose Share → Save Video.");
}

elements.shareVideoButton.addEventListener("click", async () => {
  if (!state.lastVideoFile) return;
  const data = { files: [state.lastVideoFile] };
  try {
    if (navigator.share && (!navigator.canShare || navigator.canShare(data))) {
      await navigator.share(data);
      videoSaveStatus("");
    } else {
      downloadVideoResult();
    }
  } catch (error) {
    if (error?.name !== "AbortError") {
      videoSaveStatus("Sharing failed. " + videoErrorText(error) + " Try Download to save the same file in Files.");
    }
  }
});
elements.downloadVideoButton.addEventListener("click", downloadVideoResult);

elements.closeGifResultDialog.addEventListener("click", () => elements.gifResultDialog.close());
elements.gifResultDialog.addEventListener("click", (event) => {
  if (event.target === elements.gifResultDialog) elements.gifResultDialog.close();
});
elements.shareGifButton.addEventListener("click", async () => {
  if (!state.lastGifFile) return;
  try {
    if (!(await shareFiles([state.lastGifFile], "FramePost GIF", "Animated GIF from FramePost"))) {
      downloadFile(state.lastGifFile);
      showToast("Saved to your Downloads.");
    }
  } catch (error) {
    if (error?.name !== "AbortError") showToast("Couldn’t open the share sheet.");
  }
});
elements.downloadGifButton.addEventListener("click", () => {
  if (!state.lastGifFile) return;
  downloadFile(state.lastGifFile);
  showToast("Saved to your Downloads.");
});

window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  state.deferredInstallPrompt = event;
  elements.installButton.hidden = false;
});

elements.installButton.addEventListener("click", async () => {
  if (!state.deferredInstallPrompt) return;
  state.deferredInstallPrompt.prompt();
  await state.deferredInstallPrompt.userChoice;
  state.deferredInstallPrompt = null;
  elements.installButton.hidden = true;
  elements.installDialog.close();
});

window.addEventListener("pagehide", event => {
  if (event.persisted) return;
  state.photos.forEach((photo) => URL.revokeObjectURL(photo.url));
  cleanupVideo(state.video);
  releaseVideoResult();
  releaseGifResult();
});

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("sw.js", { updateViaCache: "none" })
      .then((registration) => registration.update())
      .catch(() => {});
  });
}

updateLayout();
