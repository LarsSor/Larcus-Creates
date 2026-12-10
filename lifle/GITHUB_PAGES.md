# Publishing LIFLE with GitHub Pages

GitHub Pages hosts the game for free at a clean address, with no warning page.
(raw.githack.com shows players a warning first.)

## Where things are

- Repository: `LarsSor/Larcus-Creates`
- Branch: `lucas/lifle`
- Folder: `lifle/` (it holds `index.html`, `game.js` and the rest)

All file paths in `index.html` are relative, like `style.css` and `scenes/kit.js`.
That means the game works from any folder on any website, including GitHub Pages.

## One thing to know first

A repository has **one** GitHub Pages site, built from **one** branch. This
repository's site is built from `main`, which is where MINED lives.

If you switch the Pages branch to `lucas/lifle`, the site shows that branch
instead. MINED stays up only as the copy on that branch, and any new changes
Lars makes to MINED on `main` won't appear.

The clean fix is to put LIFLE on `main` too. Then one site serves both games.

## Steps (recommended: merge into `main`)

1. Go to https://github.com/LarsSor/Larcus-Creates.
2. Click **Pull requests**, then **New pull request**.
3. Set **base** to `main` and **compare** to `lucas/lifle`, then click **Create pull request**.
4. Ask Lars to look at it, then click **Merge pull request**.
   This only adds the `lifle/` folder. MINED's files are not touched.
5. Check Pages is on: go to **Settings**, then **Pages** (left menu).
   - **Source:** Deploy from a branch
   - **Branch:** `main`, folder `/ (root)`, then **Save**

   You need to be an admin of the repository to see this page. If you can't
   see it, ask Lars.
6. Wait 1 to 2 minutes. The **Actions** tab shows a "pages build and
   deployment" run; when it has a green tick, the site is live.

## The final address

```
https://larssor.github.io/Larcus-Creates/lifle/
```

The address is built from three parts:

- `larssor.github.io` is the account name, in lower case.
- `Larcus-Creates` is the repository name.
- `lifle/` is the folder the game is in.

MINED stays at `https://larssor.github.io/Larcus-Creates/` as before.

## How updates go live

1. Make changes on your branch (`lucas/lifle`) and push, as you do now.
2. Open a pull request from `lucas/lifle` into `main` and merge it.
3. Wait 1 to 2 minutes for GitHub to rebuild. The new version is then live
   for everyone.

If a player still sees the old version, they can hard-refresh with
**Ctrl+Shift+R** (or **Cmd+Shift+R** on a Mac).

Players' saved lives and stats are stored in their own browser, so updates
never wipe them. Moving to a new address does start them fresh, though:
browsers keep saved data separately for each website.

## Alternative: serve the branch directly (only if MINED doesn't need Pages)

In **Settings**, then **Pages**, set **Branch** to `lucas/lifle`, folder
`/ (root)`. The address is the same as above. Every push to `lucas/lifle`
then goes live within a minute or two. But the site no longer follows
`main`, so MINED's updates stop appearing there.
