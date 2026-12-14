"use strict";

const LAYOUT_FORMATS = {
  portrait: { width: 1080, height: 1350, label: "4:5" },
  square: { width: 1080, height: 1080, label: "1:1" },
  story: { width: 1080, height: 1920, label: "9:16" }
};
const LAYOUT_DURATION = 6;
const LAYOUT_FRAME_RATE = 30;
const MAX_LAYOUT_ITEMS = 4;
const LAYOUT_TEMPLATES = [
  { id: "grid", name: "Grid", category: "clean" },
  { id: "split", name: "Split", category: "clean" },
  { id: "stack", name: "Stack", category: "clean" },
  { id: "focus", name: "Focus", category: "clean" },
  { id: "triptych", name: "Triptych", category: "clean" },
  { id: "bands", name: "Bands", category: "clean" },
  { id: "hero-top", name: "Hero Top", category: "clean" },
  { id: "hero-bottom", name: "Hero Bottom", category: "clean" },
  { id: "sidebar-left", name: "Left Rail", category: "clean" },
  { id: "sidebar-right", name: "Right Rail", category: "clean" },
  { id: "magazine", name: "Magazine", category: "editorial" },
  { id: "editorial", name: "The Edit", category: "editorial" },
  { id: "poster", name: "Poster", category: "editorial" },
  { id: "cover-story", name: "Cover Story", category: "editorial" },
  { id: "minimal-caption", name: "Caption", category: "editorial" },
  { id: "panorama", name: "Panorama", category: "editorial" },
  { id: "contact-sheet", name: "Contact Sheet", category: "editorial" },
  { id: "mosaic-a", name: "Mosaic A", category: "collage" },
  { id: "mosaic-b", name: "Mosaic B", category: "collage" },
  { id: "staggered", name: "Staggered", category: "collage" },
  { id: "overlap", name: "Overlap", category: "collage" },
  { id: "polaroid", name: "Polaroids", category: "collage" },
  { id: "scrapbook", name: "Scrapbook", category: "collage" },
  { id: "diagonal", name: "Diagonal", category: "collage" },
  { id: "torn-paper", name: "Torn Paper", category: "torn" },
  { id: "torn-duo", name: "Torn Duo", category: "torn" },
  { id: "torn-stack", name: "Torn Stack", category: "torn" },
  { id: "ripped-split", name: "Ripped Split", category: "torn" },
  { id: "ripped-trio", name: "Ripped Trio", category: "torn" },
  { id: "paper-rip", name: "Paper Rip", category: "torn" },
  { id: "raw-overlap", name: "Raw Overlap", category: "torn" },
  { id: "zine-layers", name: "Zine Layers", category: "torn" },
  { id: "torn-window", name: "Torn Window", category: "torn" },
  { id: "rough-triptych", name: "Rough Triptych", category: "torn" },
  { id: "edge-strip", name: "Edge Strip", category: "torn" },
  { id: "filmstrip", name: "Filmstrip", category: "torn" }
];

const layoutState = {
  items: [],
  template: "grid",
  category: "all",
  format: "portrait",
  color: "#17141b",
  background: null,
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
  gestureHint: document.querySelector("#layoutGestureHint"),
  templateOptions: document.querySelector("#layoutTemplateOptions"),
  templateCount: document.querySelector("#layoutTemplateCount"),
  categoryOptions: document.querySelector("#layoutCategoryOptions"),
  formatOptions: document.querySelector("#layoutFormatOptions"),
  colorOptions: document.querySelector("#layoutColorOptions"),
  backgroundInput: document.querySelector("#layoutBackgroundInput"),
  chooseBackground: document.querySelector("#chooseLayoutBackground"),
  backgroundThumb: document.querySelector("#layoutBackgroundThumb"),
  clearBackground: document.querySelector("#clearLayoutBackground"),
  mediaTray: document.querySelector("#layoutMediaTray"),
  mediaCount: document.querySelector("#layoutMediaCount"),
  addMedia: document.querySelector("#addLayoutMediaButton"),
  cropEditor: document.querySelector("#layoutCropEditor"),
  selectedLabel: document.querySelector("#layoutSelectedLabel"),
  zoomRange: document.querySelector("#layoutZoomRange"),
  zoomValue: document.querySelector("#layoutZoomValue"),
  xRange: document.querySelector("#layoutXRange"),
  xValue: document.querySelector("#layoutXValue"),
  yRange: document.querySelector("#layoutYRange"),
  yValue: document.querySelector("#layoutYValue"),
  resetCrop: document.querySelector("#resetLayoutCrop"),
  moveLeft: document.querySelector("#moveLayoutLeft"),
  moveRight: document.querySelector("#moveLayoutRight"),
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
      return { kind: "video", file, url, duration: probe.duration, zoom: 1, positionX: 0, positionY: 0 };
    }
    if (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name || "")) {
      throw new Error("Choose a photo, GIF or video.");
    }
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { kind: isGifFile(file) ? "gif" : "image", file, url, image, zoom: 1, positionX: 0, positionY: 0 };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  }
}

async function decodeLayoutBackground(file) {
  if (!file || (!file.type.startsWith("image/") && !/\.(jpe?g|png|webp|gif|heic|heif)$/i.test(file.name || ""))) {
    throw new Error("Choose a photo for the background.");
  }
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.decoding = "async";
    image.src = url;
    await image.decode();
    return { file, url, image };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw new Error("That background photo couldn’t be opened.");
  }
}

