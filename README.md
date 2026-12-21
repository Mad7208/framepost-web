# FramePost Web

A mobile-first, installable social media studio for formatting photos and video,
making GIFs, and building mixed-media layouts for Instagram, Reels, and TikTok.

## Features

- Up to 20 photos at once
- Video-to-GIF maker with an 8-second trimmer, three motion settings, two output sizes, and looping export
- FramePost Studio keeps the canvas visible above Layout, Adjust, Frames, Filters, Layers, and Canvas controls. Tap the active tool to collapse it or use full-screen preview.
- Swipe through 60 templates including 35 torn and textured layouts. Use up to six layers per template, or eight in Freeform, with up to two videos and three GIFs.
- In a template, drag and pinch to crop each photo, GIF, or video. In Freeform, drag to move a layer, pinch to resize, and twist to rotate. Double-tap to switch between moving and cropping.
- Open **Layout → New 20** for Ripped Magazine, DIY Punk Zine, Shredded, Paste-Up and Breakout. Start with at least two photos to see how the layouts differ. Add a cutout under Adjust to bring a subject across the edge of a Breakout frame.
- In **Frames**, drag a frame or its center grip, resize with an edge or corner, or pinch and twist. Snap shows alignment guides. Link edges resizes neighboring frames that share a straight divider. Use the frame menu for covered layers, then Back or Front to change their order. Save layout stores a design without media on this device. Reuse it under Layout → Saved with the same number of layers.
- **Filters** has 41 looks and an Original option. Tap a frame or choose a target in the menu. Frame filters affect the source and its cutout. Cutout adds a separate treatment to the subject. Background targets a background photo. Project applies last, across the current composition. Hold the canvas to compare against the unfiltered version.
- Use Mix for intensity or Tune for light, color, texture and duotone adjustments. The ••• menu copies, pastes, saves and resets looks. Presets and saved layouts stay in this browser and disappear if you clear its site data.
- Choose Torn → Ripped Split or Torn Stack to layer separate photos with irregular seams. Tap Shuffle tears under the canvas to change the cuts without moving the photos. Undo, drafts, and exports preserve the exact pattern. A seam already flattened into a source JPG stays part of that photo.
- Open Tear fill beside Shuffle tears to pick a color, a separate photo, or the current canvas background. Adjust Width to reveal more or less of it. One fill spans the slide and uses no media slot.
- Change stacking order, duplicate, hide, lock, remove, and adjust opacity. Undo and redo keep up to 24 edits during the session.
- Pick a full-canvas background photo without using a layer, or select a solid color. Paper borders are optional.
- Studio saves one draft with the original media in this browser’s local storage (IndexedDB), subject to available space. Use Resume Studio draft or Delete on the home screen. Clearing browser data removes the draft.
- Export a JPG or a silent six-second MP4 at 30 fps in 4:5, square, or 9:16.
- Exact 1080 px Instagram post, square, landscape, and story formats
- Single-video portrait workflow with 1080 × 1920 TikTok/Reel output
- Edge-to-edge Fill mode that center-crops landscape video for portrait screens
- For a full landscape clip inside a portrait video, select **Blur**. Choose Soft, Smooth (default), or Cinematic, then adjust blur strength and backdrop shade independently. The foreground is drawn separately and stays sharp.
- **iPhone optimized** is the default blur on iPhone and iPad. It starts with a half-resolution background and applies a Gaussian blur in smaller canvas buffers. It targets 8 Mbps below 50 fps and 12 Mbps at 50 fps and above.
- **High bitrate** targets 14 or 22 Mbps. If encoding or verification fails, FramePost can retry once with iPhone optimized blur. **Original (v19)** uses the original lower-resolution background and is available by manual selection only.
- Single-video export checks frame counts and presentation timestamps against the source before enabling Share or Download. The app stops if it can’t verify the result. The Studio timeline and GIF maker have their own frame rates.
- **Copy error details** copies the failing stage, available codec tags, frame counts, browser information and settings. Review the report under **View error details**. Copying does not upload the clip or send the report.
- Use **Share Video** to open the iPhone share sheet or **Download** to save a copy in Files.
- Frame-accurate hardware WebCodecs export that preserves the source frame rate and timing
- On-device, frame-by-frame video encoding with progress and cancellation
- QuickTime Motion JPEG (the `jpeg` tag) in the single-video editor. FramePost reads each JPEG directly from its MOV sample and uses the file’s timestamps. If native playback is unavailable, drag the time slider to preview individual frames.
- Robust iPhone screen-recording detection, including MOV files without a MIME type
- Muted decode warmup for screen recordings that otherwise stall in iOS Safari
- Fill crop plus blurred, black, and white framing options
- Adjustable backdrop shading
- Batch sharing on supported phones, with download fallback
- Progressive Web App support for Add to Home Screen
- Network-first app navigation and forced service-worker update checks
- Local-only media processing: selected photos and videos are never uploaded
- No analytics, accounts, uploads, or backend

## Cutouts and torn edges

1. Select two photos in **FramePost Studio** and choose **Editorial → Spotlight**. The first photo fills the slide and the second sits inside the upper border.
2. Tap the main photo, then **Adjust → Cutout**. Use **Pick** and tap the subject, or use **Auto** for people. The first selection downloads the on-device engine and model. Photos stay in the browser. Dark or crowded shots often need manual corrections.
3. Orange marks the selection. Pinch to zoom and use **Erase** and **Restore** to refine it. **Clear mask** followed by **Restore** lets you paint only an arm or another detail, even offline. The dashed guides show the photo bounds and approximate positions of overlapping frames.
4. **Break Frame** retains the framed photo. **Remove BG** keeps only the selected subject. Use **On top** to cross neighboring borders, or turn it off to follow layer order. **Style** shows the isolated subject with a custom outline and shadow. **Preview** checks the result on the slide.
5. Tap **Apply**. Reopen **Edit cut** to refine it or choose **Original** to remove the mask. Masks are for still photos and are stored at up to 1536 pixels on the long side. They also work in a slide containing GIFs or video.

Under **Tear fill → Style & seams**, tap a seam or select it from the menu. Pick Natural, Aggressive, Magazine, Distressed, or Hand-torn. Use **Roughness** for edge detail and **Shuffle seam** for a new shape. Lock a seam to keep it unchanged when adjusting **All seams**. Fill and width apply across the slide.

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

Photo and video rendering occurs inside the browser. Single-video export uses WebCodecs
and requires support for encoding and decoding H.264. For some MOV tracks that
play in the browser but lack a direct decoder, the app seeks the paused player
to each source frame and checks the decoded timestamp before encoding. This
can be slow. Unsupported formats, unverifiable frames and missing primary
audio tracks stop the export. Keep the app open through the final verification
pass. Clips must be five minutes or shorter.

## Third-party software

FramePost vendors Mediabunny 1.66.5 under the Mozilla Public License 2.0. Its
license is included at `vendor/mediabunny-LICENSE.txt`.

FramePost also vendors gifenc 1.0.3 under the MIT License. Its license is
included at `vendor/gifenc-LICENSE.md`.

FramePost vendors omggif 1.0.10 under the MIT License for animated GIF layout
support in iPhone Safari. Its license is included at `vendor/omggif-LICENSE.txt`.

The cutout tool uses Google MediaPipe Tasks Vision 0.10.21, Magic Touch, and Selfie Segmenter. These assets are served from this site on demand. See [sources](vendor/mediapipe/SOURCES.md) and the [Apache 2.0 license](vendor/mediapipe/LICENSE).
