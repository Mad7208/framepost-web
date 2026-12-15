"use strict";
import { editCutout, restoreCutout, savedCutout } from "./cutout.js?v=19";
import {newLayouts,tornPlan,snapMove,resize} from "./frames.js?v=19";
import {controls,positive,looks,grade,enabled,processed,clearGrades} from "./filters.js?v=19";

const LAYOUT_FORMATS = {
  portrait: { width: 1080, height: 1350, label: "4:5" },
  square: { width: 1080, height: 1080, label: "1:1" },
  story: { width: 1080, height: 1920, label: "9:16" }
};
const LAYOUT_DURATION = 6;
const LAYOUT_FRAME_RATE = 30;
const MAX_LAYOUT_ITEMS = 8;
const TEMPLATE_LIMIT = 6;
const byId = id => document.getElementById(id);
const LAYOUT_TEMPLATES = [
  { id: "free", name: "Freeform", category: "clean" },
  { id: "grid", name: "Grid", category: "clean" },
  { id: "spotlight", name: "Spotlight", category: "editorial" },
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
  { id: "split-print", name: "Split Print", category: "torn" },
  { id: "backstage", name: "Backstage", category: "torn" },
  { id: "flash-strip", name: "Flash Strip", category: "torn" },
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

const defaultSeams = {tearStyle:"natural",roughness:50,seams:{}};
let seamTarget = "all";
const defaultTears = { ...defaultSeams, tearMode:"natural", tearColor:"#e8e1d6", tearPhoto:null, tearWidth:12 };
LAYOUT_TEMPLATES.push(...newLayouts);
const defaultEdit={projectFilter:null,backgroundFilter:null,frames:null};
const layoutState = {
  ...defaultEdit,
  ...defaultTears,
  items: [],
  template: "grid",
  category: "all",
  format: "portrait",
  color: "#17141b",
  background: null,
  paper: false,
  tearSeed: 0,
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
  toast: document.querySelector("#studioToast")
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
  layoutElements.toast = byId(layoutElements.dialog.open ? "studioToast" : "toast");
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
      return { kind: "video", file, url, duration: probe.duration, aspect: probe.videoWidth / probe.videoHeight, zoom: 1, positionX: 0, positionY: 0 };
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
  layoutState.background = null;
  if (render) renderLayoutStudio();
}

function layoutHasMotion() {
  return layoutState.items.some(item => !item.hidden && item.kind !== "image");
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

function baseLayoutPlan(template, count) {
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
    case "split-print":
      // The opening between these two prints shows the background, or layer three.
      slots = [
        slot(.03,.035,.94,.48,{shape:"rip-bottom",z:4}),
        slot(.03,.47,.94,.495,{shape:"rip-top",z:4}),
        slot(0,0,1,1,{z:2}),
        slot(.55,.66,.4,.26,{shape:"torn",rotation:5,z:5})
      ];
      break;
    case "backstage":
      slots = [
        slot(-.025,-.06,.99,.56,{rotation:-5,shape:"torn"}),
        slot(.055,.46,.97,.595,{rotation:6,shape:"torn",z:3}),
        slot(.06,.35,.42,.29,{rotation:-9,shape:"torn",z:4}),
        slot(.64,.16,.32,.23,{rotation:8,z:5})
      ];
      break;
    case "flash-strip":
      slots = [
        slot(0,0,1,1),
        slot(.028,.068,.944,.29,{shape:"rip-bottom",z:3}),
        slot(-.04,.685,1.08,.34,{shape:"rip-top",rotation:-3,z:4}),
        slot(.63,.4,.32,.24,{rotation:6,shape:"torn",z:5})
      ];
      break;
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

const clamp = (n, low, high) => Math.min(high, Math.max(low, n));
const selected = () => layoutState.items[layoutState.selectedIndex];
const isFree = () => layoutState.template === "free";
let tool = "layout";
let cropping = false;
let previewOnly = false;
const undoStack = [];
const redoStack = [];
const mediaUrls = new Set();

// Share media across snapshots. One drag or slider adjustment creates one history entry.
function snapshot() {
  const { template, format, color, background, frames, projectFilter, backgroundFilter, paper, tearSeed, tearStyle, roughness, seams, tearMode, tearColor, tearPhoto, tearWidth, selectedIndex, items } = layoutState;
  return { template, format, color, background, frames, projectFilter, backgroundFilter, paper, tearSeed, tearStyle, roughness, seams, tearMode, tearColor, tearPhoto, tearWidth, selectedIndex, items: items.map(item => ({ ...item })) };
}

function collectMedia() {
  const used = new Set();
  for (const state of [layoutState, ...undoStack, ...redoStack]) {
    for (const media of [...state.items, ...state.items.map(i=>i.cut), state.background, state.tearPhoto]) if (media) used.add(media.url);
  }
  for (const url of mediaUrls) if (!used.has(url)) URL.revokeObjectURL(url);
  mediaUrls.clear();
  used.forEach(url => mediaUrls.add(url));
}

function historyButtons() {
  byId("studioUndo").disabled = layoutState.busy || !undoStack.length;
  byId("studioRedo").disabled = layoutState.busy || !redoStack.length;
}

function commit(before) {
  undoStack.push(before);
  if (undoStack.length > 24) undoStack.shift();
  redoStack.length = 0;
  historyButtons();
  collectMedia();
  saveDraft();
}

function change(action) {
  if (layoutState.busy || previewOnly) return;
  const before = snapshot();
  action();
  commit(before);
  renderLayoutStudio();
}

function travel(from, to) {
  if (!from.length || layoutState.busy || previewOnly) return;
  to.push(snapshot());
  Object.assign(layoutState, from.pop());
  cropping = false;
  layoutState.category = "all";
  renderLayoutStudio();
  saveDraft();
}

function showPanel(name) {
  tool = name;
  if (name !== "seams") seamTarget="all";
  byId("studioDrawer").hidden = !tool;
  document.querySelectorAll("[data-panel]").forEach(el => { el.hidden = el.dataset.panel !== tool; });
  document.querySelectorAll("[data-tool]").forEach(el => el.setAttribute("aria-expanded", String(el.dataset.tool === tool)));
  if (tool === "layout") revealActive(layoutElements.templateOptions);
  if(tool==="filters" && selected()) thumbKey="";
  if(selected()) renderCropEditor();
  updateShuffleButton();
  if (tool === "layers") revealActive(layoutElements.mediaTray);
  renderTools();
}

function revealActive(row) {
  const active = row.querySelector(".active, .selected");
  if (!active || !row.clientWidth) return;
  const box = active.getBoundingClientRect();
  const bounds = row.getBoundingClientRect();
  if (box.left < bounds.left || box.right > bounds.right) row.scrollLeft += box.left - bounds.left - (bounds.width - box.width) / 2;
}

function setPreviewOnly(value) {
  previewOnly = value;
  layoutElements.dialog.classList.toggle("focus-mode", value);
  byId("exitPreview").hidden = !value;
  scheduleProof();
  byId(value ? "exitPreview" : "studioPreview").focus({ preventScroll: true });
}

function gridPlan(count) {
  const rows = Math.ceil(count / 2);
  return Array.from({ length: count }, (_, i) => {
    const columns = i === count - 1 && count % 2 ? 1 : 2;
    return slot((i % columns) / columns, Math.floor(i / 2) / rows, 1 / columns, 1 / rows);
  });
}

function getLayoutPlan(template,count,miniature=false) {
  const plan=templatePlan(template,count,miniature);
  if(!miniature && template===layoutState.template && layoutState.frames?.length===count) {
    plan.slots=layoutState.frames.map((s,i)=>({...plan.slots[i],...s}));
  }
  return plan;
}
function templatePlan(template, count, miniature = false) {
  count = Math.max(1, count);
  if (template === "free") {
    const slots = miniature ? [slot(.09,.07,.64,.54,{rotation:-8}),slot(.31,.37,.6,.55,{rotation:10})]
      : layoutState.items.map((item, i) => slot(item.cx - item.w / 2, item.cy - item.h / 2, item.w, item.h,
        { rotation: item.angle, z: i + 2, shape: item.shape || "rect", tearIndex:item.tearIndex }));
    if (layoutState.paper) slots.forEach(s => { s.frame = "paper"; });
    return { slots, decor: [] };
  }
  const plan = baseLayoutPlan(template, Math.min(count, 4));
  const rows = count - 1;
  const torn=tornPlan(template,count);
  if(torn) plan.slots=torn.slots;
  else if (template === "spotlight") {
    plan.slots = [slot(0,0,1,1)];
    if (count>1) {
      plan.slots.push(slot(.033,.06,.934,.27,{z:4,frame:"inset"}));
      if (count>2) plan.slots.push(...equalColumns(count-2,.033,.018).map(r=>({...r,y:.78,height:.18,z:4,frame:"inset"})));
    }
  } else if (count === 1 && ["split-print","backstage"].includes(template)) {
    plan.slots = [slot(.025,.025,.95,.95,{shape:"torn"})];
  } else if (template === "grid") plan.slots = gridPlan(count);
  else if (template === "split") plan.slots = equalColumns(count,0,0);
  else if (template === "stack") plan.slots = equalRows(count,0,0);
  else if (["focus","sidebar-left","sidebar-right"].includes(template) && rows) {
    const left = template === "sidebar-left";
    const width = template === "focus" ? .65 : .72;
    plan.slots = [slot(left ? 1-width : 0,0,width,1), ...equalRows(rows,0,0).map(r => ({ ...r,x:left ? 0 : width,width:1-width }))];
  } else if (["hero-top","hero-bottom"].includes(template) && rows) {
    const top = template === "hero-top";
    const strip = equalColumns(rows,0,0).map(r => ({ ...r,y:top ? .64 : 0,height:.36 }));
    const main = slot(0,top ? 0 : .36,1,.64);
    plan.slots = top ? [main,...strip] : [...strip,main];
  } else if (count > 1 && (template === "ripped-split" || template === "torn-stack")) {
    // Extend the lower sheet beneath the cut so even steep tears have no gaps.
    const inset = template === "torn-stack" ? .042 : 0;
    const h = (1-2*inset)/count;
    plan.slots = Array.from({length:count},(_,i) => {
      const top = inset+(i-(i ? .14 : 0))*h;
      const bottom = i===count-1 ? 1-inset : inset+(i+1.15)*h;
      return slot(inset,top,1-2*inset,bottom-top,{
        shape:i ? "seam" : inset ? "torn" : "rect",
        z:i+2, rotation:inset ? (i%2 ? 1.7 : -1.7) : 0
      });
    });
  } else if (count === 2 && ["ripped-trio","rough-triptych"].includes(template)) {
    plan.slots = (template === "ripped-trio" ? equalRows : equalColumns)(2,0,-.01).map(r => ({ ...r, shape:"torn" }));
  }
  // Extend fixed four-slot designs by dividing their largest remaining frames.
  while (plan.slots.length < count) {
    const candidates = template === "split-print" ? plan.slots.filter(s => s.z > 2) : plan.slots;
    const largest = candidates.reduce((a,b) => a.width*a.height >= b.width*b.height ? a : b);
    const key = largest.width > largest.height ? "width" : "height";
    const axis = key === "width" ? "x" : "y";
    largest[key] /= 2;
    plan.slots.push({ ...largest, [axis]: largest[axis] + largest[key] });
  }
  if (template === "split-print" && count === 2 && layoutState.tearMode !== "natural") {
    plan.decor.push({type:"reveal",x:.03,y:.36,width:.94,height:.29,z:2});
  }
  if (layoutState.paper) {
    plan.slots.forEach(s => { s.frame ||= "paper"; });
  } else {
    plan.decor = plan.decor.filter(d => d.type !== "paper");
    plan.slots.forEach(s => { if (s.frame !== "inset") delete s.frame; });
  }
  return plan;
}

function enterFreeform() {
  const plan = getLayoutPlan(layoutState.template, Math.min(6, layoutState.items.length));
  const active = selected();
  const seams={...layoutState.seams};
  layoutState.items.forEach((item,i) => {
    const s = plan.slots[i];
    seams["free/"+i]=seamSettings(i);
    Object.assign(item, { cx:s.x+s.width/2, cy:s.y+s.height/2, w:s.width, h:s.height, angle:s.rotation, shape:s.shape, tearIndex:i });
  });
  // Template positions can stack out of file order. Preserve their visual order.
  layoutState.items = layoutState.items.map((item,i) => ({item,z:plan.slots[i].z}))
    .sort((a,b) => a.z-b.z).map(layer => layer.item);
  layoutState.selectedIndex = layoutState.items.indexOf(active);
  layoutState.template = "free";
  layoutState.frames=null;
  layoutState.seams=seams;
}

// Generate the same torn edge for preview, JPG and every frame of a motion export.
// Vary both the broad path of the rip and the finer exposed paper along its edge.
const tearShapes = new Set(["torn","rip-top","rip-bottom","seam"]);
const outlineCache = new Map();
function noiseSource(seed) {
  return () => {
    seed = (seed + 0x6d2b79f5) | 0;
    let n = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    n ^= n + Math.imul(n ^ (n >>> 7), 61 | n);
    return ((n ^ (n >>> 14)) >>> 0) / 4294967296;
  };
}

// Midpoint displacement adds detail at progressively smaller scales without
// repeating teeth or a sine wave. The endpoints set the overall slope.
function ripProfile(n, random, slope, roughness, fall=.66) {
  const line = new Float32Array(n+1);
  line[0] = -slope;
  line[n] = slope;
  for (let step=n; step>=2; step/=2) {
    for (let i=0; i<n; i+=step) {
      line[i+step/2] = (line[i]+line[i+step])/2 + (random()*2-1)*roughness;
    }
    roughness *= fall;
  }
  return line;
}

const tearStyles = {
  natural:    {rise:1,     fiber:1,    detail:1,    fall:.66},
  aggressive: {rise:1.65,  fiber:1.36, detail:1.3,  fall:.69},
  magazine:   {rise:.62,   fiber:.62,  detail:.35,  fall:.55},
  distressed: {rise:1.05,  fiber:1.6,  detail:1.85, fall:.72},
  hand:       {rise:1.8,   fiber:.92,  detail:.72,  fall:.54}
};
function seamSettings(index) {
  const local=layoutState.seams[layoutState.template+"/"+index];
  return {seed:layoutState.tearSeed || 0, style:layoutState.tearStyle, rough:layoutState.roughness, ...local};
}
function getTear(shape, index = 0, sampleSeed) {
  if (!tearShapes.has(shape)) return null;
  const {seed,style,rough}=sampleSeed===undefined ? seamSettings(index) : {seed:sampleSeed,style:"natural",rough:50};
  const preset=tearStyles[style];
  const intensity=.15+rough*.017;
  const spread = layoutState.tearWidth / 12;
  const key = [shape,index,seed,spread,style,rough].join("/");
  if (outlineCache.has(key)) return outlineCache.get(key);
  const points = [], fiber = [], mini = [];
  const random = noiseSource(seed ^ Math.imul(index+19,0x9e3779b1));
  const pair = shape === "rip-top" || shape === "rip-bottom";
  const pathRandom = pair ? noiseSource(seed ^ 0x1a364bd) : random;
  const seam = shape === "seam";
  const tilt = (pathRandom()>.5 ? 1 : -1)*(.023+.04*pathRandom());
  const ridge = ripProfile(1024,pathRandom,tilt,(.036+.044*pathRandom())*preset.rise*intensity,preset.fall);
  const center = .102 + pathRandom()*.033;
  const point = (edge,t,d) => [[t,d],[1-d,t],[t,1-d],[d,t]][edge];
  for (let edge=0; edge<4; edge++) {
    const wide = (edge===0 && (seam || shape==="rip-top")) || (edge===2 && shape==="rip-bottom");
    const n = wide ? 1024 : shape==="torn" ? 256 : 1;
    const drift = ripProfile(n,random,(random()-.5)*.012,(.006+.009*random())*preset.rise*intensity,preset.fall);
    const bites=new Float32Array(n+1);
    if (n>1 && (style==="distressed" || style==="aggressive")) {
      const worn=style==="distressed";
      for (let j=0;j<(worn?21:4);j++) {
        const at=random()*n, span=(worn ? .003+random()*.018:.016+random()*.066)*n;
        const amount=(wide ? .07:.023)*(.3+random())*intensity;
        for(let m=Math.max(0,Math.floor(at-span));m<=Math.min(n,at+span);m++) {
          const t=Math.max(0,1-Math.abs(m-at)/span);
          bites[m]+=amount*(worn ? Math.sqrt(t)*(.55+random()*.45) : t);
        }
      }
    }
    const thickness = ripProfile(n,random,0,.55);
    for (let k=0; k<=n; k++) {
      const i = edge < 2 ? k : n-k;
      const t = i/n;
      if (n===1) {
        // Only draw the two far corners of a sheet torn along one side.
        if (edge !== (shape==="rip-bottom" ? 0 : 2)) continue;
        const corner = point(edge,t,0);
        points.push(corner); fiber.push(corner); mini.push(corner);
        continue;
      }
      const grain = ((random()-.5)*.003 + (random()<.03 ? random()*.005 : 0))*intensity*preset.detail;
      // Compress extremes smoothly, keeping small fibers even on deep rips.
      const bend=style==="hand" ? .045*Math.sin(t*6+tilt*50)*intensity : 0;
      const depth = wide
        ? .115+.090*Math.tanh((center-.115+(edge===2?-1:1)*(ridge[i]+bend)+drift[i]*.48+bites[i])/.095)+grain
        : clamp(.019+.017*Math.tanh(drift[i]/.017)+bites[i]+grain,.002,.077);
      // Widen the exposed paper without enlarging each individual fiber.
      const base = (wide ? .014 : .005)*preset.fiber;
      const grainWidth = (random()-.5)*.6*Math.min(1,spread);
      const pulp = base * Math.max(0,spread*clamp(.94+thickness[i]*.68,.28,1.8)+grainWidth);
      const margin = Math.min(depth*.84,pulp*.55);
      const cut = depth + pulp-margin;
      const p = point(edge,t,cut);
      points.push(p);
      fiber.push(point(edge,t,depth-margin));
      if (i%16===0) mini.push(p);
    }
  }
  const polygon = list => "polygon(" + list.map(([x,y]) => (x*100).toFixed(3)+"% "+(y*100).toFixed(3)+"%").join(",") + ")";
  const result = {points,fiber,clip:polygon(points),backing:polygon(fiber),mini:polygon(mini)};
  if (outlineCache.size>=40) outlineCache.delete(outlineCache.keys().next().value);
  outlineCache.set(key,result);
  return result;
}

function tearPaint() {
  const {tearMode,tearPhoto,tearColor,color,background} = layoutState;
  if (tearMode === "canvas") return {color,photo:background};
  return {color:tearColor,photo:tearMode === "photo" ? tearPhoto : null};
}

// Counter-rotate the texture so a single photo continues across different rips.
function alignInk(el,entry) {
  const ink = el.querySelector(".tear-ink");
  if (!ink) return;
  const cx = entry.x + entry.width/2, cy = entry.y + entry.height/2;
  const border = entry.frame ? .012 : 0;
  const out = LAYOUT_FORMATS[layoutState.format];
  const vertical = border*out.width/out.height;
  const w = entry.width+border*2, h = entry.height+vertical*2;
  Object.assign(ink.style,{
    left:((border-entry.x)/w*100)+"%",top:((vertical-entry.y)/h*100)+"%",
    width:100/w+"%",height:100/h+"%",transformOrigin:(100*cx)+"% "+(100*cy)+"%",
    transform:"rotate("+(-(entry.rotation||0))+"deg)"
  });
}

function applyTear(el,entry,index) {
  const tear = getTear(entry.shape,entry.tearIndex ?? index);
  el.classList.toggle("has-tear",!!tear);
  if (!tear) return;
  if (!el.querySelector(".tear-paper")) {
    const paper = document.createElement("div");
    paper.className = "tear-paper";
    if (entry.frame) paper.style.inset = "-1.2cqw";
    const ink = document.createElement("div");
    ink.className = "tear-ink";
    paper.append(ink);
    el.prepend(paper);
    alignInk(el,entry);
  }
  el.style.setProperty("--tear",tear.clip);
  el.style.setProperty("--fiber",tear.backing);
}

function positionSlot(el, entry) {
  Object.assign(el.style,{ left:entry.x*100+"%", top:entry.y*100+"%", width:entry.width*100+"%",
    height:entry.height*100+"%", zIndex:String(entry.z), transform:"rotate("+entry.rotation+"deg)" });
  if (el.classList.contains("has-tear")) alignInk(el,entry);
}

function updateMedia(el,item) {
  const media = el.querySelector("img,video");
  const anchor = (50+item.positionX/2)+"% "+(50+item.positionY/2)+"%";
  media.style.objectPosition = anchor;
  media.style.transformOrigin = anchor;
  media.style.transform = "scale("+item.zoom+")";
  el.style.opacity = (item.opacity ?? 100)/100;
  el.hidden = !!item.hidden;
  if (item.cut) syncSubject(el,item);
}

function subjectRect(item,entry) {
  const format=LAYOUT_FORMATS[layoutState.format];
  const w=entry.width*format.width,h=entry.height*format.height;
  const r=coverRect(item.image,{x:0,y:0,width:w,height:h},item);
  return {x:r.x/w,y:r.y/h,width:r.width/w,height:r.height/h};
}
function syncSubject(el,item) {
  const overlay=el.subjectOverlay;
  if (!overlay) return;
  const index=Number(el.dataset.index);
  const entry=getLayoutPlan(layoutState.template,layoutState.items.length).slots[index];
  positionSlot(overlay,entry);
  if (item.cut.front) overlay.style.zIndex=String(20+index);
  overlay.hidden=!!item.hidden;
  overlay.style.opacity=(item.opacity??100)/100;
  const r=subjectRect(item,entry);
  Object.assign(overlay.firstElementChild.style,{left:r.x*100+"%",top:r.y*100+"%",width:r.width*100+"%",height:r.height*100+"%"});
}

function setLayoutSelection(index) {
  if (index !== layoutState.selectedIndex) cropping = false;
  layoutState.selectedIndex = index;
  for (const row of [layoutElements.preview, layoutElements.mediaTray]) {
    row.querySelectorAll("[data-index]").forEach(el => el.classList.toggle("selected",Number(el.dataset.index) === index));
  }
  renderCropEditor();
  if (tool === "layers") revealActive(layoutElements.mediaTray);
  renderTools();
}

function attachLayoutGestures(preview) {
  const pointers = new Map();
  let before, start, target, item, moving, moved, lastTap;
  function measure() {
    const [a,b=a] = pointers.values();
    return { x:(a.x+b.x)/2,y:(a.y+b.y)/2, distance:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)), angle:Math.atan2(b.y-a.y,b.x-a.x) };
  }
  function begin() {
    start = { ...measure(), item:{...item}, box:preview.getBoundingClientRect(),
      slot:getLayoutPlan(layoutState.template,layoutState.items.length).slots[layoutState.selectedIndex] };
  }
  preview.addEventListener("pointerdown",e => {
    if (layoutState.busy || previewOnly || e.button !== 0 || pointers.size >= 2) return;
    if (tool==="frames") return;
    if (tool==="filters") {
      const layer=e.target.closest(".layout-slot");
      if(layer) setLayoutSelection(Number(layer.dataset.index));
      return;
    }
    if (tool==="seams") {
      e.preventDefault();
      selectNearestSeam(e);
      return;
    }
    if (!pointers.size) {
      target = e.target.closest(".layout-slot");
      if (!target) return;
      setLayoutSelection(Number(target.dataset.index));
      item = selected();
      if (item.locked) return;
      moving = isFree() && !cropping;
      before = snapshot();
      moved = false;
    }
    e.preventDefault();
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if (e.isTrusted) preview.setPointerCapture?.(e.pointerId);
    begin();
  });
  preview.addEventListener("pointermove", e => {
    if (!pointers.has(e.pointerId) || layoutState.busy || item !== selected()) return;
    pointers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const p = measure(), original = start.item, box = start.box;
    const dx = p.x-start.x, dy = p.y-start.y;
    if (!moved && pointers.size === 1 && Math.hypot(dx,dy)<2) return;
    moved = true;
    const ratio = p.distance/start.distance;
    if (moving) {
      const scale = clamp(ratio,.08/Math.min(original.w,original.h),3/Math.max(original.w,original.h));
      item.w = original.w*scale;
      item.h = original.h*scale;
      const snap = x => Math.abs(x-.5)<.012 ? .5 : x;
      item.cx = snap(clamp(original.cx+dx/box.width,.04-item.w/2,.96+item.w/2));
      item.cy = snap(clamp(original.cy+dy/box.height,.04-item.h/2,.96+item.h/2));
      item.angle = ((original.angle+(p.angle-start.angle)*180/Math.PI+540)%360)-180;
      if (Math.abs(item.angle)<2) item.angle = 0;
      positionSlot(target, { x:item.cx-item.w/2,y:item.cy-item.h/2,width:item.w,height:item.h,rotation:item.angle,z:layoutState.selectedIndex+2 });
      if (item.cut) syncSubject(target,item);
      if (filteredScene()) frameOverlay();
    } else {
      const w = start.slot.width*box.width, h = start.slot.height*box.height;
      const aspect = item.aspect || item.image.naturalWidth/item.image.naturalHeight;
      const angle = -start.slot.rotation*Math.PI/180;
      const x = start.x-box.left-(start.slot.x+start.slot.width/2)*box.width;
      const y = start.y-box.top-(start.slot.y+start.slot.height/2)*box.height;
      item.zoom = clamp(original.zoom*ratio,1,3);
      const scale = item.zoom/original.zoom;
      function pan(base, size, position, delta, focus) {
        const extra = base*item.zoom-size;
        if (extra < .01) return 0;
        return clamp((position*(base*original.zoom-size)*scale + 200*((scale-1)*focus-delta))/extra,-100,100);
      }
      const c = Math.cos(angle), s = Math.sin(angle);
      item.positionX = pan(Math.max(w,h*aspect),w,original.positionX,dx*c-dy*s,x*c-y*s);
      item.positionY = pan(Math.max(h,w/aspect),h,original.positionY,dy*c+dx*s,x*s+y*c);
      updateMedia(target,item);
    }
    renderCropEditor();
    scheduleProof();
  });
  function finish(e) {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size) { begin(); return; }
    if (moved) { commit(before); lastTap = null; }
    else if (e.type === "pointerup") {
      if (lastTap?.item === item && performance.now()-lastTap.time < 350) {
        cropping = isFree() && !cropping;
        showPanel("adjust");
        renderCropEditor();
        lastTap = null;
      } else lastTap = { item,time:performance.now() };
    }
  }
  for (const type of ["pointerup","pointercancel","lostpointercapture"]) preview.addEventListener(type,finish);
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
      element.style.fontSize = entry.size*100+"cqw";
      element.style.color = entry.color || getContrastColor(canvasColor);
    }
    if (entry.type === "paper" || entry.type === "reveal") {
      if (entry.type === "paper") element.style.clipPath = getTear("torn").clip;
      const ink = document.createElement("div");
      ink.className = "tear-ink";
      element.append(ink);
      alignInk(element,entry);
    }
    if (entry.type === "line") element.style.color = entry.color || getContrastColor(canvasColor);
    preview.append(element);
  });
}

