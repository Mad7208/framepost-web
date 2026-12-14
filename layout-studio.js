"use strict";

const LAYOUT_FORMATS = {
  portrait: { width: 1080, height: 1350, label: "4:5" },
  square: { width: 1080, height: 1080, label: "1:1" },
  story: { width: 1080, height: 1920, label: "9:16" }
};
const LAYOUT_DURATION = 6;
const LAYOUT_FRAME_RATE = 30;
const MAX_LAYOUT_ITEMS = 4;

const layoutState = {
  items: [],
  template: "grid",
  format: "portrait",
  color: "#17141b",
  selectedIndex: -1,
  busy: false,
  cancel: false,
  activeOutput: null,
  resultFile: null,
  resultUrl: ""
};

const layoutElements = {
  inputEmpty: document.querySelector("#layoutInputEmpty"),
  inputAdd: document.querySelector("#layoutInputAdd"),
  dialog: document.querySelector("#layoutDialog"),
  close: document.querySelector("#closeLayoutDialog"),
  preview: document.querySelector("#layoutPreview"),
  previewBadge: document.querySelector("#layoutPreviewBadge"),
  templateOptions: document.querySelector("#layoutTemplateOptions"),
  formatOptions: document.querySelector("#layoutFormatOptions"),
  colorOptions: document.querySelector("#layoutColorOptions"),
  mediaTray: document.querySelector("#layoutMediaTray"),
  mediaCount: document.querySelector("#layoutMediaCount"),
  addMedia: document.querySelector("#addLayoutMediaButton"),
  exportButton: document.querySelector("#exportLayoutButton"),
  exportProgress: document.querySelector("#layoutExportProgress"),
  exportLabel: document.querySelector("#layoutExportLabel"),
  exportPercent: document.querySelector("#layoutExportPercent"),
  exportBar: document.querySelector("#layoutExportBar"),
  cancelExport: document.querySelector("#cancelLayoutExport"),
  resultDialog: document.querySelector("#layoutResultDialog"),
  closeResult: document.querySelector("#closeLayoutResultDialog"),
  resultDetails: document.querySelector("#layoutResultDetails"),
  resultImage: document.querySelector("#layoutResultImage"),
  resultVideo: document.querySelector("#layoutResultVideo"),
  shareResult: document.querySelector("#shareLayoutButton"),
  downloadResult: document.querySelector("#downloadLayoutButton"),
  toast: document.querySelector("#toast")
};

let layoutMediabunnyPromise = null;
let layoutGifDecoderPromise = null;
let layoutToastTimer = 0;

function getLayoutMediabunny() {
  layoutMediabunnyPromise ||= import("./vendor/mediabunny-1.66.5.mjs");
  return layoutMediabunnyPromise;
}

function getLayoutGifDecoder() {
  layoutGifDecoderPromise ||= import("./vendor/omggif-1.0.10.mjs");
  return layoutGifDecoderPromise;
}

function showLayoutToast(message, duration = 3000) {
  window.clearTimeout(layoutToastTimer);
  layoutElements.toast.textContent = message;
  layoutElements.toast.classList.add("visible");
  layoutToastTimer = window.setTimeout(() => layoutElements.toast.classList.remove("visible"), duration);
}

function isVideoFile(file) {
  return file.type.startsWith("video/") || /\.(mov|mp4|m4v|webm)$/i.test(file.name || "");
}

function isGifFile(file) {
  return file.type === "image/gif" || /\.gif$/i.test(file.name || "");
}

function waitForMedia(element, readyEvent, timeout = 25000) {
  return new Promise((resolve, reject) => {
    let timer = 0;
    const cleanup = () => {
      window.clearTimeout(timer);
      element.removeEventListener(readyEvent, onReady);
      element.removeEventListener("error", onError);
    };
    const onReady = () => { cleanup(); resolve(); };
    const onError = () => { cleanup(); reject(new Error("This media couldn’t be opened.")); };
    element.addEventListener(readyEvent, onReady, { once: true });
    element.addEventListener("error", onError, { once: true });
    timer = window.setTimeout(() => { cleanup(); reject(new Error("This media took too long to open.")); }, timeout);
  });
}