function clearLayoutBackground(render = true) {
  if (layoutState.background?.url) URL.revokeObjectURL(layoutState.background.url);
  layoutState.background = null;
  if (render) renderLayoutStudio();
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

function slot(x, y, width, height, extras = {}) {
  return { x, y, width, height, rotation: 0, shape: "rounded", z: 2, ...extras };
}

function equalColumns(count, outer = 0.04, gap = 0.018) {
  const width = (1 - outer * 2 - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => slot(outer + index * (width + gap), outer, width, 1 - outer * 2));
}

function equalRows(count, outer = 0.04, gap = 0.018) {
  const height = (1 - outer * 2 - gap * (count - 1)) / count;
  return Array.from({ length: count }, (_, index) => slot(outer, outer + index * (height + gap), 1 - outer * 2, height));
}

function gridSlots(count, outer = 0.04, gap = 0.018) {
  if (count === 1) return [slot(outer, outer, 1 - outer * 2, 1 - outer * 2)];
  if (count === 2) return equalColumns(2, outer, gap);
  const width = (1 - outer * 2 - gap) / 2;
  const height = (1 - outer * 2 - gap) / 2;
  return Array.from({ length: count }, (_, index) => slot(outer + (index % 2) * (width + gap), outer + Math.floor(index / 2) * (height + gap), width, height));
}

function getLayoutPlan(template, count) {
  const safeCount = Math.max(1, Math.min(MAX_LAYOUT_ITEMS, count));
  let slots = [];
  let decor = [];
  let canvasColor = null;
  const sideStack = (side) => {
    if (safeCount === 1) return [slot(0.04, 0.04, 0.92, 0.92)];
    const rows = safeCount - 1;
    const gap = 0.02;
    const rowHeight = (0.9 - gap * (rows - 1)) / rows;
    const mainX = side === "left" ? 0.05 : 0.47;
    const railX = side === "left" ? 0.45 : 0.05;
    return [
      slot(mainX, 0.05, 0.5, 0.9),
      ...Array.from({ length: rows }, (_, index) => slot(railX, 0.05 + index * (rowHeight + gap), 0.38, rowHeight))
    ];
  };

  switch (template) {
    case "split": slots = equalColumns(safeCount); break;
    case "stack": slots = equalRows(safeCount); break;
    case "focus": slots = sideStack("left"); break;
    case "sidebar-left": slots = sideStack("right"); break;
    case "sidebar-right": slots = sideStack("left"); break;
    case "triptych": slots = equalColumns(safeCount, 0.055, 0.026); break;
    case "bands": slots = equalRows(safeCount, 0.055, 0.026); break;
    case "hero-top": {
      if (safeCount === 1) slots = gridSlots(1);
      else {
        const bottom = equalColumns(safeCount - 1, 0.05, 0.02).map((entry) => ({ ...entry, y: 0.69, height: 0.26 }));
        slots = [slot(0.05, 0.05, 0.9, 0.61), ...bottom];
      }
      break;
    }
    case "hero-bottom": {
      if (safeCount === 1) slots = gridSlots(1);
      else {
        const top = equalColumns(safeCount - 1, 0.05, 0.02).map((entry) => ({ ...entry, y: 0.05, height: 0.26 }));
        slots = [...top, slot(0.05, 0.34, 0.9, 0.61)];
      }
      break;
    }
    case "magazine":
      slots = [
        slot(0.055, 0.08, 0.62, 0.72),
        slot(0.58, 0.5, 0.36, 0.38, { rotation: 2, z: 3 }),
        slot(0.7, 0.09, 0.24, 0.31, { rotation: -2, z: 3 }),
        slot(0.08, 0.73, 0.3, 0.2, { rotation: -3, z: 4 })
      ];
      decor = [
        { type: "text", text: "FRAME\nPOST", x: 0.055, y: 0.82, width: 0.46, height: 0.15, size: 0.07, z: 5 },
        { type: "line", x: 0.7, y: 0.045, width: 0.24, height: 0.002, z: 5 }
      ];
      break;
    case "editorial":
      slots = safeCount === 1 ? [slot(0.08, 0.15, 0.84, 0.7)] : [slot(0.07, 0.13, 0.86, 0.52), ...equalColumns(safeCount - 1, 0.07, 0.025).map((entry) => ({ ...entry, y: 0.7, height: 0.2 }))];
      decor = [{ type: "text", text: "THE EDIT", x: 0.07, y: 0.045, width: 0.55, height: 0.07, size: 0.055, z: 5 }, { type: "line", x: 0.07, y: 0.94, width: 0.86, height: 0.002, z: 5 }];
      break;
    case "poster":
      slots = [slot(0.055, 0.24, 0.89, 0.69), ...equalColumns(Math.max(1, safeCount - 1), 0.055, 0.02).map((entry) => ({ ...entry, y: 0.06, height: 0.14 }))].slice(0, safeCount);
      decor = [{ type: "text", text: "LIVE", x: 0.05, y: 0.01, width: 0.85, height: 0.2, size: 0.16, z: 1, opacity: 0.25 }];
      break;
    case "cover-story":
      slots = [slot(0.12, 0.09, 0.76, 0.82, { shape: "arch" }), slot(0.05, 0.67, 0.25, 0.25, { shape: "circle", z: 4 }), slot(0.7, 0.67, 0.25, 0.25, { shape: "circle", z: 4 }), slot(0.38, 0.7, 0.24, 0.22, { z: 4 })];
      decor = [{ type: "text", text: "ISSUE 01", x: 0.32, y: 0.025, width: 0.36, height: 0.05, size: 0.04, z: 5 }];
      break;
    case "minimal-caption":
      slots = [slot(0.08, 0.08, 0.84, 0.7), ...equalColumns(Math.max(1, safeCount - 1), 0.08, 0.025).map((entry) => ({ ...entry, y: 0.81, height: 0.11 }))].slice(0, safeCount);
      decor = [{ type: "text", text: "A MOMENT / 01", x: 0.08, y: 0.79, width: 0.5, height: 0.05, size: 0.027, z: 5 }];
      break;
    case "panorama":
      slots = [slot(0.05, 0.32, 0.9, 0.36), slot(0.05, 0.07, 0.42, 0.2), slot(0.53, 0.73, 0.42, 0.2), slot(0.05, 0.73, 0.3, 0.2)].slice(0, safeCount);
      decor = [{ type: "text", text: "WIDE / 01", x: 0.52, y: 0.09, width: 0.43, height: 0.08, size: 0.045, z: 5 }];
      break;
    case "contact-sheet":
      slots = gridSlots(safeCount, 0.085, 0.055).map((entry, index) => ({ ...entry, frame: "polaroid", rotation: index % 2 ? 1 : -1 }));
      decor = [{ type: "text", text: "CONTACT / 001", x: 0.085, y: 0.025, width: 0.5, height: 0.05, size: 0.035, z: 5 }];
      break;
    case "mosaic-a": slots = sideStack("right"); break;
    case "mosaic-b": {
      if (safeCount === 1) slots = gridSlots(1);
      else slots = [slot(0.05, 0.05, 0.9, 0.56), ...equalColumns(safeCount - 1, 0.05, 0.02).map((entry) => ({ ...entry, y: 0.64, height: 0.31 }))];
      break;
    }
    case "staggered":
      slots = Array.from({ length: safeCount }, (_, index) => slot(index % 2 ? 0.22 : 0.06, 0.05 + index * (0.9 / safeCount), 0.72, 0.72 / safeCount, { rotation: index % 2 ? 1.5 : -1.5 }));
      break;
    case "overlap":
      slots = [slot(0.08, 0.08, 0.62, 0.62, { rotation: -6, z: 2 }), slot(0.31, 0.28, 0.62, 0.62, { rotation: 5, z: 3 }), slot(0.06, 0.54, 0.48, 0.38, { rotation: -2, z: 4 }), slot(0.53, 0.05, 0.39, 0.32, { rotation: 7, z: 5 })];
      break;
    case "polaroid":
      slots = [slot(0.1, 0.08, 0.62, 0.58, { rotation: -7, frame: "polaroid", z: 2 }), slot(0.31, 0.3, 0.59, 0.58, { rotation: 6, frame: "polaroid", z: 3 }), slot(0.06, 0.61, 0.44, 0.31, { rotation: -3, frame: "polaroid", z: 4 }), slot(0.58, 0.07, 0.34, 0.3, { rotation: 4, frame: "polaroid", z: 5 })];
      break;
    case "scrapbook":
      slots = [slot(0.08, 0.08, 0.58, 0.52, { rotation: -5, frame: "polaroid" }), slot(0.4, 0.39, 0.52, 0.5, { rotation: 4, frame: "polaroid", z: 3 }), slot(0.06, 0.64, 0.37, 0.29, { rotation: -2, frame: "polaroid", z: 4 }), slot(0.65, 0.07, 0.29, 0.27, { rotation: 7, frame: "polaroid", z: 4 })];
      decor = slots.slice(0, safeCount).map((entry, index) => ({ type: "tape", x: entry.x + entry.width * 0.28, y: entry.y - 0.015, width: entry.width * 0.42, height: 0.045, rotation: index % 2 ? 5 : -4, z: 7 }));
      break;
    case "diagonal": slots = equalColumns(safeCount, 0.035, -0.015).map((entry, index) => ({ ...entry, shape: "diagonal", rotation: index % 2 ? 1 : -1 })); break;
    case "torn-paper":
      slots = [slot(0.06, 0.07, 0.88, 0.84, { shape: "torn" }), slot(0.54, 0.52, 0.4, 0.38, { shape: "torn", rotation: 3, z: 4 }), slot(0.06, 0.65, 0.38, 0.28, { shape: "torn", rotation: -3, z: 5 }), slot(0.65, 0.08, 0.28, 0.28, { shape: "torn", rotation: 4, z: 5 })];
      decor = [{ type: "paper", x: 0.03, y: 0.04, width: 0.94, height: 0.9, rotation: -1, z: 1 }];
      break;
    case "torn-duo": slots = equalColumns(safeCount, 0.035, -0.018).map((entry, index) => ({ ...entry, shape: "torn", rotation: index % 2 ? 1.2 : -1.2 })); break;
    case "torn-stack": slots = equalRows(safeCount, 0.035, -0.012).map((entry, index) => ({ ...entry, shape: "torn", rotation: index % 2 ? -1 : 1 })); break;
    case "ripped-split":
      slots = equalRows(safeCount, 0.015, -0.022).map((entry, index) => ({ ...entry, shape: "torn", rotation: index % 2 ? 0.5 : -0.4, z: 2 + index }));
      break;
    case "ripped-trio":
      slots = [
        slot(0.02, 0.02, 0.96, 0.5, { shape: "torn", rotation: -0.6 }),
        slot(0.01, 0.49, 0.55, 0.49, { shape: "torn", rotation: 0.7, z: 3 }),
        slot(0.53, 0.48, 0.47, 0.5, { shape: "torn", rotation: -0.8, z: 4 }),
        slot(0.35, 0.35, 0.34, 0.3, { shape: "torn", rotation: 4, z: 5 })
      ];
      break;
    case "paper-rip":
      canvasColor = "#c7b8b5";
      slots = [
        slot(0.075, 0.07, 0.85, 0.43, { shape: "torn", frame: "paper", rotation: -1.2, z: 3 }),
        slot(0.055, 0.48, 0.89, 0.45, { shape: "torn", frame: "paper", rotation: 0.7, z: 4 }),
        slot(0.61, 0.07, 0.31, 0.27, { shape: "torn", frame: "paper", rotation: 4, z: 5 }),
        slot(0.08, 0.7, 0.32, 0.23, { shape: "torn", frame: "paper", rotation: -4, z: 6 })
      ];
      decor = [{ type: "paper", x: 0.025, y: 0.025, width: 0.95, height: 0.95, rotation: -0.5, z: 1 }];
      break;
    case "raw-overlap":
      slots = [
        slot(0.055, 0.07, 0.76, 0.48, { shape: "torn", frame: "paper", rotation: -5, z: 2 }),
        slot(0.16, 0.42, 0.79, 0.5, { shape: "torn", frame: "paper", rotation: 4, z: 3 }),
        slot(0.58, 0.08, 0.35, 0.29, { shape: "torn", frame: "paper", rotation: 7, z: 4 }),
        slot(0.04, 0.67, 0.38, 0.27, { shape: "torn", frame: "paper", rotation: -7, z: 5 })
      ];
      decor = [{ type: "paper", x: 0.01, y: 0.03, width: 0.98, height: 0.94, rotation: 1, z: 1 }];
      break;
    case "zine-layers":
      slots = [
        slot(0.02, 0.02, 0.96, 0.96, { shape: "torn", z: 2 }),
        slot(0.055, 0.055, 0.39, 0.29, { frame: "paper", rotation: -2, z: 4 }),
        slot(0.48, 0.07, 0.47, 0.27, { frame: "paper", rotation: 1.5, z: 4 }),
        slot(0.07, 0.72, 0.86, 0.23, { shape: "torn", frame: "paper", rotation: -1, z: 5 })
      ];
      decor = [{ type: "paper", x: -0.02, y: 0.44, width: 1.04, height: 0.18, rotation: 1.5, z: 3 }];
      break;
    case "torn-window":
      slots = [
        slot(0.02, 0.02, 0.96, 0.96, { shape: "torn", z: 2 }),
        slot(0.075, 0.075, 0.85, 0.29, { shape: "torn", frame: "paper", rotation: -1, z: 4 }),
        slot(0.075, 0.68, 0.85, 0.25, { shape: "torn", frame: "paper", rotation: 1.2, z: 4 }),
        slot(0.61, 0.38, 0.31, 0.25, { shape: "torn", frame: "paper", rotation: 4, z: 5 })
      ];
      break;
    case "rough-triptych":
      slots = [
        slot(0.035, 0.035, 0.4, 0.42, { shape: "torn", rotation: -1, z: 2 }),
        slot(0.43, 0.03, 0.535, 0.43, { shape: "torn", rotation: 0.8, z: 3 }),
        slot(0.025, 0.44, 0.95, 0.53, { shape: "torn", rotation: -0.5, z: 4 }),
        slot(0.64, 0.67, 0.31, 0.27, { shape: "torn", frame: "paper", rotation: 5, z: 5 })
      ];
      break;
    case "edge-strip":
      slots = [
        slot(0.02, 0.02, 0.96, 0.96, { shape: "torn", z: 2 }),
        slot(0.03, 0.59, 0.94, 0.26, { shape: "torn", frame: "paper", rotation: -1.5, z: 4 }),
        slot(0.05, 0.08, 0.42, 0.25, { shape: "torn", frame: "paper", rotation: 3, z: 5 }),
        slot(0.58, 0.1, 0.36, 0.22, { shape: "torn", frame: "paper", rotation: -4, z: 5 })
      ];
      break;
    case "filmstrip":
      canvasColor = "#080808";
      slots = equalRows(safeCount, 0.095, 0.04).map((entry) => ({ ...entry, x: 0.12, width: 0.76, shape: "rounded" }));
      for (let index = 0; index < 11; index += 1) {
        decor.push({ type: "sprocket", x: 0.025, y: 0.035 + index * 0.087, width: 0.045, height: 0.035, z: 5 });
        decor.push({ type: "sprocket", x: 0.93, y: 0.035 + index * 0.087, width: 0.045, height: 0.035, z: 5 });
      }
      decor.push({ type: "text", text: "FRAME 01", x: 0.12, y: 0.02, width: 0.3, height: 0.04, size: 0.025, z: 5 });
      break;
    case "grid":
    default: slots = gridSlots(safeCount); break;
  }
  return { slots: slots.slice(0, safeCount), decor, canvasColor };
}

function mediaTransformStyle(item) {
  const zoom = item?.zoom || 1;
  const x = item?.positionX || 0;
  const y = item?.positionY || 0;
  const translateX = -x * Math.max(0.08, zoom - 1) * 0.34;
  const translateY = -y * Math.max(0.08, zoom - 1) * 0.34;
  return {
    objectPosition: `${50 + x / 2}% ${50 + y / 2}%`,
    transform: `translate(${translateX}%, ${translateY}%) scale(${zoom})`
  };
}

function clampLayoutValue(value, minimum, maximum) {
  return Math.min(maximum, Math.max(minimum, value));
}

function setLayoutSelection(index) {
  layoutState.selectedIndex = index;
  layoutElements.preview.querySelectorAll(".layout-slot").forEach((slotElement, slotIndex) => slotElement.classList.toggle("selected", slotIndex === index));
  layoutElements.mediaTray.querySelectorAll(".layout-media-thumb").forEach((thumb, thumbIndex) => thumb.classList.toggle("selected", thumbIndex === index));
  renderCropEditor();
}

function applyLayoutGesturePreview(slotElement, item) {
  const media = Array.from(slotElement.children).find((child) => child.matches("img,video"));
  if (!media) return;
  const mediaStyle = mediaTransformStyle(item);
  media.style.objectPosition = mediaStyle.objectPosition;
  media.style.transform = mediaStyle.transform;
}

function attachLayoutGestures(slotElement, index) {
  const pointers = new Map();
  let gestureStart = null;
  let gestureMoved = false;
  let suppressClickUntil = 0;

  const pointDistance = (first, second) => Math.hypot(second.x - first.x, second.y - first.y);
  const pointCenter = (first, second = first) => ({ x: (first.x + second.x) / 2, y: (first.y + second.y) / 2 });
  const beginGesture = () => {
    const item = layoutState.items[index];
    const points = Array.from(pointers.values());
    if (!item || !points.length) return;
    const center = pointCenter(points[0], points[1]);
    gestureStart = {
      mode: points.length > 1 ? "pinch" : "pan",
      center,
      distance: points.length > 1 ? Math.max(1, pointDistance(points[0], points[1])) : 1,
      zoom: item.zoom || 1,
      positionX: item.positionX || 0,
      positionY: item.positionY || 0
    };
  };

  const updateGesture = (event) => {
    if (!pointers.has(event.pointerId) || layoutState.busy) return;
    event.preventDefault();
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    const item = layoutState.items[index];
    const points = Array.from(pointers.values());
    if (!item || !points.length) return;
    const nextMode = points.length > 1 ? "pinch" : "pan";
    if (!gestureStart || gestureStart.mode !== nextMode) beginGesture();
    if (!gestureStart) return;
    const rect = slotElement.getBoundingClientRect();
    const center = pointCenter(points[0], points[1]);
    const movementScale = 125;
    item.positionX = clampLayoutValue(gestureStart.positionX - ((center.x - gestureStart.center.x) / Math.max(1, rect.width)) * movementScale, -100, 100);
    item.positionY = clampLayoutValue(gestureStart.positionY - ((center.y - gestureStart.center.y) / Math.max(1, rect.height)) * movementScale, -100, 100);
    if (nextMode === "pinch") {
      item.zoom = clampLayoutValue(gestureStart.zoom * (pointDistance(points[0], points[1]) / gestureStart.distance), 1, 3);
    }
    gestureMoved = true;
    applyLayoutGesturePreview(slotElement, item);
    renderCropEditor();
  };

  const finishGesture = (event) => {
    if (!pointers.has(event.pointerId)) return;
    pointers.delete(event.pointerId);
    try {
      if (slotElement.hasPointerCapture?.(event.pointerId)) slotElement.releasePointerCapture(event.pointerId);
    } catch {}
    if (pointers.size) beginGesture();
    else {
      gestureStart = null;
      if (gestureMoved) suppressClickUntil = performance.now() + 400;
      gestureMoved = false;
    }
  };

  slotElement.addEventListener("pointerdown", (event) => {
    if (layoutState.busy || !layoutState.items[index]) return;
    event.preventDefault();
    setLayoutSelection(index);
    pointers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    try { slotElement.setPointerCapture?.(event.pointerId); } catch {}
    beginGesture();
  });
  slotElement.addEventListener("pointermove", updateGesture);
  slotElement.addEventListener("pointerup", finishGesture);
  slotElement.addEventListener("pointercancel", finishGesture);
  slotElement.addEventListener("click", () => {
    if (layoutState.busy || performance.now() < suppressClickUntil) return;
    layoutState.selectedIndex = index;
    renderLayoutStudio();
  });
}

function appendPreviewDecor(preview, decor, canvasColor) {
  decor.forEach((entry) => {
    const element = document.createElement("div");
    element.className = `layout-decor ${entry.type}`;
    element.style.left = `${entry.x * 100}%`;
    element.style.top = `${entry.y * 100}%`;
    element.style.width = `${entry.width * 100}%`;
    element.style.height = `${entry.height * 100}%`;
    element.style.zIndex = String(entry.z || 1);
    element.style.opacity = String(entry.opacity ?? 1);
    if (entry.rotation) element.style.transform = `rotate(${entry.rotation}deg)`;
    if (entry.type === "text") {
      element.textContent = entry.text;
      element.style.whiteSpace = "pre-line";
      element.style.fontSize = `${Math.max(0.55, entry.size * 12)}rem`;
      element.style.color = entry.color || getContrastColor(canvasColor);
    }
    if (entry.type === "line") element.style.color = entry.color || getContrastColor(canvasColor);
    preview.append(element);
  });
}

function renderLayoutPreview() {
  const preview = layoutElements.preview;
  preview.replaceChildren();
  preview.className = `layout-preview template-${layoutState.template}${layoutState.format === "square" ? " layout-square" : ""}${layoutState.format === "story" ? " layout-story" : ""}`;
  const slotCount = Math.max(layoutState.items.length, 1);
  const plan = getLayoutPlan(layoutState.template, slotCount);
  const canvasColor = plan.canvasColor || layoutState.color;
  preview.style.setProperty("--layout-bg", canvasColor);
  preview.style.backgroundImage = layoutState.background ? `url("${layoutState.background.url}")` : "";
  preview.style.backgroundPosition = "center";
  preview.style.backgroundSize = "cover";
  appendPreviewDecor(preview, plan.decor.filter((entry) => (entry.z || 1) < 2), canvasColor);
  plan.slots.forEach((entry, index) => {
    const slotElement = document.createElement("div");
    slotElement.className = `layout-slot shape-${entry.shape}${entry.frame ? ` frame-${entry.frame}` : ""}${layoutState.selectedIndex === index ? " selected" : ""}`;
    slotElement.style.left = `${entry.x * 100}%`;
    slotElement.style.top = `${entry.y * 100}%`;
    slotElement.style.width = `${entry.width * 100}%`;
    slotElement.style.height = `${entry.height * 100}%`;
    slotElement.style.zIndex = String(entry.z || 2);
    slotElement.style.transform = `rotate(${entry.rotation || 0}deg)`;
    const item = layoutState.items[index];
    if (item) {
      const media = createPreviewMedia(item);
      const mediaStyle = mediaTransformStyle(item);
      media.style.objectPosition = mediaStyle.objectPosition;
      media.style.transform = mediaStyle.transform;
      slotElement.append(media);
      const number = document.createElement("span");
      number.className = "layout-slot-index";
      number.textContent = String(index + 1);
      const kind = document.createElement("span");
      kind.className = "layout-media-kind";
      kind.textContent = layoutKindLabel(item);
      slotElement.append(number, kind);
      slotElement.tabIndex = 0;
      slotElement.setAttribute("role", "button");
      slotElement.setAttribute("aria-label", `Edit tile ${index + 1}. Drag to move; pinch to resize.`);
      attachLayoutGestures(slotElement, index);
      slotElement.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); slotElement.click(); } });
    } else {
      const empty = document.createElement("span");
      empty.className = "layout-slot-empty";
      empty.textContent = "+";
      slotElement.append(empty);
    }
    preview.append(slotElement);
  });
  appendPreviewDecor(preview, plan.decor.filter((entry) => (entry.z || 1) >= 2), canvasColor);
  const format = LAYOUT_FORMATS[layoutState.format];
  layoutElements.previewBadge.textContent = `${format.label} · ${layoutHasMotion() ? "MOTION" : "STILL"}`;
}

