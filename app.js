"use strict";

const FORMATS = {
  portrait: { width: 1080, height: 1350, label: "4x5" },
  square: { width: 1080, height: 1080, label: "1x1" },
  landscape: { width: 1080, height: 566, label: "1.91x1" },
  story: { width: 1080, height: 1920, label: "9x16" }
};

const state = {
  photos: [],
  selectedIndex: 0,
  format: "portrait",
  backdrop: "blur",
  shade: 0.36,
  busy: false,
  deferredInstallPrompt: null,
  renderRequest: 0
};

const elements = {
  emptyState: document.querySelector("#emptyState"),
  workspace: document.querySelector("#workspace"),
  inputs: [document.querySelector("#photoInputEmpty"), document.querySelector("#photoInputAdd")],
  canvas: document.querySelector("#previewCanvas"),
  canvasStage: document.querySelector("#canvasStage"),
  count: document.querySelector("#photoCount"),
  thumbnails: document.querySelector("#thumbnailRow"),
  formatOptions: document.querySelector("#formatOptions"),
  backdropOptions: document.querySelector("#backdropOptions"),
  shadeControl: document.querySelector("#shadeControl"),
  shadeRange: document.querySelector("#shadeRange"),
  shadeValue: document.querySelector("#shadeValue"),
  pixelSize: document.querySelector("#pixelSize"),
  shareAllButton: document.querySelector("#shareAllButton"),
  shareAllLabel: document.querySelector("#shareAllLabel"),
  saveCurrentButton: document.querySelector("#saveCurrentButton"),
  clearButton: document.querySelector("#clearButton"),
  toast: document.querySelector("#toast"),
  helpButton: document.querySelector("#helpButton"),
  installDialog: document.querySelector("#installDialog"),
  closeDialog: document.querySelector("#closeDialog"),
  installButton: document.querySelector("#installButton")
};

const context = elements.canvas.getContext("2d", { alpha: false });
let toastTimer = 0;

function setBusy(isBusy, message = "Working…") {
  state.busy = isBusy;
  elements.shareAllButton.disabled = isBusy;
  elements.saveCurrentButton.disabled = isBusy;
  elements.inputs.forEach((input) => { input.disabled = isBusy; });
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

function updateLayout() {
  const hasPhotos = state.photos.length > 0;
  elements.emptyState.hidden = hasPhotos;
  elements.workspace.hidden = !hasPhotos;
  elements.shareAllLabel.textContent = hasPhotos
    ? `Share ${state.photos.length === 1 ? "Post" : `All ${state.photos.length} Posts`}`
    : "Share All Posts";
}

async function decodePhoto(file) {
  const url = URL.createObjectURL(file);
  const image = new Image();
  image.decoding = "async";
  image.src = url;
  try {
    await image.decode();
    return { id: crypto.randomUUID(), file, url, image };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function addFiles(fileList) {
  const imageFiles = Array.from(fileList).filter((file) => file.type.startsWith("image/"));
  if (!imageFiles.length) return;

  const available = Math.max(0, 20 - state.photos.length);
  if (!available) {
    showToast("FramePost supports up to 20 photos at a time.");
    return;
  }

  setBusy(true, `Loading ${Math.min(available, imageFiles.length)} photo${imageFiles.length === 1 ? "" : "s"}…`);
  const results = await Promise.allSettled(imageFiles.slice(0, available).map(decodePhoto));
  const loaded = results.filter((result) => result.status === "fulfilled").map((result) => result.value);
  state.photos.push(...loaded);
  if (state.photos.length === loaded.length) state.selectedIndex = 0;

  elements.inputs.forEach((input) => { input.value = ""; });
  setBusy(false);
  updateLayout();
  buildThumbnails();
  schedulePreview();

  const failures = results.length - loaded.length;
  if (failures) showToast(`${failures} photo${failures === 1 ? "" : "s"} couldn’t be opened.`);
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
  addButton.addEventListener("click", () => elements.inputs[1].click());
  elements.thumbnails.append(addButton);
}

function getCoverRect(image, width, height, overscan = 0) {
  const targetWidth = width + overscan * 2;
  const targetHeight = height + overscan * 2;
  const scale = Math.max(targetWidth / image.naturalWidth, targetHeight / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight };
}

function getFitRect(image, width, height) {
  const scale = Math.min(width / image.naturalWidth, height / image.naturalHeight);
  const drawWidth = image.naturalWidth * scale;
  const drawHeight = image.naturalHeight * scale;
  return { x: (width - drawWidth) / 2, y: (height - drawHeight) / 2, width: drawWidth, height: drawHeight };
}

function renderPhoto(photo, targetCanvas = elements.canvas) {
  const format = FORMATS[state.format];
  targetCanvas.width = format.width;
  targetCanvas.height = format.height;
  const ctx = targetCanvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";

  if (state.backdrop === "blur") {
    const blur = 48;
    const cover = getCoverRect(photo.image, format.width, format.height, blur * 3);
    ctx.save();
    ctx.filter = `blur(${blur}px)`;
    ctx.drawImage(photo.image, cover.x, cover.y, cover.width, cover.height);
    ctx.restore();
    ctx.fillStyle = `rgba(0, 0, 0, ${state.shade})`;
    ctx.fillRect(0, 0, format.width, format.height);
  } else {
    ctx.fillStyle = state.backdrop === "white" ? "#ffffff" : "#000000";
    ctx.fillRect(0, 0, format.width, format.height);
  }

  const fit = getFitRect(photo.image, format.width, format.height);
  ctx.save();
  ctx.shadowColor = "rgba(0, 0, 0, 0.42)";
  ctx.shadowBlur = 24;
  ctx.shadowOffsetY = 10;
  ctx.drawImage(photo.image, fit.x, fit.y, fit.width, fit.height);
  ctx.restore();
  return targetCanvas;
}

function schedulePreview() {
  cancelAnimationFrame(state.renderRequest);
  state.renderRequest = requestAnimationFrame(() => {
    const photo = state.photos[state.selectedIndex];
    if (!photo) return;
    renderPhoto(photo);
    const format = FORMATS[state.format];
    elements.count.textContent = `${state.selectedIndex + 1} / ${state.photos.length}`;
    elements.pixelSize.textContent = `${format.width} × ${format.height}`;
  });
}

function selectOption(container, selector, selectedValue, dataName) {
  container.querySelectorAll(selector).forEach((button) => {
    const selected = button.dataset[dataName] === selectedValue;
    button.classList.toggle("active", selected);
    button.setAttribute("aria-checked", String(selected));
  });
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => blob ? resolve(blob) : reject(new Error("JPEG export failed.")), "image/jpeg", 0.94);
  });
}