async function decodeLayoutFile(file) {
  const url = URL.createObjectURL(file);
  try {
    if (isVideoFile(file)) {
      const probe = document.createElement("video");
      probe.preload = "metadata";
      probe.muted = true;
      probe.playsInline = true;
      probe.src = url;
      probe.load();
      await waitForMedia(probe, "loadedmetadata");
      if (!Number.isFinite(probe.duration) || probe.duration <= 0) throw new Error("This video has an unreadable duration.");
      return { kind: "video", file, url, duration: probe.duration };
    }
    if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name || "")) {
      throw new Error("Choose a photo, GIF or video.");
    }
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { kind: isGifFile(file) ? "gif" : "image", file, url, image };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

function layoutHasMotion() {
  return layoutState.items.some((item) => item.kind === "video" || item.kind === "gif");
}

function createPreviewMedia(item) {
  if (item.kind === "video") {
    const video = document.createElement("video");
    video.src = item.url;
    video.muted = true;
    video.defaultMuted = true;
    video.loop = true;
    video.autoplay = true;
    video.playsInline = true;
    video.setAttribute("playsinline", "");
    video.setAttribute("muted", "");
    video.play().catch(() => {});
    return video;
  }
  const image = document.createElement("img");
  image.src = item.url;
  image.alt = "";
  return image;
}

function layoutKindLabel(item) {
  if (item.kind === "video") return "VIDEO";
  if (item.kind === "gif") return "GIF";
  return "PHOTO";
}

function applyPreviewGrid() {
  const count = Math.max(1, layoutState.items.length);
  const preview = layoutElements.preview;
  preview.style.gridTemplate = "";
  preview.querySelectorAll(".layout-slot").forEach((slot) => { slot.style.gridArea = ""; });
  if (layoutState.template === "split") {
    preview.style.gridTemplateColumns = `repeat(${count}, minmax(0, 1fr))`;
    preview.style.gridTemplateRows = "1fr";
  } else if (layoutState.template === "stack") {
    preview.style.gridTemplateColumns = "1fr";
    preview.style.gridTemplateRows = `repeat(${count}, minmax(0, 1fr))`;
  } else if (layoutState.template === "focus") {
    const rows = Math.max(1, count - 1);
    preview.style.gridTemplateColumns = count === 1 ? "1fr" : "1.65fr 1fr";
    preview.style.gridTemplateRows = `repeat(${rows}, minmax(0, 1fr))`;
    const slots = preview.querySelectorAll(".layout-slot");
    if (slots[0] && count > 1) slots[0].style.gridArea = `1 / 1 / ${rows + 1} / 2`;
    for (let index = 1; index < slots.length; index += 1) {
      slots[index].style.gridArea = `${index} / 2 / ${index + 1} / 3`;
    }
  } else {
    preview.style.gridTemplateColumns = count === 1 ? "1fr" : "repeat(2, minmax(0, 1fr))";
    preview.style.gridTemplateRows = count <= 2 ? "1fr" : "repeat(2, minmax(0, 1fr))";
  }
}

function renderLayoutPreview() {
  const preview = layoutElements.preview;
  preview.replaceChildren();
  preview.className = `layout-preview template-${layoutState.template}${layoutState.format === "square" ? " layout-square" : ""}${layoutState.format === "story" ? " layout-story" : ""}`;
  preview.style.setProperty("--layout-bg", layoutState.color);
  const slotCount = Math.max(layoutState.items.length, 1);
  for (let index = 0; index < slotCount; index += 1) {
    const slot = document.createElement("div");
    slot.className = "layout-slot";
    const item = layoutState.items[index];
    if (item) {
      slot.append(createPreviewMedia(item));
      const number = document.createElement("span");
      number.className = "layout-slot-index";
      number.textContent = String(index + 1);
      const kind = document.createElement("span");
      kind.className = "layout-media-kind";
      kind.textContent = layoutKindLabel(item);
      slot.append(number, kind);
    } else {
      const empty = document.createElement("span");
      empty.className = "layout-slot-empty";
      empty.textContent = "+";
      slot.append(empty);
    }
    preview.append(slot);
  }
  applyPreviewGrid();
  const format = LAYOUT_FORMATS[layoutState.format];
  layoutElements.previewBadge.textContent = `${format.label} · ${layoutHasMotion() ? "MOTION" : "STILL"}`;
}

