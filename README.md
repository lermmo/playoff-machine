# Playoff Machine Plus

Call every NFL game left, play out the bracket, see where your season says to bet, and compare with the group.

Hosted on Vercel. Group saves live in a Vercel Blob store (`BLOB_READ_WRITE_TOKEN`). `COMMISH_KEY` is the commissioner secret word: open the site once with `?key=<word>` on a device to log finals, add pick codes and remove seasons there.

- `index.html` the whole app
- `api/db.js` group storage
- `thumb.png` link preview image