function renderTemplateOptions() {
  layoutElements.templateOptions.replaceChildren();
  layoutElements.templateCount.textContent = `${LAYOUT_TEMPLATES.length} styles`;
  const templates = LAYOUT_TEMPLATES.filter((template) => layoutState.category === "all" || template.category === layoutState.category);
  templates.forEach((template) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = `layout-template${layoutState.template === template.id ? " active" : ""}`;
    button.dataset.layoutTemplate = template.id;
    button.setAttribute("role", "radio");
    button.setAttribute("aria-checked", String(layoutState.template === template.id));
    const miniature = document.createElement("span");
    miniature.className = "layout-template-mini";
    const plan = getLayoutPlan(template.id, 4);
    miniature.style.background = plan.canvasColor || "rgba(255,255,255,.025)";
    plan.slots.forEach((entry) => {
      const tile = document.createElement("i");
      tile.style.left = `${entry.x * 100}%`;
      tile.style.top = `${entry.y * 100}%`;
      tile.style.width = `${entry.width * 100}%`;
      tile.style.height = `${entry.height * 100}%`;
      tile.style.transform = `rotate(${entry.rotation || 0}deg)`;
      tile.style.borderRadius = entry.shape === "circle" ? "50%" : entry.shape === "torn" ? "0" : "2px";
      miniature.append(tile);
    });
    const label = document.createElement("strong");
    label.textContent = template.name;
    button.append(miniature, label);
    layoutElements.templateOptions.append(button);
  });
}