function renderLayoutTray() {
  layoutElements.mediaTray.replaceChildren();
  layoutState.items.forEach((item, index) => {
    const button = document.createElement("div");
    button.className = `layout-media-thumb${layoutState.selectedIndex === index ? " selected" : ""}`;
    button.tabIndex = 0;
    button.setAttribute("role", "button");
    button.setAttribute("aria-label", `Media ${index + 1}. Tap two tiles to swap.`);
    button.append(createPreviewMedia(item));
    const kind = document.createElement("span");
    kind.className = "layout-media-kind";
    kind.textContent = `${index + 1} · ${layoutKindLabel(item)}`;
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "remove-layout-item";
    remove.textContent = "×";
    remove.setAttribute("aria-label", `Remove media ${index + 1}`);
    remove.addEventListener("click", (event) => {
      event.stopPropagation();
      if (layoutState.busy) return;
      URL.revokeObjectURL(item.url);
      layoutState.items.splice(index, 1);
      layoutState.selectedIndex = -1;
      renderLayoutStudio();
    });
    button.append(kind, remove);
    button.addEventListener("click", () => {
      if (layoutState.busy) return;
      if (layoutState.selectedIndex < 0) {
        layoutState.selectedIndex = index;
      } else if (layoutState.selectedIndex === index) {
        layoutState.selectedIndex = -1;
      } else {
        const selected = layoutState.selectedIndex;
        [layoutState.items[selected], layoutState.items[index]] = [layoutState.items[index], layoutState.items[selected]];
        layoutState.selectedIndex = -1;
      }
      renderLayoutStudio();
    });
    button.addEventListener("keydown", (event) => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        button.click();
      }
    });
    layoutElements.mediaTray.append(button);
  });
  layoutElements.mediaCount.textContent = `${layoutState.items.length} / ${MAX_LAYOUT_ITEMS}`;
}

function renderLayoutStudio() {
  renderLayoutPreview();
  renderLayoutTray();
  layoutElements.exportButton.disabled = layoutState.busy || !layoutState.items.length;
  layoutElements.addMedia.disabled = layoutState.busy || layoutState.items.length >= MAX_LAYOUT_ITEMS;
}

async function addLayoutFiles(fileList) {
  if (layoutState.busy) return;
  const files = Array.from(fileList || []);
  const available = MAX_LAYOUT_ITEMS - layoutState.items.length;
  if (!files.length) return;
  if (available <= 0) {
    showLayoutToast("A layout can hold up to four media tiles.");
    return;
  }
  layoutState.busy = true;
  renderLayoutStudio();
  showLayoutToast(`Opening ${Math.min(available, files.length)} item${files.length === 1 ? "" : "s"}…`, 10000);
  const results = await Promise.allSettled(files.slice(0, available).map(decodeLayoutFile));
  const loaded = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  layoutState.items.push(...loaded);
  layoutState.busy = false;
  layoutElements.inputEmpty.value = "";
  layoutElements.inputAdd.value = "";
  renderLayoutStudio();
  if (!layoutElements.dialog.open && loaded.length) layoutElements.dialog.showModal();
  const failed = results.length - loaded.length;
  if (failed) showLayoutToast(`${failed} item${failed === 1 ? "" : "s"} couldn’t be opened.`, 5000);
  else layoutElements.toast.classList.remove("visible");
}

