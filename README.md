# TryCut

**A free video editor for videos that Claude writes as code. For Mac.**

Claude Code can make a whole video from code. The slow part is fixing it: you render, find a mistake, explain it in words, and render again. TryCut plays the video straight from the code. You click what is wrong, type what you want, and render once at the end.

![Click the picture and type what to change](docs/screenshots/review.png)

## Install

1. Install [Node.js](https://nodejs.org) 22 or newer, [Google Chrome](https://www.google.com/chrome/) and ffmpeg (`brew install ffmpeg`).
2. Download TryCut: green **Code** button, then **Download ZIP**, and unzip it. Or run `git clone https://github.com/CodingHide/trycut`.
3. Open the folder in Claude Code and say: **install this for me**. Claude connects itself to TryCut and asks where your videos should live.

No Claude Code? Open the Terminal app, type `bash` and a space, drag the file `Open TryCut.command` into the window, and press Return. The first time it installs its three small packages, then it opens.

## How to use it

The **Learn** page inside the app shows the same six steps.

1. **Ask Claude for a video.** "Make a 15-second vertical video about one surprising fact about sleep. Open it in TryCut. Do not render."
2. **Watch it.** No render. When Claude changes the code, the player reloads at the same moment.
3. **Click what is wrong** and type what you want. You can also draw on the picture or mark a range of time.
4. **Press "Fix now with Claude".** It gets the exact moment, your words and the picture with your drawing. It uses your own Claude account and can only edit files in that video's folder.
5. **Press Render.** TryCut first checks the length, sound level, missing files, picture size and first frame.
6. **Post it.** Full HD, 2K or 4K. Finished videos are collected in one folder.

![The check before a render](docs/screenshots/check.png)

![The Learn page](docs/screenshots/learn.png)

![All your films](docs/screenshots/films.png)

## What it can do

- Live preview from code, frame by frame, with sound
- Notes and drawings on the picture, and before/after checks of each fix
- One-click fixes with Claude Code, with the tokens each fix used
- Shorts safe area: see what the app buttons cover on a vertical video
- A check before each render
- Render only the changed parts, in up to 4K and 120 fps
- A page that shows what Claude is doing now, and warns when it has gone quiet
- Sound timeline: levels, extra music, effects

## Which videos work

- Films with `window.renderOut(t)`, the format of the template in `templates/new-film`. Details: [docs/PROJECT-CONTRACT.md](docs/PROJECT-CONTRACT.md).
- HyperFrames videos play and take notes. TryCut does not render them yet: ask Claude to run the HyperFrames render.

## Privacy

TryCut runs only on your computer, at `http://127.0.0.1:7790`. No account, no tracking. Do not open that port to the internet.

## Credits

TryCut is built on [VideoHub](https://github.com/TensaikunYT/Videohub) by TensaikunYT and the VideoHub contributors (MIT). Most of the engine is their work. Pointing notes at the exact code lines and running Claude from the window come from [Final Phase Lite](https://github.com/Jadouminou/final-phase-lite) (MIT). HyperFrames playback uses the HyperFrames runtime by HeyGen (Apache 2.0, in `ui/vendor/hyperframes`).

Made by **I Tried It First** ([YouTube](https://www.youtube.com/@itriedaifirst)). MIT license.

If TryCut saves you a render, a star helps other people find it.
