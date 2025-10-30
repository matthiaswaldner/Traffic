import { parseStringPromise } from "xml2js";

const ENDPOINT = "https://api.opentransportdata.swiss/TDP/Soap_Datex2/TrafficSituations/Pull";
const SOAP_ACTION = "http://opentransportdata.swiss/TDP/Soap_Datex2/Pull/v1/pullTrafficMessages";

function buildUserAgent() {
  if (process.env.USER_AGENT) return process.env.USER_AGENT;
  const owner = process.env.VERCEL_GIT_REPO_OWNER || "unknown";
  const repo = process.env.VERCEL_GIT_REPO_SLUG || "traffic-situations-proxy";
  const email = process.env.CONTACT_EMAIL || "no-contact@example.com";
  return `${owner}/${repo} (contact: ${email})`;
}

function parseRange(rangeParam) {
  if (!rangeParam || typeof rangeParam !== "string") return undefined;
  const m = /^([0-9]+)([smhd])$/.exec(rangeParam.trim());
  if (!m) return undefined;
  const n = parseInt(m[1], 10);
  const unit = m[2];
  const ms = unit === "s" ? n*1000 : unit === "m" ? n*60000 : unit === "h" ? n*3600000 : n*86400000;
  return new Date(Date.now() - ms).toISOString();
}

const SOAP_BODY = `<?xml version="1.0" encoding="utf-8"?>
<soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/">
  <soap:Body>
    <d2LogicalModel xmlns:xsd="http://www.w3.org/2001/XMLSchema" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance" modelBaseVersion="2" xmlns="http://datex2.eu/schema/2/2_0">
      <exchange>
        <supplierIdentification>
          <country>ch</country>
          <nationalIdentifier>FEDRO</nationalIdentifier>
        </supplierIdentification>
        <subscription>
          <operatingMode>operatingMode1</operatingMode>
          <subscriptionStartTime>2025-05-01T08:00:00.00+01:00</subscriptionStartTime>
          <subscriptionState>active</subscriptionState>
          <updateMethod>singleElementUpdate</updateMethod>
          <target><address></address><protocol>http</protocol></target>
        </subscription>
      </exchange>
    </d2LogicalModel>
  </soap:Body>
</soap:Envelope>`;

export default async function handler(req, res) {
  // CORS
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  if (req.method === "OPTIONS") return res.status(200).end();

  try {
    const token = process.env.OTD_API_TOKEN;
    if (!token) return res.status(500).json({ error: "Server not configured: missing OTD_API_TOKEN" });

    const fromRange = parseRange(req.query.range);
    const since = typeof req.query.since === "string" ? req.query.since : fromRange;
    const fmt = (typeof req.query.format === "string" ? req.query.format : "json").toLowerCase();

    const headers = {
      Authorization: `Bearer ${token}`,
      SOAPAction: SOAP_ACTION,
      "Content-Type": "text/xml; charset=utf-8",
      "User-Agent": buildUserAgent(),
    };
    if (since) headers["If-Modified-Since"] = since;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 18000);

    let upstream;
    try {
      upstream = await fetch(ENDPOINT, { method: "POST", headers, body: SOAP_BODY, signal: controller.signal });
    } catch (err) {
      clearTimeout(timeout);
      return res.status(502).json({ error: "Upstream fetch failed", detail: String(err) });
    }
    clearTimeout(timeout);

    const status = upstream.status;
    const text = await upstream.text();

    if (status >= 400) {
      if (fmt === "xml") {
        res.setHeader("Content-Type", "application/xml; charset=utf-8");
        return res.status(status).send(text);
      }
      try {
        const parsedErr = await parseStringPromise(text, { explicitArray: false, mergeAttrs: true });
        return res.status(status).json({ ok: false, status, error: parsedErr });
      } catch {
        return res.status(status).json({ ok: false, status, error: text });
      }
    }

    if (fmt === "xml") {
      res.setHeader("Content-Type", "application/xml; charset=utf-8");
      return res.status(status).send(text);
    }

    try {
      const parsed = await parseStringPromise(text, { explicitArray: false, mergeAttrs: true });
      res.setHeader("Cache-Control", "s-maxage=30, stale-while-revalidate=60");
      return res.status(status).json({ ok: true, status, data: parsed });
    } catch {
      return res.status(200).json({ ok: true, status, raw: text });
    }
  } catch (e) {
    return res.status(500).json({ error: e?.message || "Unknown error" });
  }
}