function renderLayoutTray() {
  layoutElements.mediaTray.replaceChildren();
  layoutState.items.forEach((item, index) => {
    const button = document.createElement("div");
    button.className = `layout-media-thumb${layoutState.selectedIndex === index ? " selected" : ""}`;
    button.tabIndex = 0;
    button.setAttribute("role", "button");
    button.setAttribute("aria-label", `Edit media ${index + 1}`);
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
      if (!layoutState.items.length) layoutState.selectedIndex = -1;
      else if (layoutState.selectedIndex >= layoutState.items.length) layoutState.selectedIndex = layoutState.items.length - 1;
      else if (layoutState.selectedIndex > index) layoutState.selectedIndex -= 1;
      renderLayoutStudio();
    });
    button.append(kind, remove);
    button.addEventListener("click", () => { if (!layoutState.busy) { layoutState.selectedIndex = index; renderLayoutStudio(); } });
    button.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); button.click(); } });
    layoutElements.mediaTray.append(button);
  });
  layoutElements.mediaCount.textContent = `${layoutState.items.length} / ${MAX_LAYOUT_ITEMS}`;
}

function positionLabel(value, negative, positive) {
  if (Math.abs(value) < 2) return "Center";
  return `${value < 0 ? negative : positive} ${Math.round(Math.abs(value))}%`;
}

