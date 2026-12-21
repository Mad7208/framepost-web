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
  mediaInputs.forEach((input) => { input.disabled = isBusy; });
  elements.formatOptions.querySelectorAll("button").forEach((button) => { button.disabled = isBusy; });
  elements.backdropOptions.querySelectorAll("button").forEach((button) => { button.disabled = isBusy; });
  elements.gifControls.querySelectorAll("button, input").forEach((control) => { control.disabled = isBusy; });
  elements.shadeRange.disabled = isBusy;
  elements.videoBlurControls.querySelectorAll("button, input").forEach(control => { control.disabled = isBusy; });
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
      reject(new Error("This video couldn’t be opened."));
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

async function decodeVideo(file) {
  if (!window.MediaRecorder || !HTMLCanvasElement.prototype.captureStream) {
    throw new Error("Video export isn’t supported in this browser. Open FramePost from Safari on your iPhone.");
  }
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
    video.currentTime = 0;
    video.muted = false;
    video.defaultMuted = false;
    video.removeAttribute("muted");
    const item = { id: makeId(), kind: "video", file, url, video, audioGraph: null };
    wireVideoPreview(item);
    return item;
  } catch (error) {
    video.remove();
    URL.revokeObjectURL(url);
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
  try {
    const nextVideo = await decodeVideo(file);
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
    showToast(error?.message || "Couldn’t open this video.", 7000);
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

function drawVideoBlur(ctx, source, draw, strength) {
  const { width, height } = ctx.canvas;
  const sigma = width * (0.005 + 0.0005 * strength);
  // Render beyond every edge so the filter never mixes in transparent black.
  const pad = Math.ceil(3 * sigma);
  const native = supportsCanvasBlur();
  // Native filtering works at the final resolution. The pixel fallback samples
  // at half size, still several pixels per blur radius even at minimum strength.
  const scale = native ? 1 : 0.5;
  const buffer = backdropBuffer(ctx.canvas, Math.ceil((width + 2 * pad) * scale),
    Math.ceil((height + 2 * pad) * scale), !native);
  const cover = getCoverRect(source, buffer.canvas.width, buffer.canvas.height);
  draw(buffer, cover.x, cover.y, cover.width, cover.height);
  ctx.save();
  if (native) ctx.filter = `blur(${sigma}px)`;
  else portableBlur(buffer, sigma * scale);
  ctx.drawImage(buffer.canvas, -pad, -pad, width + 2 * pad, height + 2 * pad);
  ctx.restore();
}

function drawBlurredBackdrop(ctx, source, draw, settings) {
  const { width, height } = ctx.canvas;
  if (settings.mode === "video") {
    drawVideoBlur(ctx, source, draw, settings.videoBlur.strength);
  } else {
    // Keep photo and GIF framing unchanged.
    const w = Math.min(180, width);
    const h = Math.max(1, Math.round(w * height / width));
    const buffer = backdropBuffer(ctx.canvas, w, h);
    const cover = getCoverRect(source, w, h, 4);
    buffer.clearRect(0, 0, w, h);
    draw(buffer, cover.x, cover.y, cover.width, cover.height);
    const bleed = Math.max(14, Math.round(width * 0.035));
    ctx.save();
    ctx.filter = `blur(${Math.max(10, Math.round(width * 0.016))}px)`;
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
  const source = item.kind === "photo" ? item.image : item.video;
  if (!source || (item.kind === "video" && source.readyState < 2)) return targetCanvas;
  return renderFrame(source, targetCanvas, output, settings,
    (ctx, x, y, w, h) => ctx.drawImage(source, x, y, w, h));
}

function renderVideoSample(sample, targetCanvas, settings, outputSize = null) {
  return renderFrame(sample, targetCanvas, outputSize || FORMATS[settings.format], settings,
    (ctx, x, y, w, h) => sample.draw(ctx, x, y, w, h));
}

// Keep the DOM preview, compatibility recording and decoded export frames aligned.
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
  item.video.addEventListener("seeked", schedulePreview);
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
    if (item.audioGraph) {
      await item.audioGraph.context.resume();
      setAudioMonitor(item.audioGraph, true);
    }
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

function getAudioContextConstructor() {
  return window.AudioContext || window.webkitAudioContext;
}

function ensureAudioGraph(item) {
  if (item.audioGraph) return item.audioGraph;
  const AudioContextConstructor = getAudioContextConstructor();
  if (!AudioContextConstructor) throw new Error("This browser can’t preserve the video audio.");
  const audioContext = new AudioContextConstructor();
  const source = audioContext.createMediaElementSource(item.video);
  const destination = audioContext.createMediaStreamDestination();
  source.connect(destination);
  item.audioGraph = { context: audioContext, source, destination, monitorConnected: false };
  return item.audioGraph;
}

function setAudioMonitor(graph, enabled) {
  if (enabled === graph.monitorConnected) return;
  if (enabled) {
    graph.source.connect(graph.context.destination);
    graph.monitorConnected = true;
    return;
  }
  try {
    graph.source.disconnect(graph.context.destination);
  } catch (error) {
    // The monitor can already be disconnected on some WebKit versions.
  }
  graph.monitorConnected = false;
}

function supportedVideoMimeType() {
  const candidates = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/mp4",
    "video/webm;codecs=vp9,opus",
    "video/webm;codecs=vp8,opus",
    "video/webm"
  ];
  if (!MediaRecorder.isTypeSupported) return "video/mp4";
  return candidates.find((type) => MediaRecorder.isTypeSupported(type)) || "";
}

function videoBitrate(frameRate, backdrop) {
  if (backdrop === "blur") return frameRate >= 50 ? 22_000_000 : 14_000_000;
  return frameRate >= 50 ? 12_000_000 : 8_000_000;
}

function videoSettings() {
  return { mode: "video", format: state.format, backdrop: state.backdrop, videoBlur: { ...state.videoBlur } };
}

function createMediaRecorder(stream, mimeType, videoBitsPerSecond) {
  const options = [
    { mimeType, videoBitsPerSecond, audioBitsPerSecond: 192_000 },
    { mimeType },
    {}
  ];
  for (const option of options) {
    const cleaned = { ...option };
    if (!cleaned.mimeType) delete cleaned.mimeType;
    try {
      return new MediaRecorder(stream, cleaned);
    } catch (error) {
      // Try a less constrained recorder configuration.
    }
  }
  throw new Error("This browser couldn’t start the video encoder.");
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

function updateExportProgress(video) {
  const duration = video.duration || 1;
  const ratio = Math.min(1, Math.max(0, video.currentTime / duration));
  elements.exportProgressBar.value = ratio;
  elements.exportProgressTime.textContent = `${Math.round(ratio * 100)}%`;
  elements.exportProgressLabel.textContent = `Creating video · ${formatTime(video.currentTime)} / ${formatTime(duration)}`;
}

async function makeRealtimeVideoOutput(item, sourceFrameRate = FALLBACK_VIDEO_FRAME_RATE) {
  const snapshot = { ...videoSettings(), frameRate: sourceFrameRate };
  const audioGraph = ensureAudioGraph(item);
  setAudioMonitor(audioGraph, false);
  const resumePromise = audioGraph.context.resume();
  const exportCanvas = document.createElement("canvas");
  item.video.pause();
  item.video.currentTime = 0;
  renderItem(item, exportCanvas, true, snapshot);

  const canvasStream = exportCanvas.captureStream(snapshot.frameRate);
  const canvasVideoTrack = canvasStream.getVideoTracks()[0];
  const outputStream = new MediaStream([
    canvasVideoTrack,
    ...audioGraph.destination.stream.getAudioTracks()
  ]);
  const requestedMime = supportedVideoMimeType();
  const recorder = createMediaRecorder(outputStream, requestedMime, videoBitrate(snapshot.frameRate, snapshot.backdrop));
  const chunks = [];
  let recorderFailure = null;
  let drawing = true;
  let lastDrawnAt = Number.NEGATIVE_INFINITY;
  let lastProgressAt = Number.NEGATIVE_INFINITY;
  let cancelTimer = 0;
  let rejectOnRecorderError = null;
  const recorderError = new Promise((resolve, reject) => { rejectOnRecorderError = reject; });
  const recorderStopped = new Promise((resolve) => recorder.addEventListener("stop", resolve, { once: true }));

  recorder.addEventListener("dataavailable", (event) => {
    if (event.data?.size) chunks.push(event.data);
  });
  recorder.addEventListener("error", (event) => {
    recorderFailure = event.error || new Error("The video encoder stopped unexpectedly.");
    item.video.pause();
    rejectOnRecorderError(recorderFailure);
  });

  const drawFrame = (now = performance.now()) => {
    if (!drawing) return;
    const frameIntervalMs = 1000 / snapshot.frameRate;
    const due = !Number.isFinite(lastDrawnAt) || now - lastDrawnAt >= frameIntervalMs * 0.85;
    if (due) {
      renderItem(item, exportCanvas, true, snapshot);
      lastDrawnAt = now;
    }
    if (!Number.isFinite(lastProgressAt) || now - lastProgressAt >= 200) {
      updateExportProgress(item.video);
      lastProgressAt = now;
    }
    requestAnimationFrame(drawFrame);
  };

  const playbackComplete = new Promise((resolve, reject) => {
    const onEnded = () => {
      window.clearInterval(cancelTimer);
      resolve();
    };
    item.video.addEventListener("ended", onEnded, { once: true });
    cancelTimer = window.setInterval(() => {
      if (!state.cancelExport) return;
      window.clearInterval(cancelTimer);
      item.video.removeEventListener("ended", onEnded);
      reject(abortError());
    }, 100);
  });

  state.cancelExport = false;
  elements.exportProgressBar.value = 0;
  elements.exportProgressTime.textContent = "0%";
  recorder.start(1000);
  drawFrame();
  const playPromise = item.video.play();

  let operationError = null;
  try {
    await Promise.all([resumePromise, playPromise]);
    await Promise.race([playbackComplete, recorderError]);
  } catch (error) {
    operationError = error;
  } finally {
    window.clearInterval(cancelTimer);
    drawing = false;
    item.video.pause();
    if (recorder.state !== "inactive") recorder.stop();
    await Promise.race([
      recorderStopped,
      new Promise((resolve) => window.setTimeout(resolve, 2500))
    ]);
    canvasStream.getTracks().forEach((track) => track.stop());
    setAudioMonitor(audioGraph, true);
    item.video.currentTime = 0;
    schedulePreview();
  }

  if (operationError) throw operationError;
  if (recorderFailure) throw recorderFailure;
  if (!chunks.length) throw new Error("The browser didn’t produce a video file.");

  const mimeType = recorder.mimeType || requestedMime || "video/mp4";
  const extension = mimeType.includes("webm") ? "webm" : "mp4";
  const blob = new Blob(chunks, { type: mimeType });
  const fileName = `framepost-${FORMATS[snapshot.format].label}-video.${extension}`;
  const file = new File([blob], fileName, { type: mimeType, lastModified: Date.now() });
  return { file, frameRate: snapshot.frameRate, encoder: "Compatibility" };
}

async function makePreciseVideoOutput(item) {
  const {
    ALL_FORMATS,
    BlobSource,
    BufferTarget,
    Conversion,
    Input,
    Mp4OutputFormat,
    Output,
    Quality
  } = await getMediabunny();
  const snapshot = videoSettings();
  const format = FORMATS[snapshot.format];
  const processingCanvas = document.createElement("canvas");
  const input = new Input({ formats: ALL_FORMATS, source: new BlobSource(item.file) });
  const videoTrack = await input.getPrimaryVideoTrack();
  if (!videoTrack) throw new Error("This file doesn’t contain a video track.");
  const frameRateMetrics = await videoTrack.computeFrameRateMetrics();
  const sourceFrameRate = frameRateMetrics.bestGuessFrameRate || FALLBACK_VIDEO_FRAME_RATE;
  const target = new BufferTarget();
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: "in-memory" }),
    target
  });
  const conversion = await Conversion.init({
    input,
    output,
    tracks: "primary",
    video: {
      codec: "avc",
      quality: new Quality({ bitrate: videoBitrate(sourceFrameRate, snapshot.backdrop) }),
      hardwareAcceleration: "prefer-hardware",
      keyFrameInterval: 2,
      forceTranscode: true,
      processedWidth: format.width,
      processedHeight: format.height,
      process: (sample) => renderVideoSample(sample, processingCanvas, snapshot)
    }
  });

  if (!conversion.isValid) {
    const reasons = conversion.discardedTracks.map(({ reason }) => reason).join(", ");
    input.dispose();
    throw new Error(`Frame-accurate export isn’t supported for this clip${reasons ? ` (${reasons})` : ""}.`);
  }

  state.activeConversion = conversion;
  state.cancelExport = false;
  conversion.onProgress = (progress) => {
    const ratio = Math.min(1, Math.max(0, progress));
    elements.exportProgressBar.value = ratio;
    elements.exportProgressTime.textContent = `${Math.round(ratio * 100)}%`;
    elements.exportProgressLabel.textContent = `Matching source frames · ${Math.round(ratio * 100)}%`;
  };

  try {
    await conversion.execute();
  } catch (error) {
    if (state.cancelExport || error?.name === "ConversionCanceledError") throw abortError();
    throw error;
  } finally {
    state.activeConversion = null;
    input.dispose();
  }

  if (!target.buffer?.byteLength) throw new Error("The frame-accurate encoder didn’t produce a video file.");
  const blob = new Blob([target.buffer], { type: "video/mp4" });
  const fileName = `framepost-${format.label}-video.mp4`;
  const file = new File([blob], fileName, { type: "video/mp4", lastModified: Date.now() });
  return { file, frameRate: sourceFrameRate, encoder: "Source matched" };
}

