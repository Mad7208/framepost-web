# FramePost Web

A mobile-first, installable web app that formats photos and videos for Instagram,
Reels, and TikTok without cropping the original frame.

## Features

- Up to 20 photos at once
- Exact 1080 px Instagram post, square, landscape, and story formats
- Single-video portrait workflow with 1080 × 1920 TikTok/Reel output
- Edge-to-edge Fill mode that center-crops landscape video for portrait screens
- Preserves the video's audio and exports MP4 on Safari
- Smooth preview and frame-paced 30 FPS export for iPhone screen recordings
- Real-time, on-device video rendering with progress and cancellation
- Robust iPhone screen-recording detection, including MOV files without a MIME type
- Muted decode warmup for screen recordings that otherwise stall in iOS Safari
- Fill crop plus blurred, black, and white framing options
- Adjustable backdrop shading
- Batch sharing on supported phones, with download fallback
- Progressive Web App support for Add to Home Screen
- Network-first app navigation and forced service-worker update checks
- Local-only media processing: selected photos and videos are never uploaded
- No dependencies, analytics, accounts, or backend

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

Photo and video rendering occurs inside the browser with the Canvas,
MediaRecorder, and Web Audio APIs. Video exports run in real time and are best
suited to clips up to five minutes; longer videos can be opened and previewed,
but must be trimmed to five minutes or less before export. Keep the app open
until the export finishes.
