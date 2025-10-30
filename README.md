# Traffic Situations Proxy (Zero‑Config Vercel + GitHub)

**Serverless Endpoint:** `/api/traffic-situations`  
Features: `?range=5h|15m|2d`, `?since=ISO-8601`, `?format=json|xml`, CORS, smarter User-Agent, Timeout.

## Quick Start (GitHub → Vercel)
1. Dieses Repo auf **GitHub** importieren (oder hochladen).
2. In **Vercel**: *Add New Project* → GitHub-Repo wählen → Zero‑Config übernehmen (keine Build/Output Felder).
3. In **Settings → Environment Variables (Production)** setzen:
   - `OTD_API_TOKEN` = *dein Bearer Token*
   - optional `CONTACT_EMAIL` = `you@example.com`
   - optional `USER_AGENT` = `my-proxy/1.0 (you@example.com)`
4. **Deploy** und testen:
   ```bash
   curl "https://<project>.vercel.app/api/traffic-situations?range=5h"
   curl "https://<project>.vercel.app/api/traffic-situations?range=5h&format=xml"
   ```

## API Beispiele
- Alle Meldungen (JSON):  
  `GET /api/traffic-situations`
- Letzte 5 Stunden (JSON):  
  `GET /api/traffic-situations?range=5h`
- Fester Zeitpunkt (XML):  
  `GET /api/traffic-situations?since=2025-10-30T07:00:00Z&format=xml`

## Hinweise
- Zero‑Config: **keine** `vercel.json`, **kein** `now.json`, **keine** Legacy‑Builder.
- CORS erlaubt GET/OPTIONS.
- Timeout 18s (unter Serverless maxDuration).
- Automatischer `User-Agent`: `<owner>/<repo> (contact: <CONTACT_EMAIL>)`, falls `USER_AGENT` fehlt.