function renderLayoutPreview() {
  const { preview,previewBadge } = layoutElements;
  const { items, format, color, template, background } = layoutState;
  preview.replaceChildren();
  stopProof();
  const plan = getLayoutPlan(template,items.length);
  const output = LAYOUT_FORMATS[format];
  preview.style.setProperty("--ratio",output.width/output.height);
  preview.style.setProperty("--layout-bg",color);
  preview.style.backgroundImage = background ? 'url("'+background.url+'")' : "";
  preview.style.backgroundPosition = "center";
  preview.style.backgroundSize = "cover";
  preview.className = "layout-preview template-"+template;
  appendPreviewDecor(preview,plan.decor.filter(d => d.z < 2),color);
  items.forEach((item,i) => {
    const entry = plan.slots[i];
    const el = document.createElement("div");
    el.className = "layout-slot shape-"+entry.shape+(entry.frame ? " frame-"+entry.frame : "");
    applyTear(el,entry,i);
    el.dataset.index = i;
    el.tabIndex = 0;
    el.setAttribute("role","button");
    el.setAttribute("aria-label","Edit layer "+(i+1));
    el.classList.toggle("selected",layoutState.selectedIndex === i);
    el.addEventListener("keydown", e => {
      if ((e.key === "Enter" || e.key === " ") && !layoutState.busy) {
        e.preventDefault(); setLayoutSelection(i); showPanel("adjust");
      }
    });
    positionSlot(el,entry);
    const mask = document.createElement("div");
    mask.className = "layout-mask";
    mask.append(createPreviewMedia(item));
    el.append(mask);
    preview.append(el);
    if (item.cut) {
      el.classList.toggle("cut-only",item.cut.mode==="remove");
      const overlay=document.createElement("div");
      overlay.className="cut-layer";
      overlay.setAttribute("aria-hidden","true");
      overlay.append(item.cut.image.cloneNode());
      el.subjectOverlay=overlay;
      preview.append(overlay);
    }
    updateMedia(el,item);
  });
  appendPreviewDecor(preview,plan.decor.filter(d => d.z >= 2),color);
  previewBadge.textContent = output.label+(layoutHasMotion() ? " · MP4" : " · JPG");
  byId("studioDimensions").textContent = layoutHasMotion() ? "6s · 30 FPS · Silent" : output.width+" × "+output.height;
  byId("emptyStudio").hidden = !!items.length;
}