async function makeOutputFile(photo, index) {
  const exportCanvas = document.createElement("canvas");
  renderPhoto(photo, exportCanvas);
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
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function shareFiles(files) {
  if (navigator.share && navigator.canShare?.({ files })) {
    await navigator.share({ files, title: "FramePost exports", text: "Instagram-ready photos from FramePost" });
    return true;
  }
  return false;
}

async function exportCurrent() {
  const photo = state.photos[state.selectedIndex];
  if (!photo || state.busy) return;
  setBusy(true, "Rendering full-size post…");
  try {
    const file = await makeOutputFile(photo, state.selectedIndex);
    if (!(await shareFiles([file]))) {
      downloadFile(file);
      showToast("Saved to your Downloads.");
    }
  } catch (error) {
    if (error?.name !== "AbortError") showToast(error?.message || "Couldn’t export this photo.");
  } finally {
    setBusy(false);
  }
}

async function exportAll() {
  if (!state.photos.length || state.busy) return;
  setBusy(true, `Rendering ${state.photos.length} posts…`);
  try {
    const files = [];
    for (let index = 0; index < state.photos.length; index += 1) {
      files.push(await makeOutputFile(state.photos[index], index));
    }

    if (!(await shareFiles(files))) {
      files.forEach((file, index) => window.setTimeout(() => downloadFile(file), index * 280));
      showToast(`Downloading ${files.length} posts…`, 3000);
    }
  } catch (error) {
    if (error?.name !== "AbortError") showToast(error?.message || "Couldn’t export the photos.");
  } finally {
    setBusy(false);
  }
}

function clearPhotos() {
  state.photos.forEach((photo) => URL.revokeObjectURL(photo.url));
  state.photos = [];
  state.selectedIndex = 0;
  elements.thumbnails.replaceChildren();
  context.clearRect(0, 0, elements.canvas.width, elements.canvas.height);
  updateLayout();
}

elements.inputs.forEach((input) => input.addEventListener("change", (event) => addFiles(event.target.files)));

elements.formatOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-format]");
  if (!button) return;
  state.format = button.dataset.format;
  selectOption(elements.formatOptions, ".segment", state.format, "format");
  schedulePreview();
});

elements.backdropOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-backdrop]");
  if (!button) return;
  state.backdrop = button.dataset.backdrop;
  selectOption(elements.backdropOptions, ".backdrop-option", state.backdrop, "backdrop");
  elements.shadeControl.hidden = state.backdrop !== "blur";
  schedulePreview();
});

elements.shadeRange.addEventListener("input", () => {
  state.shade = Number(elements.shadeRange.value) / 100;
  elements.shadeValue.value = `${elements.shadeRange.value}%`;
  schedulePreview();
});

elements.shareAllButton.addEventListener("click", exportAll);
elements.saveCurrentButton.addEventListener("click", exportCurrent);
elements.clearButton.addEventListener("click", clearPhotos);
elements.helpButton.addEventListener("click", () => elements.installDialog.showModal());
elements.closeDialog.addEventListener("click", () => elements.installDialog.close());
elements.installDialog.addEventListener("click", (event) => {
  if (event.target === elements.installDialog) elements.installDialog.close();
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

window.addEventListener("pagehide", () => state.photos.forEach((photo) => URL.revokeObjectURL(photo.url)));

if ("serviceWorker" in navigator) {
  window.addEventListener("load", () => navigator.serviceWorker.register("sw.js").catch(() => {}));
}

updateLayout();