function getLayoutRects(template, count, width, height) {
  const outer = Math.round(width * 0.035);
  const gap = Math.round(width * 0.018);
  const innerWidth = width - outer * 2;
  const innerHeight = height - outer * 2;
  if (count <= 1) return [{ x: outer, y: outer, width: innerWidth, height: innerHeight }];
  if (template === "split") {
    const cellWidth = (innerWidth - gap * (count - 1)) / count;
    return Array.from({ length: count }, (_, index) => ({ x: outer + index * (cellWidth + gap), y: outer, width: cellWidth, height: innerHeight }));
  }
  if (template === "stack") {
    const cellHeight = (innerHeight - gap * (count - 1)) / count;
    return Array.from({ length: count }, (_, index) => ({ x: outer, y: outer + index * (cellHeight + gap), width: innerWidth, height: cellHeight }));
  }
  if (template === "focus") {
    const sideWidth = Math.round(innerWidth * 0.37);
    const mainWidth = innerWidth - sideWidth - gap;
    const rows = count - 1;
    const rowHeight = (innerHeight - gap * (rows - 1)) / rows;
    return [
      { x: outer, y: outer, width: mainWidth, height: innerHeight },
      ...Array.from({ length: rows }, (_, index) => ({ x: outer + mainWidth + gap, y: outer + index * (rowHeight + gap), width: sideWidth, height: rowHeight }))
    ];
  }
  if (count === 2) {
    const cellWidth = (innerWidth - gap) / 2;
    return [
      { x: outer, y: outer, width: cellWidth, height: innerHeight },
      { x: outer + cellWidth + gap, y: outer, width: cellWidth, height: innerHeight }
    ];
  }
  const cellWidth = (innerWidth - gap) / 2;
  const cellHeight = (innerHeight - gap) / 2;
  return Array.from({ length: count }, (_, index) => ({
    x: outer + (index % 2) * (cellWidth + gap),
    y: outer + Math.floor(index / 2) * (cellHeight + gap),
    width: cellWidth,
    height: cellHeight
  }));
}

function getDrawableSize(source) {
  return {
    width: source.displayWidth || source.videoWidth || source.naturalWidth || source.width,
    height: source.displayHeight || source.videoHeight || source.naturalHeight || source.height
  };
}

function drawLayoutCover(ctx, source, rect, draw = null) {
  const size = getDrawableSize(source);
  const scale = Math.max(rect.width / size.width, rect.height / size.height);
  const width = size.width * scale;
  const height = size.height * scale;
  const x = rect.x + (rect.width - width) / 2;
  const y = rect.y + (rect.height - height) / 2;
  ctx.save();
  ctx.beginPath();
  ctx.roundRect(rect.x, rect.y, rect.width, rect.height, Math.max(10, rect.width * 0.025));
  ctx.clip();
  if (draw) draw(ctx, x, y, width, height);
  else ctx.drawImage(source, x, y, width, height);
  ctx.restore();
}

function drawLayoutCanvas(canvas, sources) {
  const format = LAYOUT_FORMATS[layoutState.format];
  if (canvas.width !== format.width || canvas.height !== format.height) {
    canvas.width = format.width;
    canvas.height = format.height;
  }
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = layoutState.color;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  const rects = getLayoutRects(layoutState.template, sources.length, canvas.width, canvas.height);
  sources.forEach((source, index) => {
    if (!source) return;
    if (source.kind === "sample") {
      drawLayoutCover(ctx, source.value, rects[index], (target, x, y, width, height) => source.value.draw(target, x, y, width, height));
    } else {
      drawLayoutCover(ctx, source.value, rects[index]);
    }
  });
}

function canvasToJpeg(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("Layout export failed.")), "image/jpeg", 0.94);
  });
}

async function makeStillLayout() {
  const canvas = document.createElement("canvas");
  drawLayoutCanvas(canvas, layoutState.items.map((item) => ({ kind: "image", value: item.image })));
  const blob = await canvasToJpeg(canvas);
  const format = LAYOUT_FORMATS[layoutState.format];
  return new File([blob], `framepost-layout-${format.label.replace(":", "x")}.jpg`, { type: "image/jpeg", lastModified: Date.now() });
}