function renderTemplateOptions() {
  const row = layoutElements.templateOptions;
  const oldScroll = row.scrollLeft;
  row.replaceChildren();
  layoutElements.categoryOptions.querySelectorAll("button").forEach(el => {
    const active = el.dataset.layoutCategory === layoutState.category;
    el.classList.toggle("active",active);
    el.setAttribute("aria-pressed",active);
  });
  const category=layoutState.category;
  const catalog=category==="saved"?savedTemplates():LAYOUT_TEMPLATES;
  if (!catalog.length) {
    const text=document.createElement("span");
    text.className="saved-hint";text.textContent="Use Frames → Save layout to reuse a design here.";
    row.append(text);
  }
  let family;
  for (const template of catalog) {
    if (category==="new" && !template.series) continue;
    if (!["new","saved","all"].includes(category) && template.category!==category) continue;
    if (category==="new" && family!==template.series) {
      family=template.series;
      const section=document.createElement("b");
      section.className="family-divider";section.textContent=family;row.append(section);
    }
    const button = document.createElement("button");
    button.type = "button";
    button.className = "layout-template";
    button.classList.toggle("active",template.id === layoutState.template);
    button.dataset.layoutTemplate = template.id;
    button.setAttribute("role","radio");
    button.setAttribute("aria-checked",String(template.id === layoutState.template));
    const mini = document.createElement("span");
    mini.className = "layout-template-mini";
    const plan = template.slots?template:getLayoutPlan(template.id,clamp(layoutState.items.length || 4,2,TEMPLATE_LIMIT),true);
    for (const entry of plan.slots) {
      const tile = document.createElement("i");
      positionSlot(tile,entry);
      if (tearShapes.has(entry.shape)) tile.style.clipPath = getTear(entry.shape,0,0).mini;
      if (entry.shape === "circle") tile.style.borderRadius = "50%";
      mini.append(tile);
    }
    const label = document.createElement("strong");
    label.textContent = template.name+(template.slots?" · "+template.slots.length:"");
    button.append(mini,label);
    row.append(button);
    if(template.slots) {
      const del=document.createElement("button");
      del.className="delete-saved";del.textContent="×";del.setAttribute("aria-label","Delete "+template.name);
      del.onclick=()=>{if(confirm("Delete saved layout “"+template.name+"”?")) {
        storeLocal("templates",catalog.filter(t=>t.id!==template.id));renderTemplateOptions();
      }};
      row.append(del);
    }
  }
  row.scrollLeft = oldScroll;
  revealActive(row);
}

function renderLayoutTray() {
  const row = layoutElements.mediaTray;
  row.replaceChildren();
  layoutState.items.forEach((item,index) => {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "layout-media-thumb";
    button.dataset.index = index;
    button.classList.toggle("selected",layoutState.selectedIndex === index);
    button.setAttribute("aria-label","Select "+layoutKindLabel(item)+" "+(index+1));
    const media = createPreviewMedia(item);
    if (item.kind === "video") { media.autoplay = false; media.pause(); }
    const badge = document.createElement("span");
    badge.textContent = (index+1)+(item.hidden ? " Off" : item.locked ? " Lock" : "");
    button.append(media,badge);
    button.addEventListener("click",() => { if (!layoutState.busy) setLayoutSelection(index); });
    row.append(button);
  });
  layoutElements.mediaCount.textContent = layoutState.items.length+" / "+MAX_LAYOUT_ITEMS;
  revealActive(row);
}

function positionLabel(value, negative, positive) {
  return Math.abs(value)<1 ? "Center" : (value<0 ? negative : positive)+" "+Math.round(Math.abs(value))+"%";
}