function renderCropEditor() {
  const item = layoutState.items[layoutState.selectedIndex];
  layoutElements.cropEditor.hidden = !item;
  if (!item) return;
  layoutElements.selectedLabel.textContent = `Tile ${layoutState.selectedIndex + 1} · ${layoutKindLabel(item)}`;
  layoutElements.zoomRange.value = String(Math.round((item.zoom || 1) * 100));
  layoutElements.xRange.value = String(item.positionX || 0);
  layoutElements.yRange.value = String(item.positionY || 0);
  layoutElements.zoomValue.value = `${layoutElements.zoomRange.value}%`;
  layoutElements.xValue.value = positionLabel(item.positionX || 0, "Left", "Right");
  layoutElements.yValue.value = positionLabel(item.positionY || 0, "Up", "Down");
  [layoutElements.zoomRange, layoutElements.xRange, layoutElements.yRange, layoutElements.resetCrop].forEach((control) => { control.disabled = layoutState.busy; });
  layoutElements.moveLeft.disabled = layoutState.busy || layoutState.selectedIndex <= 0;
  layoutElements.moveRight.disabled = layoutState.busy || layoutState.selectedIndex >= layoutState.items.length - 1;
}

function renderBackgroundControls() {
  const hasBackground = Boolean(layoutState.background);
  layoutElements.chooseBackground.classList.toggle("active", hasBackground);
  layoutElements.chooseBackground.setAttribute("aria-pressed", String(hasBackground));
  layoutElements.chooseBackground.disabled = layoutState.busy;
  layoutElements.backgroundThumb.textContent = hasBackground ? "" : "+";
  layoutElements.backgroundThumb.style.backgroundImage = hasBackground ? `url("${layoutState.background.url}")` : "";
  layoutElements.clearBackground.hidden = !hasBackground;
  layoutElements.clearBackground.disabled = layoutState.busy;
  layoutElements.colorOptions.querySelectorAll("[data-layout-color]").forEach((option) => {
    const active = !hasBackground && option.dataset.layoutColor === layoutState.color;
    option.classList.toggle("active", active);
    option.setAttribute("aria-checked", String(active));
  });
}

