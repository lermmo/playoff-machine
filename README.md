# Playoff Machine Plus

Call every NFL game left, play out the bracket, see where your season says to bet, and compare with the group.

## Deploy
1. Import this repo in Vercel (Add New → Project). No build settings needed.
2. In the project, open Storage → Create Database → Upstash for Redis (free) → connect it to this project. Vercel adds the keys for you.
3. Settings → Environment Variables → add `COMMISH_KEY` with a secret word only you know.
4. Deployments → Redeploy.
5. On each of your own devices, open `https://<your-site>.vercel.app/?key=<secret>` once. That device becomes the commissioner (log finals, add codes, remove seasons). The key is stripped from the URL right away.

Friends just open the plain link and save.

## Files
- `index.html` the whole app
- `api/db.js` group storage (one Redis hash)
- `thumb.png` link preview image