function renderCropEditor() {
  const item = selected();
  const ui = layoutElements;
  const placing = isFree() && !cropping;
  ui.cropEditor.hidden = !item;
  for (const id of ["openCutout","layerCutout"]) {
    const button=byId(id);
    button.hidden=item?.kind!=="image";
    button.disabled=!!(layoutState.busy||item?.locked||item?.hidden);
    button.textContent=item?.cut?"Edit cut":"Cutout";
  }
  ui.gestureHint.textContent = !item ? "Add media to begin" : item.locked ? "Layer locked" : item.hidden ? "Layer hidden" :
    placing ? "Drag · Pinch · Twist" : "Drag to move · Pinch to zoom";
  if (!item) return;
  const disabled = layoutState.busy || item.locked;
  ui.selectedLabel.textContent = "Layer "+(layoutState.selectedIndex+1)+" · "+layoutKindLabel(item);
  byId("cropMode").hidden = !isFree();
  byId("cropMode").textContent = cropping ? "Move" : "Crop";
  const ranges = placing ? [
    ["Width",8,250,item.w*100,Math.round(item.w*100)+"%"],
    ["Rotation",-180,180,item.angle,Math.round(item.angle)+"°"],
    ["Vertical",-100,200,item.cy*100,Math.round(item.cy*100)+"%"]
  ] : [
    ["Size",100,300,item.zoom*100,Math.round(item.zoom*100)+"%"],
    ["Horizontal",-100,100,item.positionX,positionLabel(item.positionX,"Left","Right")],
    ["Vertical",-100,100,item.positionY,positionLabel(item.positionY,"Up","Down")]
  ];
  ranges.push(["Opacity",0,100,item.opacity ?? 100,(item.opacity ?? 100)+"%"]);
  ["Zoom","X","Y","Opacity"].forEach((key,i) => {
    const [name,min,max,value,label] = ranges[i];
    const input = byId("layout"+key+"Range");
    input.parentElement.firstChild.nodeValue = name;
    Object.assign(input,{ min,max,value:Math.round(value),disabled:!!disabled });
    byId("layout"+key+"Value").value = label;
  });
  ui.moveLeft.textContent = isFree() ? "Back" : "Earlier";
  ui.moveRight.textContent = isFree() ? "Forward" : "Later";
  ui.resetCrop.disabled = !!disabled;
  ui.moveLeft.disabled = disabled || layoutState.selectedIndex === 0;
  ui.moveRight.disabled = disabled || layoutState.selectedIndex === layoutState.items.length-1;
  byId("lockLayer").textContent = item.locked ? "Unlock" : "Lock";
  byId("hideLayer").textContent = item.hidden ? "Show" : "Hide";
  byId("removeLayer").disabled = !!disabled;
  byId("copyLayer").disabled = layoutState.items.length >= MAX_LAYOUT_ITEMS;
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

function renderTearControls() {
  const {color,photo} = tearPaint();
  const {tearMode,tearColor,tearWidth} = layoutState;
  const root = layoutElements.dialog;
  root.style.setProperty("--paper-color", color);
  root.style.setProperty("--paper-image", photo ? 'url("'+photo.url+'")' : "none");
  const swatches = root.querySelectorAll("[data-paper-color]");
  let custom = tearMode === "color";
  for (const swatch of swatches) {
    const match = (custom || tearMode === "natural") && tearColor === swatch.dataset.paperColor;
    if (match) custom = false;
    swatch.style.background = swatch.dataset.paperColor;
    swatch.setAttribute("aria-pressed",match);
  }
  byId("tearColor").parentElement.classList.toggle("active",custom);
  byId("tearColor").value = tearColor;
  byId("tearPhoto").setAttribute("aria-pressed",tearMode==="photo");
  byId("tearCanvas").setAttribute("aria-pressed",tearMode==="canvas");
  byId("tearWidth").value = tearWidth;
  byId("tearWidthValue").value = tearWidth+"%";
}

function updateShuffleButton() {
  const active = !!layoutElements.preview.querySelector(".has-tear");
  renderSeams();
  byId("tearActions").hidden = !active || (tool && !["layout","tears","canvas","seams"].includes(tool));
  byId("editTears").disabled = layoutState.busy;
  if (!active && ["tears","seams"].includes(tool)) showPanel("layout");
  renderTearControls();
}

function renderLayoutStudio() {
  const {items,busy,format,paper} = layoutState;
  const ui = layoutElements;
  renderLayoutPreview();
  renderTemplateOptions();
  renderLayoutTray();
  renderCropEditor();
  renderBackgroundControls();
  historyButtons();
  ui.formatOptions.querySelectorAll("button").forEach(el => {
    el.classList.toggle("active",el.dataset.layoutFormat === format);
    el.setAttribute("aria-pressed",el.dataset.layoutFormat === format);
  });
  byId("paperToggle").setAttribute("aria-pressed",paper);
  byId("paperToggle").textContent = paper ? "Paper borders on" : "Paper borders off";
  ui.exportButton.disabled = busy || !items.some(item => !item.hidden && item.opacity !== 0);
  ui.addMedia.disabled = busy || items.length >= MAX_LAYOUT_ITEMS;
  byId("studioPreview").disabled = busy || !items.length;
  byId("studioDrawer").inert = busy;
  updateShuffleButton();
  ui.close.disabled = busy;
  document.querySelectorAll("[data-tool]").forEach(el => {
    el.disabled = busy || (!items.length && ["adjust","layers","frames","filters"].includes(el.dataset.tool));
  });
  if (!items.length && ["adjust","layers","frames","filters"].includes(tool)) showPanel("layout");
  renderTools();
  scheduleProof();
}

function canAdd(kind,items) {
  const limit = {video:2,gif:3}[kind] || MAX_LAYOUT_ITEMS;
  return items.length < MAX_LAYOUT_ITEMS && items.filter(item => item.kind === kind).length < limit;
}

async function addLayoutFiles(fileList, fresh = false) {
  if (layoutState.busy || !fileList?.length) return;
  if (fresh && !byId("resumeStudio").hidden && !window.confirm("Replace the saved Studio draft on this device?")) {
    layoutElements.inputEmpty.value = "";
    return;
  }
  const files = Array.from(fileList);
  const before = snapshot();
  const loaded = [];
  const existing = fresh ? [] : layoutState.items;
  layoutState.busy = true;
  renderLayoutStudio();
  showLayoutToast("Opening media…",10000);
  let skipped = 0, failed = 0;
  for (const file of files) {
    const kind = isVideoFile(file) ? "video" : isGifFile(file) ? "gif" : "image";
    if (!canAdd(kind,[...existing,...loaded])) { skipped++; continue; }
    try { loaded.push(await decodeLayoutFile(file)); } catch { failed++; }
  }
  layoutState.busy = false;
  layoutElements.inputEmpty.value = layoutElements.inputAdd.value = "";
  layoutElements.toast.classList.remove("visible");
  if (loaded.length) {
    if (fresh) {
      undoStack.length = redoStack.length = 0;
      Object.assign(layoutState,{...defaultEdit,...defaultTears,items:[],background:null,color:"#17141b",format:"portrait",paper:false,tearSeed:0,template:"grid",category:"all"});
      showPanel("layout");
    }
    if(layoutState.frames && !isFree()) enterFreeform();
    const offset = layoutState.items.length;
    layoutState.items.push(...loaded);
    layoutState.selectedIndex = offset;
    if (isFree() || layoutState.items.length > TEMPLATE_LIMIT) {
      if (isFree()) {
        loaded.forEach((item,i) => Object.assign(item,{cx:.45+i*.03,cy:.45+i*.03,w:.5,h:.45,angle:0}));
      } else {
        const positions = gridPlan(layoutState.items.length);
        layoutState.items.forEach((item,i) => {
          const s = positions[i];
          Object.assign(item,{cx:s.x+s.width/2,cy:s.y+s.height/2,w:s.width,h:s.height,angle:0});
        });
        layoutState.template = "free";
      }
    }
    cropping = false;
    if (!fresh) commit(before);
    else { collectMedia(); saveDraft(); }
    if (!layoutElements.dialog.open) layoutElements.dialog.showModal();
    byId("resumeStudio").hidden = false;
  }
  renderLayoutStudio();
  if (failed || skipped) showLayoutToast([failed && failed+" files could not open.",skipped && skipped+" skipped. Up to 8 layers, 2 videos and 3 GIFs."].filter(Boolean).join(" "),5500);
  else if (layoutState.items.length > TEMPLATE_LIMIT) showLayoutToast("Using Freeform for more than six layers.");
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

function addTornPath(ctx, {x,y,width,height}, points = getTear("torn").points) {
  for (const [a,b] of points) ctx.lineTo(x+a*width,y+b*height);
  ctx.closePath();
}

function addSlotPath(ctx, rect, shape, outline) {
  ctx.beginPath();
  if (shape === "circle") {
    ctx.ellipse(rect.x + rect.width / 2, rect.y + rect.height / 2, rect.width / 2, rect.height / 2, 0, 0, Math.PI * 2);
  } else if (shape === "arch") {
    const radius = {x:rect.width/2,y:rect.height*.34};
    ctx.roundRect(rect.x, rect.y, rect.width, rect.height, [radius,radius,0,0]);
  } else if (shape === "diagonal") {
    ctx.moveTo(rect.x + rect.width * 0.1, rect.y);
    ctx.lineTo(rect.x + rect.width, rect.y);
    ctx.lineTo(rect.x + rect.width * 0.9, rect.y + rect.height);
    ctx.lineTo(rect.x, rect.y + rect.height);
    ctx.closePath();
  } else if (outline) {
    addTornPath(ctx, rect, outline);
  } else {
    ctx.rect(rect.x, rect.y, rect.width, rect.height);
  }
}

function coverRect(source, rect, item) {
  const size = getDrawableSize(source);
  const zoom = item?.zoom || 1;
  const scale = Math.max(rect.width / size.width, rect.height / size.height) * zoom;
  const width = size.width * scale;
  const height = size.height * scale;
  const maxPanX = Math.max(0, (width - rect.width) / 2);
  const maxPanY = Math.max(0, (height - rect.height) / 2);
  const x = rect.x + (rect.width - width) / 2 - maxPanX * (item?.positionX || 0) / 100;
  const y = rect.y + (rect.height - height) / 2 - maxPanY * (item?.positionY || 0) / 100;
  return {x,y,width,height};
}

function drawLayoutCover(ctx,source,rect,item,draw=null) {
  const {x,y,width,height}=coverRect(source,rect,item);
  if (draw) draw(ctx, x, y, width, height);
  else ctx.drawImage(source, x, y, width, height);
}

function paintTear(ctx,width,height) {
  const {color,photo} = tearPaint();
  ctx.save();
  ctx.clip("evenodd");
  ctx.resetTransform();
  ctx.fillStyle = color;
  ctx.fillRect(0,0,width,height);
  if (photo?.image) {
    const image=photo===layoutState.background ? processed(photo.image,layoutState.backgroundFilter,Math.max(width,height),true) : photo.image;
    drawLayoutCover(ctx,image,{x:0,y:0,width,height},null);
  }
  ctx.restore();
}

function drawLayoutSlot(ctx, source, entry, item, canvasWidth, canvasHeight, index) {
  if (item.hidden || item.opacity === 0 || item.cut?.mode==="remove") return;
  const width = entry.width * canvasWidth;
  const height = entry.height * canvasHeight;
  const centerX = (entry.x + entry.width / 2) * canvasWidth;
  const centerY = (entry.y + entry.height / 2) * canvasHeight;
  const rect = { x: -width / 2, y: -height / 2, width, height };
  ctx.save();
  ctx.translate(centerX, centerY);
  ctx.globalAlpha = (item.opacity ?? 100)/100;
  ctx.rotate((entry.rotation || 0) * Math.PI / 180);
  const tear = getTear(entry.shape,entry.tearIndex ?? index);
  if (entry.frame || tear) {
    const border = entry.frame ? canvasWidth * (entry.frame==="inset" ? .0062 : .012) : 0;
    ctx.fillStyle = !entry.frame ? "#e8e1d6" : entry.frame === "paper" ? "#f5f0e8" : "#ffffff";
    ctx.shadowColor = entry.frame ? "rgba(0,0,0,.34)" : "transparent";
    ctx.shadowBlur = Math.max(12, width * 0.06);
    ctx.shadowOffsetY = Math.max(5, height * 0.025);
    const bottomBorder = entry.frame === "polaroid" ? border * 3.2 : border;
    addSlotPath(ctx, { x: rect.x - border, y: rect.y - border, width: rect.width + 2*border, height: rect.height + border + bottomBorder },entry.shape,tear?.fiber);
    if (tear) {
      ctx.moveTo(rect.x+tear.points[0][0]*width,rect.y+tear.points[0][1]*height);
      addTornPath(ctx,rect,tear.points);
    }
    if (tear) paintTear(ctx,canvasWidth,canvasHeight);
    else ctx.fill();
  }
  addSlotPath(ctx, rect, entry.shape,tear?.points);
  ctx.shadowColor = "transparent";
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
    } else if (entry.type === "paper" || entry.type === "reveal") {
      ctx.beginPath();
      if (entry.type === "paper") addTornPath(ctx, { x: -width / 2, y: -height / 2, width, height });
      else ctx.rect(-width/2,-height/2,width,height);
      paintTear(ctx,canvasWidth,canvasHeight);
    } else if (entry.type === "tape") {
      ctx.fillStyle = "rgba(239,216,154,.86)";
      ctx.fillRect(-width / 2, -height / 2, width, height);
    } else if (entry.type === "sprocket") {
      ctx.fillStyle = "rgba(255,255,255,.72)";
      ctx.beginPath();
      ctx.roundRect(-width / 2, -height / 2, width, height, Math.max(2, width * 0.15));
      ctx.fill();
    }
    ctx.restore();
  });
}