function renderLayoutStudio() {
  renderLayoutPreview();
  renderTemplateOptions();
  renderLayoutTray();
  renderCropEditor();
  renderBackgroundControls();
  layoutElements.gestureHint.hidden = !layoutState.items.length;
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
  if (layoutState.selectedIndex < 0 && layoutState.items.length) layoutState.selectedIndex = 0;
  layoutState.busy = false;
  layoutElements.inputEmpty.value = "";
  layoutElements.inputAdd.value = "";
  renderLayoutStudio();
  if (!layoutElements.dialog.open && loaded.length) layoutElements.dialog.showModal();
  const failed = results.length - loaded.length;
  if (failed) showLayoutToast(`${failed} item${failed === 1 ? "" : "s"} couldn’t be opened.`, 5000);
  else layoutElements.toast.classList.remove("visible");
}

function getDrawableSize(source) {
  return {
    width: source.displayWidth || source.videoWidth || source.naturalWidth || source.width,
    height: source.displayHeight || source.videoHeight || source.naturalHeight || source.height
  };
}

function getContrastColor(color) {
  const value = color?.replace("#", "") || "17141b";
  const normalized = value.length === 3 ? value.split("").map((character) => character + character).join("") : value;
  const red = parseInt(normalized.slice(0, 2), 16) || 0;
  const green = parseInt(normalized.slice(2, 4), 16) || 0;
  const blue = parseInt(normalized.slice(4, 6), 16) || 0;
  return (red * 299 + green * 587 + blue * 114) / 1000 > 160 ? "#17141b" : "#ffffff";
}

