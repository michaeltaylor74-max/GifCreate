# Bobo's GIFs

A free, phone-friendly web app for making funny, kind GIFs from your own photos and videos.

- Pick your own photos or a short video, or choose from 17 built-in cartoon pictures (beach, bush, trips and family classics), or search free-to-use real photos from Openverse and Wikimedia Commons
- Trim the video (up to 6 seconds) or set how long each photo shows; choose a shape and zoom
- The cartoon pictures move, and any picture can have effects (confetti, hearts, sparkles, bubbles, rain, sunbeams) and motion (slow zoom, sway, bounce, shake)
- Optional Trending tab: paste a free GIPHY API key into `config.js` to browse trending GIFs and remix them
- Add text, emoji stickers and "kind words" stickers; drag, pinch, tilt and animate them
- Share straight to WhatsApp (or any app) from the share sheet, or save the GIF to the device

Everything happens on the device. Photos and videos are never uploaded.

## Using it

Once GitHub Pages is switched on (Settings → Pages → Deploy from a branch → `main`, `/ (root)`), the app lives at:

https://michaeltaylor74-max.github.io/GifCreate/

Open that link on a phone and choose **Add to Home Screen** (iPhone, from Safari's Share button) or **Install app** (Android, from Chrome's menu). The "Get the app" button inside the app shows the same steps.

## Files

- `index.html`, `styles.css`, `app.js` – the whole app, no build step
- `vendor/gifenc.esm.js` – GIF encoder ([gifenc](https://github.com/mattdesl/gifenc), MIT licence)
- `manifest.webmanifest`, `sw.js`, `icons/` – install-to-home-screen and offline support

To run it locally: `python3 -m http.server` in this folder, then open http://localhost:8000.
