# nurikov

My personal website: a stack of paper folders on graph paper, with a ribbon bookmark
that slithers between them like a snake.

Built with **Vite + plain JavaScript + SVG + CSS**. No framework, no tracking, no cookies.
The Inter font is self-hosted (no requests to Google).

---

## Everyday use

Open **PowerShell** in this folder (`D:\nurikov-site`) and run:

```powershell
npm run dev
```

Then open <http://localhost:5173>. The page reloads by itself when you save a file.

- <http://localhost:5173/?demo> shows every folder filled with **fake example text**,
  so you can see the layouts before you write your own content.
- <http://localhost:5173/#about> opens a folder directly (also `#links`, `#dni`, `#commissions`).

> Node.js lives in `D:\tools\nodejs` (your C: drive was full). It's on your user PATH,
> so new PowerShell windows find `npm` automatically. If one doesn't, run `. D:\tools\env.ps1` first.

## Changing the text

**Everything you write goes in [`src/content.js`](src/content.js).** You never need to touch the code.
The comments in that file show the format for links, facts, prices, and so on.
Empty text (`''`) or an empty list (`[]`) is simply not shown.

For an avatar, put an image (e.g. `avatar.jpg`) in the `public/` folder and set
`avatar: 'avatar.jpg'` in `content.js`.

## What's where

| File | What it does |
|---|---|
| `index.html` | The page skeleton: the SVG canvas, rulers, and the dialog for open folders |
| `src/main.js` | Starts everything: camera (zoom/pan), clicks, opening/closing folders, `#links` URLs, the frame loop |
| `src/stack.js` | The four folders: shapes, positions, raise and hover springs |
| `src/snake.js` | The snake bookmark: route, ribbon, and the "between folders" layering |
| `src/canvas-ui.js` | Rulers, cursor readout, hover selection box, draggable name tag |
| `src/panel.js` | Turns `content.js` into the inside of an open folder |
| `src/content.js` | **All your text** |
| `src/style.css` | Colours (light and dark), typography, the panel and phone sheet |
| `scripts/shots.mjs` | Takes Playwright screenshots of every state (`npm run shots`, with `npm run dev` running) |
| `scripts/check-interactions.mjs` | Checks dragging, keyboard and dialog behaviour |
| `brief/` | The original brief, Figma exports and prototype |

---

## Publishing on GitHub Pages (free), step by step

You do this once. After that, every `git push` updates the live site automatically
(the file `.github/workflows/deploy.yml` tells GitHub how to build it).

### 1. Make a GitHub account
Go to <https://github.com/signup> and create an account if you don't have one.

### 2. Create an empty repository
1. On GitHub, click **+** (top right) → **New repository**.
2. Name it, e.g. `nurikov`. Leave it **Public** (free Pages needs public repos).
3. **Don't** tick "Add a README" or anything else, because the repo must start empty.
4. Click **Create repository**. Keep that page open; it shows your repo's address.

### 3. Tell Git who you are (once per computer)
Open a **new** PowerShell window (so it finds Git), then:

```powershell
git config --global user.name "Your Name"
```

```powershell
git config --global user.email "the-email-you-use-on-github@example.com"
```

### 4. Save your project in Git and upload it
In `D:\nurikov-site`:

```powershell
git init -b main
```

```powershell
git add .
```

```powershell
git commit -m "First version of my site"
```

Replace `YOUR-USERNAME` below with your GitHub username:

```powershell
git remote add origin https://github.com/YOUR-USERNAME/nurikov.git
```

```powershell
git push -u origin main
```

The first push opens a browser window asking you to sign in to GitHub. That's normal.

### 5. Switch Pages on
1. In your repo on GitHub: **Settings** → **Pages** (left menu).
2. Under **Build and deployment → Source**, choose **GitHub Actions**.
3. Open the **Actions** tab. You'll see "Deploy to GitHub Pages" running.
   If it ran before you switched Pages on and failed, click it → **Re-run all jobs**.
4. After about a minute your site is live at `https://YOUR-USERNAME.github.io/nurikov/`.

### 6. Updating later
Edit `src/content.js` (or anything else), then:

```powershell
git add .
```

```powershell
git commit -m "Update my links"
```

```powershell
git push
```

A minute later the live site is updated.

### Checking speed after it's live
Paste your live address into <https://pagespeed.web.dev>. It tests from Google's
servers, which gives steadier numbers than running Lighthouse on a busy laptop.

### Own domain later?
If you buy a domain later: Settings → Pages → **Custom domain**, then follow GitHub's
DNS instructions. Nothing in the code needs to change (all paths are relative).
