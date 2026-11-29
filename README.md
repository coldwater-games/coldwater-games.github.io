# coldwater-games.github.io

The coldwater games website: a Blazor WebAssembly static site hosted on GitHub Pages.

## Run locally

```
dotnet watch --project src/ColdwaterGames
```

## Layout

- `src/ColdwaterGames/Pages/Home.razor` – the landing page (logo)
- `src/ColdwaterGames/Components/OceanBackground.razor` – the animated underwater background
- `src/ColdwaterGames/wwwroot/js/ocean.js` – the canvas animation itself
- `src/ColdwaterGames/wwwroot/css/app.css` – all styles

## Deploy

Every push to `main` runs `.github/workflows/deploy.yml`, which publishes the app and deploys
`wwwroot` to GitHub Pages. In the repo's **Settings → Pages**, set **Source** to **GitHub Actions**.