function addTornPath(ctx, rect) {
  const { x, y, width, height } = rect;
  const jitter = [0.015, -0.008, 0.012, -0.014, 0.006, -0.01, 0.014, -0.004];
  const steps = 12;
  ctx.moveTo(x, y + height * jitter[0]);
  for (let index = 0; index <= steps; index += 1) ctx.lineTo(x + width * index / steps, y + height * jitter[index % jitter.length]);
  for (let index = 0; index <= steps; index += 1) ctx.lineTo(x + width + width * jitter[index % jitter.length], y + height * index / steps);
  for (let index = steps; index >= 0; index -= 1) ctx.lineTo(x + width * index / steps, y + height + height * jitter[(index + 3) % jitter.length]);
  for (let index = steps; index >= 0; index -= 1) ctx.lineTo(x + width * jitter[(index + 5) % jitter.length], y + height * index / steps);
  ctx.closePath();
}

function addSlotPath(ctx, rect, shape) {
  ctx.beginPath();
  if (shape === "circle") {
    ctx.ellipse(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width / 2, rect.height / 2, 0, 0, Math.PI * 2);
  } else if (shape === "arch") {
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, [rect.width / 2, rect.width / 2, 14, 14]);
  } else if (shape === "diagonal") {
    ctx.moveTo(rect.x + rect.width * 0.1, rect.y);
    ctx.lineTo(rect.x + rect.width, rect.y);
    ctx.lineTo(rect.x + rect.width * 0.9, rect.y + rect.height);
    ctx.lineTo(rect.x, rect.y + rect.height);
    ctx.closePath();
  } else if (shape === "torn") {
    addTornPath(ctx, rect);
  } else {
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, Math.max(8, Math.min(rect.width, rect.height) * 0.035));
  }
}

function drawLayoutCover(ctx, source, rect, item, draw = null) {
  const size = getDrawableSize(source);
  const zoom = item?.zoom || 1;
  const scale = Math.max(rect.width / size.width, rect.height / size.height) * zoom;
  const width = size.width * scale;
  const height = size.height * scale;
  const maxPanX = Math.max(0, (width - rect.width) / 2);
  const maxPanY = Math.max(0, (height - rect.height) / 2);
  const x = rect.x + (rect.width - width) / 2 - maxPanX * (item?.positionX || 0) / 100;
  const y = rect.y + (rect.height - height) / 2 - maxPanY * (item?.positionY || 0) / 100;
  if (draw) draw(ctx, x, y, width, height);
  else ctx.drawImage(source, x, y, width, height);
}

function drawLayoutSlot(ctx, source, entry, item, canvasWidth, canvasHeight) {
  const width = entry.width * canvasWidth;
  const height = entry.height * canvasHeight;
  const centerX = (entry.x + entry.width / 2) * canvasWidth;
  const centerY = (entry.y + entry.height / 2) * canvasHeight;
  const rect = { x: -width / 2, y: -height / 2, width, height };
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.rotate((entry.rotation || 0) * Math.PI / 180);
  if (entry.frame === "polaroid" || entry.frame === "paper") {
    const border = Math.max(5, width * 0.028);
    ctx.fillStyle = entry.frame === "paper" ? "#f5f0e8" : "#ffffff";
    ctx.shadowColor = "rgba(0,0,0,.34)";
    ctx.shadowBlur = Math.max(12, width * 0.06);
    ctx.shadowOffsetY = Math.max(5, height * 0.025);
    const bottomBorder = entry.frame === "polaroid" ? border * 3.2 : border;
    ctx.fillRect(rect.x - border, rect.y - border, rect.width + border * 2, rect.height + border + bottomBorder);
  }
  addSlotPath(ctx, rect, entry.shape);
  ctx.fillStyle = "#111111";
  ctx.shadowColor = "rgba(0,0,0,.22)";
  ctx.shadowBlur = Math.max(8, width * 0.035);
  ctx.shadowOffsetY = Math.max(3, height * 0.018);
  ctx.fill();
  ctx.shadowColor = "transparent";
  addSlotPath(ctx, rect, entry.shape);
  ctx.clip();
  if (source.kind === "sample") {
    drawLayoutCover(ctx, source.value, rect, item, (target, x, y, drawWidth, drawHeight) => source.value.draw(target, x, y, drawWidth, drawHeight));
  } else {
    drawLayoutCover(ctx, source.value, rect, item);
  }
  ctx.restore();
}

