# FramePost Web

A mobile-first, installable social media studio for formatting photos and video,
making GIFs, and building mixed-media layouts for Instagram, Reels, and TikTok.

## Features

- Up to 20 photos at once
- Video-to-GIF maker with an 8-second trimmer, three motion settings, two output sizes, and looping export
- FramePost Studio keeps the canvas visible above Layout, Adjust, Layers, and Canvas controls. Tap the active tool to collapse it or use full-screen preview.
- Swipe through 39 templates including 15 torn and textured layouts. Use up to six layers per template, or eight in Freeform, with up to two videos and three GIFs.
- In a template, drag and pinch to crop each photo, GIF, or video. In Freeform, drag to move a layer, pinch to resize, and twist to rotate. Double-tap to switch between moving and cropping.
- Choose Torn → Ripped Split or Torn Stack to layer separate photos with irregular seams. Tap Shuffle tears under the canvas to change the cuts without moving the photos. Undo, drafts, and exports preserve the exact pattern. A seam already flattened into a source JPG stays part of that photo.
- Open Tear fill beside Shuffle tears to pick a color, a separate photo, or the current canvas background. Adjust Width to reveal more or less of it. One fill spans the slide and uses no media slot.
- Change stacking order, duplicate, hide, lock, remove, and adjust opacity. Undo and redo keep up to 24 edits during the session.
- Pick a full-canvas background photo without using a layer, or select a solid color. Paper borders are optional.
- Studio saves one draft with the original media in this browser’s local storage (IndexedDB), subject to available space. Use Resume Studio draft or Delete on the home screen. Clearing browser data removes the draft.
- Export a JPG or a silent six-second MP4 at 30 fps in 4:5, square, or 9:16.
- Exact 1080 px Instagram post, square, landscape, and story formats
- Single-video portrait workflow with 1080 × 1920 TikTok/Reel output
- Edge-to-edge Fill mode that center-crops landscape video for portrait screens
- Preserves the video's audio and exports MP4 on Safari
- Frame-accurate hardware WebCodecs export that preserves the source frame rate and timing
- On-device, frame-by-frame video encoding with progress and cancellation
- Robust iPhone screen-recording detection, including MOV files without a MIME type
- Muted decode warmup for screen recordings that otherwise stall in iOS Safari
- Fill crop plus blurred, black, and white framing options
- Adjustable backdrop shading
- Batch sharing on supported phones, with download fallback
- Progressive Web App support for Add to Home Screen
- Network-first app navigation and forced service-worker update checks
- Local-only media processing: selected photos and videos are never uploaded
- No analytics, accounts, uploads, or backend

## Local preview

Serve this folder over HTTP, then open the local URL in a browser. Service workers and installability do not work from `file://` URLs.

## GitHub Pages deployment

The app is hosted directly from the `main` branch with GitHub Pages. Because every
asset uses a relative path, it works from the repository subdirectory URL.

1. Open the repository's **Settings → Pages**.
2. Under **Build and deployment**, choose **Deploy from a branch**.
3. Select **main**, select **/(root)**, and save.
4. Open the published `github.io` URL on the iPhone.

## Optional Render deployment

This is a dependency-free Render Static Site:

- Build command: `echo "No build required"`
- Publish directory: `.`

The included `render.yaml` can also be deployed as a Render Blueprint.

### Deploy to Render from Windows

1. Create a GitHub, GitLab, or Bitbucket repository and upload this folder's contents.
2. In the Render dashboard, choose **New → Static Site** and connect that repository.
3. Use `echo "No build required"` as the build command and `.` as the publish directory.
4. Create the site and wait for the deploy status to become **Live**.
5. Open the resulting `onrender.com` URL on the iPhone.

Render can also read `render.yaml` through **New → Blueprint**, which fills in the static-site settings automatically.

## iPhone use

1. Open the deployed HTTPS URL in Safari.
2. Tap **Share**.
3. Choose **Add to Home Screen**.
4. Launch FramePost from the new Home Screen icon.

Photo and video rendering occurs inside the browser. Video export uses WebCodecs
with source timestamps preserved, so it may run faster or slower than real time
without dropping frames. The MediaRecorder path remains as a compatibility
fallback. Clips must be five minutes or shorter; keep the app open until export
finishes.

## Third-party software

FramePost vendors Mediabunny 1.66.5 under the Mozilla Public License 2.0. Its
license is included at `vendor/mediabunny-LICENSE.txt`.

FramePost also vendors gifenc 1.0.3 under the MIT License. Its license is
included at `vendor/gifenc-LICENSE.md`.

FramePost vendors omggif 1.0.10 under the MIT License for animated GIF layout
support in iPhone Safari. Its license is included at `vendor/omggif-LICENSE.txt`.