async function prepareGifResource(item) {
  const data = await item.file.arrayBuffer();
  if (window.ImageDecoder) {
    const decoder = new ImageDecoder({ data, type: item.file.type || "image/gif" });
    await decoder.tracks.ready;
    const track = decoder.tracks.selectedTrack;
    const frameCount = Math.min(track?.frameCount || 1, 300);
    const durations = [];
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      const result = await decoder.decode({ frameIndex });
      durations.push(Math.max(0.02, (result.image.duration || 100000) / 1_000_000));
      result.image.close();
      if (result.complete && frameIndex + 1 >= frameCount) break;
    }
    return { kind: "gif-native", decoder, durations, total: durations.reduce((sum, value) => sum + value, 0), cachedIndex: -1, cachedFrame: null };
  }

  const { GifReader } = await getLayoutGifDecoder();
  const reader = new GifReader(new Uint8Array(data));
  const frameCount = Math.min(reader.numFrames(), 300);
  const durations = Array.from({ length: frameCount }, (_, index) => Math.max(0.02, (reader.frameInfo(index).delay || 10) / 100));
  const canvas = document.createElement("canvas");
  canvas.width = reader.width;
  canvas.height = reader.height;
  return {
    kind: "gif-raster",
    reader,
    durations,
    total: durations.reduce((sum, value) => sum + value, 0),
    canvas,
    context: canvas.getContext("2d", { alpha: true }),
    pixels: new Uint8ClampedArray(reader.width * reader.height * 4),
    currentIndex: -1,
    restorePixels: null
  };
}

async function prepareVideoResource(item, mediabunny) {
  const input = new mediabunny.Input({ formats: mediabunny.ALL_FORMATS, source: new mediabunny.BlobSource(item.file) });
  const track = await input.getPrimaryVideoTrack();
  if (!track) {
    input.dispose();
    throw new Error("A selected video doesn’t contain a video track.");
  }
  const firstTimestamp = await track.getFirstTimestamp();
  const duration = Math.max(0.05, await track.computeDuration());
  return { kind: "video", input, sink: new mediabunny.VideoSampleSink(track, { hardwareAcceleration: "prefer-hardware" }), firstTimestamp, duration };
}

async function prepareMotionResources(mediabunny) {
  return Promise.all(layoutState.items.map(async (item) => {
    if (item.kind === "video") return prepareVideoResource(item, mediabunny);
    if (item.kind === "gif") return prepareGifResource(item);
    return { kind: "image", image: item.image };
  }));
}

async function frameForResource(resource, timestamp) {
  if (resource.kind === "image") return { kind: "image", value: resource.image };
  if (resource.kind === "video") {
    const localTime = resource.firstTimestamp + (timestamp % resource.duration);
    const sample = await resource.sink.getSample(localTime);
    return sample ? { kind: "sample", value: sample } : null;
  }
  const localTime = timestamp % Math.max(resource.total, 0.1);
  let elapsed = 0;
  let frameIndex = resource.durations.length - 1;
  for (let index = 0; index < resource.durations.length; index += 1) {
    elapsed += resource.durations[index];
    if (localTime < elapsed) { frameIndex = index; break; }
  }
  if (resource.kind === "gif-native") {
    if (frameIndex !== resource.cachedIndex) {
      resource.cachedFrame?.close();
      const decoded = await resource.decoder.decode({ frameIndex });
      resource.cachedFrame = decoded.image;
      resource.cachedIndex = frameIndex;
    }
    return { kind: "image", value: resource.cachedFrame };
  }
  renderRasterGifFrame(resource, frameIndex);
  return { kind: "image", value: resource.canvas };
}

function clearGifFrameRect(resource, frameInfo) {
  const width = resource.reader.width;
  for (let y = frameInfo.y; y < frameInfo.y + frameInfo.height; y += 1) {
    const start = (y * width + frameInfo.x) * 4;
    resource.pixels.fill(0, start, start + frameInfo.width * 4);
  }
}

function resetRasterGif(resource) {
  resource.pixels.fill(0);
  resource.currentIndex = -1;
  resource.restorePixels = null;
}

function renderRasterGifFrame(resource, targetIndex) {
  if (targetIndex < resource.currentIndex) resetRasterGif(resource);
  while (resource.currentIndex < targetIndex) {
    if (resource.currentIndex >= 0) {
      const previous = resource.reader.frameInfo(resource.currentIndex);
      if (previous.disposal === 2) clearGifFrameRect(resource, previous);
      else if (previous.disposal === 3 && resource.restorePixels) resource.pixels.set(resource.restorePixels);
    }
    const nextIndex = resource.currentIndex + 1;
    const next = resource.reader.frameInfo(nextIndex);
    resource.restorePixels = next.disposal === 3 ? resource.pixels.slice() : null;
    resource.reader.decodeAndBlitFrameRGBA(nextIndex, resource.pixels);
    resource.currentIndex = nextIndex;
  }
  resource.context.putImageData(new ImageData(resource.pixels, resource.reader.width, resource.reader.height), 0, 0);
}