async function makeVideoOutput(item) {
  if (window.VideoEncoder && window.VideoDecoder) return makePreciseVideoOutput(item);
  return makeRealtimeVideoOutput(item);
}

function formatBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function releaseVideoResult() {
  if (state.lastVideoUrl) URL.revokeObjectURL(state.lastVideoUrl);
  state.lastVideoUrl = "";
  state.lastVideoFile = null;
  elements.videoResultPreview.removeAttribute("src");
  elements.videoResultPreview.load();
}

function showVideoResult(file, frameRate, encoder) {
  releaseVideoResult();
  state.lastVideoFile = file;
  state.lastVideoUrl = URL.createObjectURL(file);
  elements.videoResultPreview.src = state.lastVideoUrl;
  const format = FORMATS[state.format];
  const container = file.type.includes("webm") ? "WebM" : "MP4";
  const roundedFrameRate = Math.round(frameRate * 100) / 100;
  elements.videoResultDetails.textContent = `${format.width} × ${format.height} · ${roundedFrameRate} FPS · ${encoder} · ${container} · ${formatBytes(file.size)}`;
  elements.videoResultDialog.showModal();
}

async function exportVideo() {
  if (!state.video || state.busy) return;
  if (state.video.video.duration > MAX_VIDEO_SECONDS) {
    showToast(`This video is ${formatTime(state.video.video.duration)}. Trim it to 5:00 or shorter before exporting.`, 7000);
    return;
  }
  setBusy(true, "Preparing video export…");
  elements.exportProgress.hidden = false;
  elements.exportProgressLabel.textContent = "Creating video…";
  try {
    const result = await makeVideoOutput(state.video);
    updateExportProgress({ currentTime: 1, duration: 1 });
    showVideoResult(result.file, result.frameRate, result.encoder);
  } catch (error) {
    if (error?.name === "AbortError") {
      showToast("Video export canceled.");
    } else {
      showToast(error?.message || "Couldn’t export this video.", 5000);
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
  if (item.audioGraph) {
    try { item.audioGraph.source.disconnect(); } catch (error) { /* Already disconnected. */ }
    item.audioGraph.context.close().catch(() => {});
  }
  item.video.remove();
  URL.revokeObjectURL(item.url);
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
elements.shareVideoButton.addEventListener("click", async () => {
  if (!state.lastVideoFile) return;
  try {
    if (!(await shareFiles([state.lastVideoFile], "FramePost video", "Portrait video from FramePost"))) {
      downloadFile(state.lastVideoFile);
      showToast("Saved to your Downloads.");
    }
  } catch (error) {
    if (error?.name !== "AbortError") showToast("Couldn’t open the share sheet.");
  }
});
elements.downloadVideoButton.addEventListener("click", () => {
  if (!state.lastVideoFile) return;
  downloadFile(state.lastVideoFile);
  showToast("Saved to your Downloads.");
});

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

window.addEventListener("pagehide", () => {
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