function drawCanvasDecor(ctx, entries, canvasWidth, canvasHeight, color) {
  entries.forEach((entry) => {
    const x = entry.x * canvasWidth;
    const y = entry.y * canvasHeight;
    const width = entry.width * canvasWidth;
    const height = entry.height * canvasHeight;
    ctx.save();
    ctx.globalAlpha = entry.opacity ?? 1;
    ctx.translate(x + width / 2, y + height / 2);
    ctx.rotate((entry.rotation || 0) * Math.PI / 180);
    if (entry.type === "text") {
      ctx.fillStyle = entry.color || getContrastColor(color);
      ctx.font = `900 ${Math.max(12, canvasWidth * entry.size)}px Inter, Arial, sans-serif`;
      ctx.textBaseline = "top";
      entry.text.split("\n").forEach((line, index) => ctx.fillText(line, -width / 2, -height / 2 + index * canvasWidth * entry.size * 0.84, width));
    } else if (entry.type === "line") {
      ctx.fillStyle = entry.color || getContrastColor(color);
      ctx.fillRect(-width / 2, -height / 2, width, Math.max(2, height));
    } else if (entry.type === "paper") {
      ctx.fillStyle = "#f4efe6";
      ctx.shadowColor = "rgba(0,0,0,.22)";
      ctx.shadowBlur = canvasWidth * 0.025;
      ctx.beginPath();
      addTornPath(ctx, { x: -width / 2, y: -height / 2, width, height });
      ctx.fill();
    } else if (entry.type === "tape") {
      ctx.fillStyle = "rgba(239,216,154,.86)";
      ctx.fillRect(-width / 2, -height / 2, width, height);
    } else if (entry.type === "sprocket") {
      ctx.fillStyle = "rgba(255,255,255,.72)";
      ctx.roundRect(-width / 2, -height / 2, width, height, Math.max(2, width * 0.15));
      ctx.fill();
    }
    ctx.restore();
  });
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
  const plan = getLayoutPlan(layoutState.template, sources.length);
  const canvasColor = plan.canvasColor || layoutState.color;
  ctx.fillStyle = canvasColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (layoutState.background?.image) {
    drawLayoutCover(ctx, layoutState.background.image, { x: 0, y: 0, width: canvas.width, height: canvas.height }, null);
  }
  drawCanvasDecor(ctx, plan.decor.filter((entry) => (entry.z || 1) < 2), canvas.width, canvas.height, canvasColor);
  plan.slots
    .map((entry, index) => ({ entry, index, source: sources[index] }))
    .filter(({ source }) => source)
    .sort((a, b) => (a.entry.z || 2) - (b.entry.z || 2))
    .forEach(({ entry, index, source }) => drawLayoutSlot(ctx, source, entry, layoutState.items[index], canvas.width, canvas.height));
  drawCanvasDecor(ctx, plan.decor.filter((entry) => (entry.z || 1) >= 2), canvas.width, canvas.height, canvasColor);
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

layoutElements.categoryOptions.addEventListener("click", (event) => {
  const button = event.target.closest("[data-layout-category]");
  if (!button || layoutState.busy) return;
  layoutState.category = button.dataset.layoutCategory;
  layoutElements.categoryOptions.querySelectorAll("[data-layout-category]").forEach((option) => option.classList.toggle("active", option === button));
  renderTemplateOptions();
});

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

function updateSelectedCrop() {
  const item = layoutState.items[layoutState.selectedIndex];
  if (!item || layoutState.busy) return;
  item.zoom = Number(layoutElements.zoomRange.value) / 100;
  item.positionX = Number(layoutElements.xRange.value);
  item.positionY = Number(layoutElements.yRange.value);
  renderLayoutPreview();
  renderCropEditor();
}

layoutElements.zoomRange.addEventListener("input", updateSelectedCrop);
layoutElements.xRange.addEventListener("input", updateSelectedCrop);
layoutElements.yRange.addEventListener("input", updateSelectedCrop);
layoutElements.resetCrop.addEventListener("click", () => {
  const item = layoutState.items[layoutState.selectedIndex];
  if (!item || layoutState.busy) return;
  item.zoom = 1;
  item.positionX = 0;
  item.positionY = 0;
  renderLayoutPreview();
  renderCropEditor();
});

function moveSelectedItem(offset) {
  if (layoutState.busy) return;
  const target = layoutState.selectedIndex + offset;
  if (layoutState.selectedIndex < 0 || target < 0 || target >= layoutState.items.length) return;
  [layoutState.items[layoutState.selectedIndex], layoutState.items[target]] = [layoutState.items[target], layoutState.items[layoutState.selectedIndex]];
  layoutState.selectedIndex = target;
  renderLayoutStudio();
}

layoutElements.moveLeft.addEventListener("click", () => moveSelectedItem(-1));
layoutElements.moveRight.addEventListener("click", () => moveSelectedItem(1));
layoutElements.chooseBackground.addEventListener("click", () => { if (!layoutState.busy) layoutElements.backgroundInput.click(); });
layoutElements.clearBackground.addEventListener("click", () => {
  if (layoutState.busy) return;
  clearLayoutBackground();
  showLayoutToast("Background photo removed.");
});
layoutElements.backgroundInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  event.target.value = "";
  if (!file || layoutState.busy) return;
  layoutState.busy = true;
  renderLayoutStudio();
  showLayoutToast("Opening background photo…", 10000);
  try {
    const background = await decodeLayoutBackground(file);
    clearLayoutBackground(false);
    layoutState.background = background;
    showLayoutToast("Background photo added.");
  } catch (error) {
    showLayoutToast(error?.message || "Couldn’t open that background photo.", 5000);
  } finally {
    layoutState.busy = false;
    renderLayoutStudio();
  }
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
  clearLayoutBackground(false);
  renderLayoutStudio();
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
  if (layoutState.background?.url) URL.revokeObjectURL(layoutState.background.url);
  releaseLayoutResult();
});

renderLayoutStudio();