function disposeMotionResources(resources) {
  resources.forEach((resource) => {
    if (resource.kind === "video") resource.input.dispose();
    if (resource.kind === "gif-native") {
      resource.cachedFrame?.close();
      resource.decoder.close();
    }
  });
}

function setLayoutProgress(ratio, label = "Rendering motion layout…") {
  const safe = Math.min(1, Math.max(0, ratio));
  layoutElements.exportBar.value = safe;
  layoutElements.exportPercent.textContent = `${Math.round(safe * 100)}%`;
  layoutElements.exportLabel.textContent = label;
}

async function makeMotionLayout() {
  const mediabunny = await getLayoutMediabunny();
  const format = LAYOUT_FORMATS[layoutState.format];
  const canvas = document.createElement("canvas");
  canvas.width = format.width;
  canvas.height = format.height;
  const target = new mediabunny.BufferTarget();
  const output = new mediabunny.Output({ format: new mediabunny.Mp4OutputFormat({ fastStart: "in-memory" }), target });
  const source = new mediabunny.CanvasSource(canvas, {
    codec: "avc",
    quality: new mediabunny.Quality({ bitrate: 8_000_000 }),
    hardwareAcceleration: "prefer-hardware"
  });
  output.addVideoTrack(source, { frameRate: LAYOUT_FRAME_RATE });
  const resources = await prepareMotionResources(mediabunny);
  layoutState.activeOutput = output;
  try {
    await output.start();
    const frameCount = LAYOUT_DURATION * LAYOUT_FRAME_RATE;
    for (let frameIndex = 0; frameIndex < frameCount; frameIndex += 1) {
      if (layoutState.cancel) throw new DOMException("Layout export canceled.", "AbortError");
      const timestamp = frameIndex / LAYOUT_FRAME_RATE;
      const frames = await Promise.all(resources.map((resource) => frameForResource(resource, timestamp)));
      drawLayoutCanvas(canvas, frames);
      await source.add(timestamp, 1 / LAYOUT_FRAME_RATE, { keyFrame: frameIndex % (LAYOUT_FRAME_RATE * 2) === 0 });
      frames.forEach((frame) => { if (frame?.kind === "sample") frame.value.close(); });
      setLayoutProgress((frameIndex + 1) / frameCount);
      if (frameIndex % 8 === 0) await new Promise((resolve) => requestAnimationFrame(resolve));
    }
    source.close();
    await output.finalize();
  } catch (error) {
    if (output.state !== "canceled" && output.state !== "finalized") await output.cancel().catch(() => {});
    throw error;
  } finally {
    disposeMotionResources(resources);
    layoutState.activeOutput = null;
  }
  if (!target.buffer?.byteLength) throw new Error("The layout encoder didn’t produce a video file.");
  const blob = new Blob([target.buffer], { type: "video/mp4" });
  return new File([blob], `framepost-layout-${format.label.replace(":", "x")}.mp4`, { type: "video/mp4", lastModified: Date.now() });
}

function releaseLayoutResult() {
  layoutElements.resultVideo.pause();
  if (layoutState.resultUrl) URL.revokeObjectURL(layoutState.resultUrl);
  layoutState.resultUrl = "";
  layoutState.resultFile = null;
  layoutElements.resultImage.removeAttribute("src");
  layoutElements.resultVideo.removeAttribute("src");
  layoutElements.resultVideo.load();
}

function showLayoutResult(file) {
  releaseLayoutResult();
  layoutState.resultFile = file;
  layoutState.resultUrl = URL.createObjectURL(file);
  const video = file.type.startsWith("video/");
  layoutElements.resultImage.hidden = video;
  layoutElements.resultVideo.hidden = !video;
  if (video) layoutElements.resultVideo.src = layoutState.resultUrl;
  else layoutElements.resultImage.src = layoutState.resultUrl;
  const format = LAYOUT_FORMATS[layoutState.format];
  layoutElements.resultDetails.textContent = `${format.width} × ${format.height} · ${video ? `${LAYOUT_FRAME_RATE} FPS · MP4` : "JPG"} · ${formatLayoutBytes(file.size)}`;
  layoutElements.resultDialog.showModal();
}

