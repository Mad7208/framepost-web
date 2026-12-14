# FramePost Web

A mobile-first, installable social media studio for formatting photos and video,
making GIFs, and building mixed-media layouts for Instagram, Reels, and TikTok.

## Features

- Up to 20 photos at once
- Video-to-GIF maker with an 8-second trimmer, three motion settings, two output sizes, and looping export
- Mixed-media Layout Studio with 36 templates across Clean, Editorial, Collage, and Torn/Texture styles
- Layout tiles can combine photos, animated GIFs, and videos on the same canvas
- Direct touch framing: drag a tile to reposition its media and pinch with two fingers to resize it
- Per-tile sliders remain available for precise size, horizontal position, vertical position, reset, and layer order
- Optional full-canvas background photo behind the torn and mixed-media templates without consuming a media tile
- Still layouts export as full-resolution JPG; motion layouts export as stable 30 FPS MP4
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