function drawLayoutCanvas(canvas, sources, items = layoutState.items, limit = 1080, projectLook = layoutState.projectFilter) {
  const format = LAYOUT_FORMATS[layoutState.format];
  const height=Math.round(limit*format.height/format.width);
  if (canvas.width !== limit || canvas.height !== height) {
    canvas.width = limit;
    canvas.height = height;
  }
  const maxSource=Math.max(limit,height);
  const ctx = canvas.getContext("2d", { alpha: false });
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = "high";
  const plan = getLayoutPlan(layoutState.template, sources.length);
  const canvasColor = layoutState.color;
  ctx.fillStyle = canvasColor;
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  if (layoutState.background?.image) {
    drawLayoutCover(ctx, processed(layoutState.background.image,layoutState.backgroundFilter,maxSource,true), { x: 0, y: 0, width: canvas.width, height: canvas.height }, null);
  }
  // Match the preview's stacking order, including paper between photos.
  const layers = plan.slots.map((entry,index) => ({entry,index}));
  for (const entry of plan.decor) layers.push({entry});
  layers.sort((a,b) => (a.entry.z || 1) - (b.entry.z || 1));
  function drawSubject(item,entry) {
    if (!item.cut || item.hidden || item.opacity===0) return;
    const w=entry.width*canvas.width,h=entry.height*canvas.height;
    const r=subjectRect(item,entry);
    ctx.save();
    ctx.globalAlpha=(item.opacity??100)/100;
    ctx.translate(entry.x*canvas.width+w/2,entry.y*canvas.height+h/2);
    ctx.rotate(entry.rotation*Math.PI/180);
    const subject=processed(item.cut.image,item.filter,maxSource,true);
    ctx.drawImage(processed(subject,item.cutFilter,maxSource,subject===item.cut.image),(r.x-.5)*w,(r.y-.5)*h,r.width*w,r.height*h);
    ctx.restore();
  }
  for (const {entry,index} of layers) {
    if (index === undefined) drawCanvasDecor(ctx,[entry],canvas.width,canvas.height,canvasColor);
    else if (sources[index]) {
      const item=items[index];
      const source=sources[index];
      const adjusted=enabled(item.filter) && !item.hidden && item.cut?.mode!=="remove"
        ? {kind:"image",value:processed(source.value,item.filter,maxSource,item.kind==="image",source.kind==="sample")}
        : source;
      drawLayoutSlot(ctx,adjusted,entry,item,canvas.width,canvas.height,index);
      if (!item.cut?.front) drawSubject(item,entry);
    }
  }
  items.forEach((item,i)=>{if(item.cut?.front) drawSubject(item,plan.slots[i]);});
  grade(canvas,projectLook);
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

async function prepareGifResource(item,rasterOnly=false) {
  const data = await item.file.arrayBuffer();
  if (window.ImageDecoder && !rasterOnly) {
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
    if (item.hidden || item.opacity === 0) return {kind:"image", image:null};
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

// One local draft. Keep original files in IndexedDB and store only editing values in history.
let draftTimer;
let draftDatabase;
let draftRevision = 0;
function openDraftDB() {
  return draftDatabase ||= new Promise((resolve,reject) => {
    const request = indexedDB.open("framepost-studio",1);
    request.onupgradeneeded = () => request.result.createObjectStore("draft");
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

async function saveDraftNow() {
  const version = ++draftRevision;
  clearTimeout(draftTimer);
  try {
    const db = await openDraftDB();
    if (version !== draftRevision) return;
    const draft = snapshot();
    draft.items = draft.items.map(({image,url,cut,...values}) => ({...values,cut:savedCutout(cut)}));
    draft.background = draft.background?.file;
    draft.tearPhoto = draft.tearPhoto?.file;
    const transaction = db.transaction("draft","readwrite");
    const store = transaction.objectStore("draft");
    if (draft.items.length) store.put(draft,"last");
    else store.delete("last");
    await new Promise((resolve,reject) => {
      transaction.oncomplete = resolve;
      transaction.onabort = transaction.onerror = reject;
    });
  } catch {
    showLayoutToast("Couldn’t save this draft on your device. Export before closing.",5000);
  }
}

function saveDraft() {
  clearTimeout(draftTimer);
  draftTimer = setTimeout(saveDraftNow,450);
}

async function readDraft(keyOnly) {
  const db = await openDraftDB();
  const store = db.transaction("draft").objectStore("draft");
  const request = keyOnly ? store.getKey("last") : store.get("last");
  return new Promise((resolve,reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
readDraft(true).then(key => { if (key) byId("resumeStudio").hidden = false; }).catch(() => {});
byId("clearStudio").onclick = async () => {
  if (layoutState.busy || !window.confirm("Delete the Studio draft and its saved media from this browser? Your original files are safe.")) return;
  clearTimeout(draftTimer);
  draftRevision++;
  layoutState.busy = true;
  try {
    const db = await openDraftDB();
    const transaction = db.transaction("draft","readwrite");
    transaction.objectStore("draft").delete("last");
    await new Promise((resolve,reject) => {
      transaction.oncomplete = resolve;
      transaction.onerror = transaction.onabort = reject;
    });
    undoStack.length = redoStack.length = 0;
    Object.assign(layoutState,{...defaultEdit,...defaultTears,items:[],background:null,selectedIndex:0});
    collectMedia();
    releaseLayoutResult();
    byId("resumeStudio").hidden = true;
  } catch {
    showLayoutToast("Couldn’t delete this draft. Try again.");
  } finally { layoutState.busy = false; }
};
document.addEventListener("visibilitychange", () => {
  if (document.hidden && layoutElements.dialog.open) saveDraftNow();
});
byId("resumeStudio").onclick = async () => {
  if (layoutState.busy) return;
  if (!layoutState.items.length) {
    const loaded = [];
    layoutState.busy = true;
    try {
      const draft = await readDraft(false);
      if (!draft?.items.length) throw Error();
      for (const values of draft.items) {
        const item={...await decodeLayoutFile(values.file),...values};
        loaded.push(item);
        if (values.cut) item.cut=await restoreCutout(item.image,values.cut);
      }
      const background = draft.background ? await decodeLayoutBackground(draft.background) : null;
      const tearPhoto = draft.tearPhoto ? await decodeLayoutBackground(draft.tearPhoto) : null;
      Object.assign(layoutState,defaultEdit,defaultTears,draft,{items:loaded,background,tearPhoto});
      collectMedia();
    } catch {
      loaded.forEach(item => {URL.revokeObjectURL(item.url); if(item.cut?.url) URL.revokeObjectURL(item.cut.url);});
      showLayoutToast("Couldn’t restore this draft. Choose your media again.");
      return;
    } finally { layoutState.busy = false; }
  }
  layoutElements.dialog.showModal();
  renderLayoutStudio();
};

function localList(name) {
  try {const list=JSON.parse(localStorage.getItem("framepost-"+name)||"[]");return Array.isArray(list)?list:[];}
  catch {return [];}
}
function storeLocal(name,list) {
  try {localStorage.setItem("framepost-"+name,JSON.stringify(list));return true;}
  catch {showLayoutToast("Couldn’t save on this device. Check browser storage.");return false;}
}
const savedTemplates=()=>localList("templates");
const currentPlan=()=>getLayoutPlan(layoutState.template,layoutState.items.length);
const frameSlots=()=>currentPlan().slots.map(s=>({...s}));
const editFrame=()=>tool==="frames" && selected();
const framePoints=["nw","n","ne","e","se","s","sw","w","move"];
let snapping=true,linking=true,frameStart;
function assignFrames(slots) {
  if(isFree()) {
    slots.forEach((s,i)=>Object.assign(layoutState.items[i],{cx:s.x+s.width/2,cy:s.y+s.height/2,w:s.width,h:s.height,angle:s.rotation}));
  } else {
    layoutState.frames=slots.map(({x,y,width,height,rotation,z})=>({x,y,width,height,rotation,z}));
  }
}
function frameOverlay(guides=[]) {
  const preview=layoutElements.preview;
  preview.querySelectorAll(".frame-box,.align-line").forEach(el=>el.remove());
  preview.classList.toggle("frame-edit",!!editFrame());
  if (!selected()||selected().hidden) return;
  const highlight=tool==="filters" && ["frame","subject"].includes(filterTarget);
  if (!editFrame() && !highlight && !["adjust","layers"].includes(tool)) return;
  const slot=currentPlan().slots[layoutState.selectedIndex];
  const el=document.createElement("div");
  el.className="frame-box"+(selected().locked?" locked":"");
  positionSlot(el,slot);
  el.style.zIndex=65;
  if(!editFrame()) {
    el.classList.add("grade-outline");
    preview.append(el);
    return;
  }
  // Keep grips reachable even on full-bleed or rotated frames.
  const box=preview.getBoundingClientRect();
  const angle=slot.rotation*Math.PI/180,c=Math.cos(angle),s=Math.sin(angle);
  const w=slot.width*box.width,h=slot.height*box.height;
  const centerX=slot.x*box.width+w/2,centerY=slot.y*box.height+h/2;
  const placed=[];
  if (!selected().locked) for(const handle of framePoints){
    const dot=document.createElement("i");
    dot.dataset.edge=handle;
    const x=handle==="move"?0:handle.includes("w")?-w/2:handle.includes("e")?w/2:0;
    const y=handle.includes("n")?-h/2:handle.includes("s")?h/2:0;
    const px=clamp(centerX+x*c-y*s,10,box.width-10)-centerX;
    const py=clamp(centerY+x*s+y*c,10,box.height-10)-centerY;
    if(handle!=="move" && placed.some(([a,b])=>Math.hypot(px-a,py-b)<21))continue;
    placed.push([px,py]);
    dot.style.left="calc(50% + "+(px*c+py*s)+"px)";
    dot.style.top="calc(50% + "+(py*c-px*s)+"px)";
    el.append(dot);
  }
  preview.append(el);
  for (const {axis,at} of guides) {
    const line=document.createElement("i");line.className="align-line axis-"+axis;
    line.style[axis==="x"?"left":"top"]=at*100+"%";preview.append(line);
  }
  byId("frameAngle").value=Math.round(slot.rotation);
  byId("frameDegrees").value=Math.round(slot.rotation)+"°";
}
function renderTools() {
  if(tool!=="filters") frameOverlay();
  if(editFrame()){
    const {items,selectedIndex}=layoutState;
    const field=byId("frameSelect");
    field.replaceChildren(...items.map((item,i)=>new Option("Frame "+(i+1)+(item.hidden?" · hidden":""),i)));
    field.value=selectedIndex;
    byId("frameLock").textContent=selected().locked?"Unlock":"Lock";
    const order=frameSlots().map((s,i)=>({i,z:s.z})).sort((a,b)=>a.z-b.z);
    for (const id of ["frameAngle","frameReset","sendBack","sendFront"]) byId(id).disabled=!!selected().locked;
    if(order[0].i===selectedIndex) byId("sendBack").disabled=true;
    if(order.at(-1).i===selectedIndex) byId("sendFront").disabled=true;
    layoutElements.gestureHint.textContent=selected().locked?"Frame locked":"Drag · Pinch · Twist";
  }
  if(tool==="filters"&&selected()) renderFilters();
}
function syncFrames(slots,guides) {
  assignFrames(slots);
  layoutElements.preview.querySelectorAll(".layout-slot").forEach((el,i)=>{
    positionSlot(el,slots[i]);
    if(layoutState.items[i].cut) syncSubject(el,layoutState.items[i]);
  });
  frameOverlay(guides);
  scheduleProof();
}
new ResizeObserver(()=>{if(editFrame() && !frameStart)frameOverlay();}).observe(layoutElements.preview);
function bindFrameGestures(preview) {
  const fingers=new Map();
  let before,moved,handle;
  function measure() {
    const [a,b=a]=fingers.values();
    return {x:(a.x+b.x)/2,y:(a.y+b.y)/2,d:Math.max(1,Math.hypot(b.x-a.x,b.y-a.y)),a:Math.atan2(b.y-a.y,b.x-a.x)};
  }
  function start() {
    frameStart={...measure(),slots:frameSlots(),index:layoutState.selectedIndex,box:preview.getBoundingClientRect()};
  }
  preview.addEventListener("pointerdown",e=>{
    if(!editFrame() || layoutState.busy || previewOnly || e.button!==0 || fingers.size>=2)return;
    if(!fingers.size){
      handle=e.target.dataset.edge;
      const layer=e.target.closest(".layout-slot");
      if (!handle && layer) setLayoutSelection(Number(layer.dataset.index));
      if (!handle && !layer) return;
      if (handle==="move") handle=null;
      if (selected().locked||selected().hidden)return;
      before=snapshot();moved=false;
    } else handle=null;
    e.preventDefault();
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    if(e.isTrusted) preview.setPointerCapture(e.pointerId);
    start();
  });
  preview.addEventListener("pointermove",e=>{
    if(!fingers.has(e.pointerId)||!editFrame()||frameStart.index!==layoutState.selectedIndex||layoutState.busy)return;
    fingers.set(e.pointerId,{x:e.clientX,y:e.clientY});
    const p=measure(), {box,index}=frameStart;
    const dx=p.x-frameStart.x,dy=p.y-frameStart.y;
    if(!moved && fingers.size===1 && Math.hypot(dx,dy)<2)return;
    moved=true;
    const slots=frameStart.slots.map(s=>({...s})),s=slots[index];
    let guides=[];
    if(handle) resize(slots,index,handle,dx,dy,box,linking,i=>layoutState.items[i].locked);
    else {
      const factor=clamp(p.d/frameStart.d,.055/Math.min(s.width,s.height),3/Math.max(s.width,s.height));
      s.x+=dx/box.width+s.width*(1-factor)/2;
      s.y+=dy/box.height+s.height*(1-factor)/2;
      s.width*=factor;s.height*=factor;
      s.rotation=(s.rotation+(p.a-frameStart.a)*180/Math.PI+540)%360-180;
      if(snapping && Math.abs(s.rotation)<2)s.rotation=0;
      guides=snapMove(s,slots.filter((_,i)=>i!==index&&!layoutState.items[i].hidden),box,snapping);
    }
    syncFrames(slots,guides);
  });
  function end(e) {
    if(!fingers.delete(e.pointerId))return;
    if(fingers.size){start();return;}
    if(moved) commit(before);
    frameStart=null;before=null;renderTools();
  }
  for(const name of ["pointerup","pointercancel","lostpointercapture"])preview.addEventListener(name,end);
}
byId("frameSelect").onchange=e=>setLayoutSelection(Number(e.target.value));
byId("frameSnap").onclick=e=>e.currentTarget.setAttribute("aria-pressed",snapping=!snapping);
byId("frameLink").onclick=e=>e.currentTarget.setAttribute("aria-pressed",linking=!linking);
byId("frameLock").onclick=()=>change(()=>{selected().locked=!selected().locked;});
byId("frameReset").onclick=()=>change(()=>{
  const slots=frameSlots(),i=layoutState.selectedIndex;
  slots[i]=isFree()?gridPlan(slots.length)[i]:templatePlan(layoutState.template,slots.length).slots[i];
  assignFrames(slots);
});
let rotating;
byId("frameAngle").oninput=e=>{
  rotating ||= snapshot();
  const slots=frameSlots();slots[layoutState.selectedIndex].rotation=Number(e.target.value);
  syncFrames(slots);
};
byId("frameAngle").onchange=byId("frameAngle").onblur=()=>{if(rotating)commit(rotating);rotating=null;};
function reorderFrame(front) {
  change(()=>{
    const slots=frameSlots(),index=layoutState.selectedIndex;
    if (isFree()) {
      const [item]=layoutState.items.splice(index,1);
      layoutState.selectedIndex=front?slots.length-1:0;
      layoutState.items.splice(layoutState.selectedIndex,0,item);
    } else {
      const order=slots.map((_,i)=>i).filter(i=>i!==index).sort((a,b)=>slots[a].z-slots[b].z);
      order.splice(front?order.length:0,0,index);
      order.forEach((i,k)=>{ slots[i].z=2+k; });
      assignFrames(slots);
    }
  });
}
byId("sendBack").onclick=()=>reorderFrame(false);
byId("sendFront").onclick=()=>reorderFrame(true);
byId("saveLayout").onclick=()=>{
  const name=prompt("Name this layout. It saves the frames without your photos.","My layout "+(savedTemplates().length+1))?.trim();
  if(!name)return;
  const {template,format,paper,tearSeed,tearStyle,roughness,tearWidth,seams}=layoutState;
  const saved={name:name.slice(0,35),id:"saved-"+Date.now(),template,format,paper,tearSeed,tearStyle,roughness,tearWidth,seams,slots:frameSlots()};
  if(storeLocal("templates",[saved,...savedTemplates()]))showLayoutToast("Saved to Layout → Saved");
};
function applySaved(id) {
  const design=savedTemplates().find(s=>s.id===id);
  if(!design)return;
  const {slots,name,id:ignored,...values}=design;
  if(slots.length!==layoutState.items.length)return showLayoutToast("Choose "+slots.length+" layers to use this layout.");
  change(()=>{
    Object.assign(layoutState,values,{frames:null});
    if(isFree())slots.forEach((s,i)=>Object.assign(layoutState.items[i],{shape:s.shape,tearIndex:s.tearIndex??i}));
    assignFrames(slots);
    cropping=false;
  });
}

let proofTimer=0, proofRevision=0, comparing=false;
const gifPreviews=new Map();
function stopProof() {
  cancelAnimationFrame(proofTimer);proofTimer=0;proofRevision++;
  for (const entry of gifPreviews.values()) if(entry.resource) disposeMotionResources([entry.resource]);
  gifPreviews.clear();
}
function filteredScene() {
  return enabled(layoutState.projectFilter) || (layoutState.background && enabled(layoutState.backgroundFilter)) ||
    layoutState.items.some(i=>enabled(i.filter)||i.cut&&enabled(i.cutFilter));
}
function previewSource(item,i,time) {
  if(item.hidden || item.opacity===0)return null;
  if(item.kind==="video"){
    const v=layoutElements.preview.querySelector('.layout-slot[data-index="'+i+'"] video');
    return v?.readyState>=2?{kind:"image",value:v}:null;
  }
  if(item.kind==="gif"){
    let state=gifPreviews.get(item.url);
    if(!state) {
      const revision=proofRevision;
      state={};gifPreviews.set(item.url,state);
      prepareGifResource(item,true).then(resource=>{
        if(revision===proofRevision){state.resource=resource;state.start=performance.now();}
        else disposeMotionResources([resource]);
      }).catch(()=>{});
    }
    if(state.resource) {
      const r=state.resource;
      let t=(time-state.start)/1000%r.total,j=0;
      while(j<r.durations.length-1 && t>=r.durations[j]) t-=r.durations[j++];
      renderRasterGifFrame(r,j);
      return {kind:"image",value:r.canvas};
    }
  }
  return {kind:"image",value:item.image};
}
function scheduleProof() {
  if(proofTimer)return;
  const preview=layoutElements.preview;
  const step=time=>{
    proofTimer=0;
    const active=layoutElements.dialog.open && filteredScene();
    let c=preview.querySelector(".filter-proof");
    if(!active) {
      c?.remove();preview.classList.remove("graded");
      if(gifPreviews.size)stopProof();
      return;
    }
    if(!c){
      c=document.createElement("canvas");c.className="filter-proof";c.setAttribute("aria-hidden","true");preview.append(c);
    }
    c.hidden=comparing;
    preview.classList.toggle("graded",!comparing);
    if (comparing || layoutState.busy) return;
    const sources=layoutState.items.map((item,i)=>previewSource(item,i,time));
    const max=layoutHasMotion()?480:previewOnly?1080:720;
    drawLayoutCanvas(c,sources,layoutState.items,max);
    if(layoutHasMotion()) proofTimer=requestAnimationFrame(step);
  };
  proofTimer=requestAnimationFrame(step);
}
function bindCompare(preview) {
  let timer,origin;
  const stop=()=>{
    clearTimeout(timer);origin=null;
    if(comparing){comparing=false;byId("studioToast").classList.remove("visible");scheduleProof();}
  };
  preview.addEventListener("pointerdown",e=>{
    if(tool!=="filters" || !filteredScene() || !e.isPrimary) {stop();return;}
    origin={x:e.clientX,y:e.clientY};
    timer=setTimeout(()=>{
      comparing=true;scheduleProof();showLayoutToast("Original",30000);
    },350);
  });
  preview.addEventListener("pointermove",e=>{if(origin && Math.hypot(e.clientX-origin.x,e.clientY-origin.y)>6)stop();});
  for(const event of ["pointerup","pointercancel","lostpointercapture","pointerleave"]) preview.addEventListener(event,stop);
}

let filterTarget="frame", filterTab="look", copiedLook, activeLookSlider, thumbKey="";
const originalLook=()=>({name:"Original",amount:100,params:{}});
function targetKey(){
  if(filterTarget==="project")return [layoutState,"projectFilter"];
  if(filterTarget==="background")return [layoutState,"backgroundFilter"];
  return [selected(),filterTarget==="subject"?"cutFilter":"filter"];
}
function chosenLook(){
  const [obj,key]=targetKey();
  return obj?.[key]||originalLook();
}
function assignLook(f) {
  const [obj,key]=targetKey();
  if(obj)obj[key]=f;
  scheduleProof();
}
function applyLook(f) {
  if(layoutState.busy)return;
  const before=snapshot();assignLook(f);commit(before);renderFilters();
}
function thumbSource(){
  if(filterTarget==="background")return layoutState.background?.image;
  if(filterTarget==="subject")return selected().cut?.image;
  if(filterTarget==="project"){
    const thumbnail=document.createElement("canvas");
    const sources=layoutState.items.map((item,i)=>{
      const value=item.image||layoutElements.preview.querySelector('.layout-slot[data-index="'+i+'"] video');
      return value && (item.image||value.readyState>=2)?{kind:"image",value}:null;
    });
    drawLayoutCanvas(thumbnail,sources,layoutState.items,144,null);
    return thumbnail;
  }
  return selected().image||layoutElements.preview.querySelector(".layout-slot.selected video");
}
function renderLookStrip() {
  const row=byId("lookStrip");
  const group=byId("lookGroup").value;
  const key=[filterTarget,layoutState.selectedIndex,group,selected()?.url,selected()?.cut?.url,layoutState.background?.url,layoutState.template].join("/");
  if(thumbKey!==key || !row.children.length) {
    const image=thumbSource();
    thumbKey=key;
    row.replaceChildren();
    const base=document.createElement("canvas");
    base.width=106;base.height=76;
    const ctx=base.getContext("2d");
    if(image && (image.videoWidth||image.naturalWidth||image.width))drawLayoutCover(ctx,image,{x:0,y:0,width:106,height:76},null);
    else {
      const gradient=ctx.createLinearGradient(0,0,106,76);
      ["#07091a","#ab3075","#efa569","#faf1c7"].forEach((c,i)=>gradient.addColorStop(i/3,c));
      ctx.fillStyle=gradient;ctx.fillRect(0,0,106,76);
    }
    for(const look of looks){
      if(group!=="All" && look.family && look.family!==group)continue;
      const btn=document.createElement("button");btn.dataset.look=look.name;
      const tile=base.cloneNode();tile.getContext("2d",{willReadFrequently:true}).drawImage(base,0,0);
      grade(tile,{...look,amount:100});
      const label=document.createElement("span");label.textContent=look.name;
      btn.append(tile,label);row.append(btn);
    }
  }
  const f=chosenLook();
  for(const btn of row.children) {
    const active=btn.dataset.look===f.name;
    btn.classList.toggle("active",active);btn.setAttribute("aria-pressed",active);
  }
  byId("lookAmount").value=f.amount;
  byId("lookValue").value=f.amount+"%";
  revealActive(row);
}
function renderFilters() {
  if(!selected())return;
  const options=layoutState.items.map((item,i)=>[i===layoutState.selectedIndex?"frame":"frame-"+i,"Frame "+(i+1)]);
  options.push(["project","Project"]);
  if(layoutState.background)options.push(["background","Background"]);
  if(selected().cut)options.push(["subject","Cutout"]);
  if(!options.some(([v])=>v===filterTarget))filterTarget="frame";
  frameOverlay();
  const scope=byId("filterScope");
  scope.replaceChildren(...options.map(([v,name])=>new Option(name,v)));
  scope.value=filterTarget;
  layoutElements.gestureHint.textContent="Hold photo for original";
  for (const [key,btn] of [["look","Looks"],["tune","Tune"],["more","More"]]) {
    byId(key+"Panel").hidden=filterTab!==key;
    byId("filter"+btn).setAttribute("aria-pressed",filterTab===key);
  }
  if(filterTab==="look")renderLookStrip();
  if(filterTab==="tune")renderTune();
  if(filterTab==="more"){
    const list=localList("looks");
    byId("savedLooks").replaceChildren(...(list.length?list.map((l,i)=>new Option(l.name,i)):[new Option("No saved presets","")]));
    byId("useLook").disabled=byId("deleteLook").disabled=!list.length;
    byId("pasteLook").disabled=!copiedLook;
  }
}
function renderTune(){
  const f=chosenLook(), key=byId("tuneKey").value;
  const slider=byId("tuneAmount");slider.min=positive.has(key)?0:-100;
  slider.value=f.params[key]||0;
  byId("tuneLabel").textContent=controls[key];
  byId("tuneValue").value=slider.value;
  byId("duoToggle").setAttribute("aria-pressed",!!f.params.duo);
  byId("duoLow").value=f.params.low||"#080808";byId("duoHigh").value=f.params.high||"#ffe9c3";
}
function tuned(params){
  const f=chosenLook();
  return {...f,name:"Custom",params:{...f.params,...params}};
}
byId("lookGroup").replaceChildren(...["All",...new Set(looks.map(l=>l.family).filter(Boolean))].map(name=>new Option(name,name)));
byId("tuneKey").replaceChildren(...Object.entries(controls).map(([key,label])=>new Option(label,key)));
byId("filterScope").onchange=e=>{
  const value=e.target.value;
  if(value.startsWith("frame-")){
    filterTarget="frame";
    setLayoutSelection(Number(value.slice(6)));
  } else {filterTarget=value;renderFilters();}
};
byId("lookGroup").onchange=renderLookStrip;
byId("tuneKey").onchange=renderTune;
byId("filterLooks").onclick=()=>{filterTab="look";renderFilters();};
byId("filterTune").onclick=()=>{filterTab="tune";renderFilters();};
byId("filterMore").onclick=()=>{filterTab="more";renderFilters();};
byId("lookStrip").onclick=e=>{
  const name=e.target.closest("button")?.dataset.look;
  const look=looks.find(l=>l.name===name);
  if(look)applyLook({...look,amount:100});
};
for(const id of ["lookAmount","tuneAmount","duoHigh","duoLow"]){
  const input=byId(id);
  input.oninput=()=>{
    if(layoutState.busy)return;
    activeLookSlider ||= snapshot();
    if(id==="lookAmount") {
      assignLook({...chosenLook(),amount:Number(input.value)});
      byId("lookValue").value=input.value+"%";
    } else {
      const params=id==="tuneAmount"?{[byId("tuneKey").value]:Number(input.value)}:{duo:true,[id==="duoLow"?"low":"high"]:input.value};
      assignLook(tuned(params));renderTune();
    }
  };
  input.onchange=input.onblur=()=>{if(activeLookSlider)commit(activeLookSlider);activeLookSlider=null;};
}
byId("duoToggle").onclick=()=>applyLook(tuned({duo:!chosenLook().params.duo}));
byId("copyLook").onclick=()=>{copiedLook=chosenLook();renderFilters();showLayoutToast("Copied. Select another frame and tap Paste.");};
byId("pasteLook").onclick=()=>{if(copiedLook)applyLook(copiedLook);};
byId("resetLook").onclick=()=>applyLook(null);
byId("saveLook").onclick=()=>{
  const f=chosenLook(),name=prompt("Name your filter preset",f.name)?.trim();
  if(name&&storeLocal("looks",[{...f,name:name.slice(0,35)},...localList("looks")]))renderFilters();
};
byId("useLook").onclick=()=>applyLook(localList("looks")[byId("savedLooks").value]);
byId("deleteLook").onclick=()=>{
  const list=localList("looks"),index=byId("savedLooks").value;
  if(list[index] && confirm("Delete “"+list[index].name+"”?")){list.splice(index,1);storeLocal("looks",list);renderFilters();}
};

const ui = layoutElements;
bindFrameGestures(ui.preview);
bindCompare(ui.preview);
ui.inputEmpty.onchange = e => addLayoutFiles(e.target.files,true);
ui.inputAdd.onchange = e => addLayoutFiles(e.target.files);
ui.addMedia.onclick = byId("emptyStudio").onclick = () => ui.inputAdd.click();
ui.close.onclick = () => { if (!layoutState.busy) ui.dialog.close(); };
ui.dialog.oncancel = e => {
  if (layoutState.busy || previewOnly) e.preventDefault();
  if (previewOnly) setPreviewOnly(false);
};
ui.dialog.onclose = () => {
  saveDraftNow();
  byId("resumeStudio").hidden = !layoutState.items.length;
  ui.preview.replaceChildren();
  ui.mediaTray.replaceChildren();
  stopProof(); clearGrades();
};
byId("studioUndo").onclick = () => travel(undoStack,redoStack);
byId("studioRedo").onclick = () => travel(redoStack,undoStack);
byId("studioPreview").onclick = () => setPreviewOnly(true);
byId("studioStage").onclick = () => { if (previewOnly) setPreviewOnly(false); };
byId("collapseDrawer").onclick = () => showPanel(null);
for (const button of document.querySelectorAll("[data-tool]")) {
  button.onclick = () => showPanel(tool === button.dataset.tool ? null : button.dataset.tool);
}
byId("openCutout").onclick=byId("layerCutout").onclick=async()=>{
  const item=selected();
  if (layoutState.busy || item?.kind!=="image" || item.locked || item.hidden) return;
  const plan=getLayoutPlan(layoutState.template,layoutState.items.length);
  const index=layoutState.selectedIndex;
  const entry=plan.slots[index], r=subjectRect(item,entry);
  const bounds={x:-r.x/r.width,y:-r.y/r.height,width:1/r.width,height:1/r.height,above:[]};
  // Map overlapping frames back into this photo, including tilted prints.
  const format=LAYOUT_FORMATS[layoutState.format];
  function rotate(x,y,angle) {
    const a=angle*Math.PI/180;
    return [x*Math.cos(a)-y*Math.sin(a),x*Math.sin(a)+y*Math.cos(a)];
  }
  plan.slots.forEach((other,i)=>{
    if (i===index || layoutState.items[i].hidden || other.z<entry.z || (other.z===entry.z && i<index)) return;
    const dx=(other.x+other.width/2-entry.x-entry.width/2)*format.width;
    const dy=(other.y+other.height/2-entry.y-entry.height/2)*format.height;
    bounds.above.push([[-1,-1],[1,-1],[1,1],[-1,1]].map(([x,y])=>{
      const [a,b]=rotate(x*other.width*format.width/2,y*other.height*format.height/2,other.rotation);
      const [u,v]=rotate(dx+a,dy+b,-entry.rotation);
      return [(u/format.width/entry.width+.5-r.x)/r.width,(v/format.height/entry.height+.5-r.y)/r.height];
    }));
  });
  const renderProof=(canvas,cut)=>{
    const items=layoutState.items.map((value,i)=>i===index?{...value,cut}:value);
    const sources=items.map((value,i)=>{
      const media=ui.preview.querySelector('.layout-slot[data-index="'+i+'"] .layout-mask > :first-child');
      if (value.kind==="video" && media.readyState<2) return null;
      return {kind:"image",value:value.image||media};
    });
    drawLayoutCanvas(canvas,sources,items);
  };
  try {
    await editCutout(item,bounds,cut=>change(()=>{item.cut=cut;}),renderProof);
  } catch { showLayoutToast("Couldn’t open the cutout editor. Try a smaller photo."); }
};
byId("cropMode").onclick = () => { cropping = !cropping; renderCropEditor(); };
function refreshTears() {
  const plan = getLayoutPlan(layoutState.template,layoutState.items.length);
  ui.preview.querySelectorAll(".layout-slot").forEach((el,i) => applyTear(el,plan.slots[i],i));
  ui.preview.querySelectorAll(".layout-decor.paper").forEach(el => { el.style.clipPath = getTear("torn").clip; });
  const reveal = plan.decor.filter(entry => entry.type === "reveal");
  const current = ui.preview.querySelector(".layout-decor.reveal");
  if (!reveal.length) current?.remove();
  else if (!current) appendPreviewDecor(ui.preview,reveal,layoutState.color);
  renderTearControls();
  scheduleProof();
}
function changeTears(values) {
  if (layoutState.busy || previewOnly) return;
  const before = snapshot();
  Object.assign(layoutState,values);
  refreshTears();
  commit(before);
}
function seamEntries() {
  const {template,items}=layoutState;
  if (!items.length) return [];
  return getLayoutPlan(template,items.length).slots.flatMap((slot,i)=>
    tearShapes.has(slot.shape) ? [{slot,i,index:slot.tearIndex??i}] : []);
}
function renderSeams() {
  const entries=seamEntries();
  const menu=byId("seamTarget");
  if (!entries.some(e=>String(e.index)===seamTarget)) seamTarget="all";
  const all=seamTarget==="all";
  const settings=seamSettings(seamTarget);
  const locked=all ? entries.length>0 && entries.every(e=>seamSettings(e.index).locked) : !!settings.locked;
  const build=[new Option("All seams","all"),...entries.map(({index},j)=>
    new Option("Seam "+(j+1)+(seamSettings(index).locked?" · locked":""),String(index)))];
  menu.replaceChildren(...build);
  menu.value=seamTarget;
  byId("lockSeam").textContent=locked?"Unlock":"Lock";
  byId("lockSeam").setAttribute("aria-pressed",locked);
  byId("shuffleTears").lastChild.nodeValue=all?"Shuffle tears":"Shuffle seam";
  byId("shuffleTears").disabled=layoutState.busy||locked;
  byId("tearRoughness").disabled=locked;
  byId("tearRoughness").value=settings.rough;
  byId("roughValue").value=settings.rough+"%";
  for (const el of byId("tearStyles").children) {
    el.disabled=locked;
    el.setAttribute("aria-pressed",el.dataset.rip===settings.style);
  }
  const highlight=entries.find(e=>String(e.index)===seamTarget);
  layoutElements.preview.querySelectorAll(".layout-slot").forEach((el,i)=>{
    el.classList.toggle("seam-focus",i===highlight?.i && tool==="seams");
  });
  layoutElements.preview.classList.toggle("editing-seams",tool==="seams");
}
function selectNearestSeam(event) {
  const rect=ui.preview.getBoundingClientRect();
  let best=Infinity, chosen;
  for (const {slot,index} of seamEntries()) {
    const angle=slot.rotation*Math.PI/180;
    const dx=event.clientX-rect.left-(slot.x+slot.width/2)*rect.width;
    const dy=event.clientY-rect.top-(slot.y+slot.height/2)*rect.height;
    const w=rect.width*slot.width,h=rect.height*slot.height;
    const x=dx*Math.cos(angle)+dy*Math.sin(angle)+w/2;
    const y=dy*Math.cos(angle)-dx*Math.sin(angle)+h/2;
    const path=getTear(slot.shape,index).points;
    for(let i=0;i<path.length;i+=3) {
      if (slot.shape!=="torn" && (path[i][1]===0 || path[i][1]===1)) continue;
      const d=Math.hypot(path[i][0]*w-x,path[i][1]*h-y);
      if (d<best) {best=d;chosen=index;}
    }
  }
  if (chosen!==undefined) {seamTarget=String(chosen);renderSeams();}
}
function setSeams(values) {
  const {template,seams}=layoutState;
  const next={...seams};
  for(const {index} of seamEntries()) {
    if (seamTarget!=="all" && String(index)!==seamTarget) continue;
    const current=seamSettings(index);
    if (current.locked && values.locked===undefined) continue;
    next[template+"/"+index]={...current,...values};
  }
  layoutState.seams=next;
  if (seamTarget==="all") {
    if (values.style!==undefined) layoutState.tearStyle=values.style;
    if (values.seed!==undefined) layoutState.tearSeed=values.seed;
    if (values.rough!==undefined) layoutState.roughness=values.rough;
  }
  refreshTears();
  renderSeams();
}
function changeSeams(values) {
  if(layoutState.busy || previewOnly) return;
  const before=snapshot();
  setSeams(values);
  commit(before);
}
byId("shuffleTears").onclick=()=>changeSeams({seed:crypto.getRandomValues(new Uint32Array(1))[0]});
byId("seamTarget").onchange=e=>{ seamTarget=e.target.value; renderSeams(); };
byId("lockSeam").onclick=e=>changeSeams({locked:e.currentTarget.getAttribute("aria-pressed")!=="true"});
byId("tearStyles").onclick=e=>{
  if (e.target.dataset.rip) changeSeams({style:e.target.dataset.rip});
};
let beforeRough;
byId("tearRoughness").oninput=e=>{
  beforeRough ||= snapshot();
  setSeams({rough:Number(e.target.value)});
};
byId("tearRoughness").onchange=byId("tearRoughness").onblur=()=>{
  if (beforeRough) commit(beforeRough);
  beforeRough=null;
};
byId("tearShapes").onclick=()=>{showPanel("seams");showLayoutToast("Tap a tear to edit just that seam.");};
byId("tearBack").onclick=()=>showPanel("tears");
byId("finishSeams").onclick=()=>showPanel(previousTool);
let previousTool;
byId("editTears").onclick = () => {
  if (tool !== "tears" && tool !== "seams") previousTool = tool;
  showPanel(tool === "tears" ? previousTool : "tears");
};
byId("finishTears").onclick = () => showPanel(previousTool);
byId("resetTears").onclick = () => changeTears({tearMode:"natural",tearColor:"#e8e1d6",tearPhoto:null,tearWidth:12});
for (const el of ui.dialog.querySelectorAll("[data-paper-color]")) {
  el.onclick = () => changeTears({tearMode:"color",tearColor:el.dataset.paperColor,tearPhoto:null});
}
byId("tearCanvas").onclick = () => changeTears({tearMode:"canvas",tearPhoto:null});
byId("tearPhoto").onclick = () => byId("tearFile").click();
byId("tearFile").onchange = async e => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file || layoutState.busy) return;
  const before = snapshot();
  layoutState.busy = true;
  renderLayoutStudio();
  try {
    const photo = await decodeLayoutBackground(file);
    Object.assign(layoutState,{tearMode:"photo",tearPhoto:photo,tearWidth:Math.max(48,layoutState.tearWidth)});
    commit(before);
  } catch (error) { showLayoutToast(error.message); }
  finally { layoutState.busy = false; renderLayoutStudio(); }
};
for (const input of [byId("tearWidth"),byId("tearColor")]) {
  let before;
  input.oninput = () => {
    if (layoutState.busy) return;
    before ||= snapshot();
    if (input.type === "range") layoutState.tearWidth = Number(input.value);
    else Object.assign(layoutState,{tearMode:"color",tearColor:input.value,tearPhoto:null});
    refreshTears();
  };
  input.onchange = input.onblur = () => {
    if (before) commit(before);
    before = null;
  };
}
byId("paperToggle").onclick = () => change(() => { layoutState.paper = !layoutState.paper; });
attachLayoutGestures(ui.preview);
showPanel("layout");

ui.categoryOptions.onclick = e => {
  const button = e.target.closest("[data-layout-category]");
  if (!button || layoutState.busy) return;
  layoutState.category = button.dataset.layoutCategory;
  ui.templateOptions.scrollLeft = 0;
  renderTemplateOptions();
};
ui.templateOptions.onclick = e => {
  const id = e.target.closest("[data-layout-template]")?.dataset.layoutTemplate;
  if (!id || layoutState.template === id) return;
  if(id.startsWith("saved-")) return applySaved(id);
  if (id !== "free" && layoutState.items.length > TEMPLATE_LIMIT) {
    showLayoutToast("Templates fit up to six layers. Remove layers or keep using Freeform.");
    return;
  }
  change(() => {
    cropping = false;
    if (id === "free") enterFreeform();
    else {layoutState.frames=null;layoutState.template=id;}
  });
};
ui.formatOptions.onclick = e => {
  const id = e.target.closest("[data-layout-format]")?.dataset.layoutFormat;
  if (id && id !== layoutState.format) change(() => { layoutState.format = id; });
};
ui.colorOptions.onclick = e => {
  const color = e.target.closest("[data-layout-color]")?.dataset.layoutColor;
  if (color) change(() => { layoutState.color = color; clearLayoutBackground(false); });
};
ui.chooseBackground.onclick = () => ui.backgroundInput.click();
ui.clearBackground.onclick = () => change(() => clearLayoutBackground(false));
ui.backgroundInput.onchange = async e => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file || layoutState.busy) return;
  const before = snapshot();
  layoutState.busy = true;
  renderLayoutStudio();
  try {
    layoutState.background = await decodeLayoutBackground(file);
    commit(before);
  } catch (error) { showLayoutToast(error.message); }
  finally { layoutState.busy = false; renderLayoutStudio(); }
};

for (const input of ui.dialog.querySelectorAll("input[type=range]")) {
  if (!["layoutZoomRange","layoutXRange","layoutYRange","layoutOpacityRange"].includes(input.id)) continue;
  let before;
  input.oninput = () => {
    const item = selected();
    if (!item || item.locked || layoutState.busy) return;
    before ||= snapshot();
    const value = Number(input.value);
    const el = ui.preview.querySelector(".selected");
    if (input.id === "layoutOpacityRange") item.opacity = value;
    else if (isFree() && !cropping) {
      if (input === ui.zoomRange) { item.h = item.h*value/(100*item.w); item.w = value/100; }
      if (input === ui.xRange) item.angle = value;
      if (input === ui.yRange) item.cy = value/100;
      positionSlot(el,getLayoutPlan("free",layoutState.items.length).slots[layoutState.selectedIndex]);
      if(filteredScene()) frameOverlay();
    } else {
      if (input === ui.zoomRange) item.zoom = value/100;
      if (input === ui.xRange) item.positionX = value;
      if (input === ui.yRange) item.positionY = value;
    }
    updateMedia(el,item);
    scheduleProof();
    ui.exportButton.disabled = !layoutState.items.some(i => !i.hidden && i.opacity !== 0);
    renderCropEditor();
  };
  input.onchange = input.onblur = () => {
    if (before) commit(before);
    before = null;
  };
}
ui.resetCrop.onclick = () => change(() => {
  const item = selected();
  if (isFree() && !cropping) {
    const s = gridPlan(layoutState.items.length)[layoutState.selectedIndex];
    Object.assign(item,{cx:s.x+s.width/2,cy:s.y+s.height/2,w:s.width,h:s.height,angle:0});
  } else Object.assign(item,{zoom:1,positionX:0,positionY:0});
});
function moveLayer(delta) {
  const index = layoutState.selectedIndex;
  const next = index + delta;
  if (!layoutState.items[next]) return;
  change(() => {
    const items = layoutState.items;
    [items[index],items[next]] = [items[next],items[index]];
    layoutState.selectedIndex = next;
  });
}
ui.moveLeft.onclick = () => moveLayer(-1);
ui.moveRight.onclick = () => moveLayer(1);
byId("lockLayer").onclick = () => change(() => { selected().locked = !selected().locked; });
byId("hideLayer").onclick = () => change(() => { selected().hidden = !selected().hidden; });
byId("removeLayer").onclick = () => change(() => {
  if (layoutState.frames) layoutState.frames=layoutState.frames.filter((_,i)=>i!==layoutState.selectedIndex);
  layoutState.items.splice(layoutState.selectedIndex,1);
  if (!layoutState.items.length) layoutState.frames=null;
  layoutState.selectedIndex = Math.min(layoutState.selectedIndex,layoutState.items.length-1);
  cropping = false;
});
byId("copyLayer").onclick = () => {
  if (!canAdd(selected().kind,layoutState.items)) return showLayoutToast("Up to 8 layers, 2 videos and 3 GIFs.");
  change(() => {
    if (!isFree() && (layoutState.frames || layoutState.items.length >= TEMPLATE_LIMIT)) enterFreeform();
    const copy = { ...selected(), locked:false, hidden:false };
    if (isFree() && copy.tearIndex!==undefined) {
      copy.tearIndex=Math.max(...layoutState.items.map(i=>i.tearIndex??0))+1;
      layoutState.seams={...layoutState.seams,["free/"+copy.tearIndex]:seamSettings(selected().tearIndex)};
    }
    if (isFree()) { copy.cx = clamp(copy.cx+.05,.1,.9); copy.cy = clamp(copy.cy+.05,.1,.9); }
    layoutState.items.push(copy);
    layoutState.selectedIndex = layoutState.items.length-1;
  });
};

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

window.addEventListener("pagehide", event => {
  if (event.persisted) return;
  for (const url of mediaUrls) URL.revokeObjectURL(url);
  releaseLayoutResult();
});

renderLayoutStudio();