function formatLayoutBytes(bytes) {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function downloadLayoutFile(file) {
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = file.name;
  document.body.append(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1800);
}

async function exportLayout() {
  if (!layoutState.items.length || layoutState.busy) return;
  layoutState.busy = true;
  layoutState.cancel = false;
  layoutElements.exportProgress.hidden = false;
  setLayoutProgress(0, layoutHasMotion() ? "Preparing motion layout…" : "Rendering layout…");
  renderLayoutStudio();
  try {
    const file = layoutHasMotion() ? await makeMotionLayout() : await makeStillLayout();
    setLayoutProgress(1, "Layout ready");
    showLayoutResult(file);
  } catch (error) {
    showLayoutToast(error?.name === "AbortError" ? "Layout export canceled." : (error?.message || "Couldn’t export this layout."), 6000);
  } finally {
    layoutState.busy = false;
    layoutState.cancel = false;
    layoutElements.exportProgress.hidden = true;
    renderLayoutStudio();
  }
}

layoutElements.inputEmpty.addEventListener("change", (event) => addLayoutFiles(event.target.files));
layoutElements.inputAdd.addEventListener("change", (event) => addLayoutFiles(event.target.files));
layoutElements.addMedia.addEventListener("click", () => layoutElements.inputAdd.click());
layoutElements.close.addEventListener("click", () => { if (!layoutState.busy) layoutElements.dialog.close(); });

layoutElements.templateOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-layout-template]");
  if (!button || layoutState.busy) return;
  layoutState.template = button.dataset.layoutTemplate;
  layoutElements.templateOptions.querySelectorAll("[data-layout-template]").forEach((option) => {
    const active = option === button;
    option.classList.toggle("active", active);
    option.setAttribute("aria-checked", String(active));
  });
  renderLayoutPreview();
});

layoutElements.formatOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-layout-format]");
  if (!button || layoutState.busy) return;
  layoutState.format = button.dataset.layoutFormat;
  layoutElements.formatOptions.querySelectorAll("[data-layout-format]").forEach((option) => option.classList.toggle("active", option === button));
  renderLayoutPreview();
});

layoutElements.colorOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-layout-color]");
  if (!button || layoutState.busy) return;
  layoutState.color = button.dataset.layoutColor;
  layoutElements.colorOptions.querySelectorAll("[data-layout-color]").forEach((option) => {
    const active = option === button;
    option.classList.toggle("active", active);
    option.setAttribute("aria-checked", String(active));
  });
  renderLayoutPreview();
});

layoutElements.exportButton.addEventListener("click", exportLayout);
layoutElements.cancelExport.addEventListener("click", () => { layoutState.cancel = true; });
layoutElements.closeResult.addEventListener("click", () => { layoutElements.resultVideo.pause(); layoutElements.resultDialog.close(); });
layoutElements.resultDialog.addEventListener("click", (event) => {
  if (event.target === layoutElements.resultDialog) {
    layoutElements.resultVideo.pause();
    layoutElements.resultDialog.close();
  }
});
layoutElements.shareResult.addEventListener("click", async () => {
  const file = layoutState.resultFile;
  if (!file) return;
  try {
    if (navigator.share && navigator.canShare?.({ files: [file] })) {
      await navigator.share({ files: [file], title: "FramePost layout", text: "Mixed-media layout from FramePost" });
    } else {
      downloadLayoutFile(file);
      showLayoutToast("Saved to your Downloads.");
    }
  } catch (error) {
    if (error?.name !== "AbortError") showLayoutToast("Couldn’t open the share sheet.");
  }
});
layoutElements.downloadResult.addEventListener("click", () => {
  if (!layoutState.resultFile) return;
  downloadLayoutFile(layoutState.resultFile);
  showLayoutToast("Saved to your Downloads.");
});

window.addEventListener("pagehide", () => {
  layoutState.items.forEach((item) => URL.revokeObjectURL(item.url));
  releaseLayoutResult();
});

renderLayoutStudio();
