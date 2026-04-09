# ⚡ ChainPulse

> Real-time crypto tracker — top 50 coins, live prices, 7-day sparklines, and market signals.

![Deploy](https://github.com/USERNAME/chainpulse/actions/workflows/deploy.yml/badge.svg)
![License](https://img.shields.io/badge/license-MIT-green)
![Made with](https://img.shields.io/badge/built%20with-vanilla%20JS-yellow)

**[🚀 Live Demo](https://USERNAME.github.io/chainpulse/)**

---

## Features

- 📊 Top 50 coins by market cap — live from CoinGecko
- ⚡ Auto-refreshes every 60 seconds
- 🔥 Filter tabs: All · Gainers · Losers · Large Cap
- 🔍 Search by coin name or symbol
- 📈 7-day sparkline charts
- 🏆 ATH badge for coins near all-time highs
- 💰 Global market cap, volume, BTC dominance stats
- 📱 Fully responsive — works on mobile

## Stack

- Pure HTML / CSS / JavaScript (no framework, no build step)
- [CoinGecko API](https://www.coingecko.com/en/api) (free tier)
- GitHub Actions + GitHub Pages for deployment

## Local Setup

```bash
git clone https://github.com/USERNAME/chainpulse.git
cd chainpulse

# Option A — open directly in browser
open index.html

# Option B — serve locally (avoids any CORS quirks)
npx serve .
# or
python3 -m http.server 3000
```

Then open `http://localhost:3000`

## Deployment

Deployments trigger automatically on every push to `main` via GitHub Actions.

To deploy manually:

```bash
git add .
git commit -m "your message"
git push origin main
```

GitHub Actions will build and publish to GitHub Pages within ~60 seconds.

## Project Structure

```
chainpulse/
├── index.html              # App shell & markup
├── style.css               # All styles
├── app.js                  # App logic, API calls, rendering
├── .github/
│   └── workflows/
│       └── deploy.yml      # GitHub Pages deployment
├── .gitignore
└── README.md
```

## API Notes

ChainPulse uses the free CoinGecko API (no key needed). The free tier allows ~10-30 requests/minute. If you see a rate-limit error, wait 60 seconds and refresh.

## License

MIT
