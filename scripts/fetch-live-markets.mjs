import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const OUT_PATH = path.resolve(__dirname, "..", "data", "live-market-data.json");

const SYMBOLS = [
  { id: "bist100", symbol: "XU100.IS" },
  { id: "sp500", symbol: "^GSPC" },
  { id: "nasdaq100", symbol: "^NDX" },
  { id: "dax", symbol: "^GDAXI" },
  { id: "nikkei225", symbol: "^N225" },
  { id: "gold", symbol: "GC=F" },
  { id: "brent", symbol: "BZ=F" },
  { id: "usdtry", symbol: "USDTRY=X" },
  { id: "eurtry", symbol: "EURTRY=X" },
  { id: "apple", symbol: "AAPL" },
  { id: "msft", symbol: "MSFT" },
  { id: "nvda", symbol: "NVDA" },
  { id: "aramco", symbol: "2222.SR" },
  { id: "thy", symbol: "THYAO.IS" },
  { id: "kchol", symbol: "KCHOL.IS" },
  { id: "asels", symbol: "ASELS.IS" },
  { id: "tuprs", symbol: "TUPRS.IS" },
  { id: "jpm", symbol: "JPM" },
  { id: "hsbc", symbol: "HSBC" },
  { id: "db", symbol: "DB" },
  { id: "isbank", symbol: "ISCTR.IS" },
  { id: "garanti", symbol: "GARAN.IS" }
];

async function fetchYahooQuote(symbol) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(symbol)}?interval=1d&range=5d`;
  const resp = await fetch(url, {
    headers: {
      "User-Agent": "Mozilla/5.0 (compatible; SimLabAI/2.0; +https://github.com/yigitefeolmez-collab/simlab-ai-v2)"
    },
    signal: AbortSignal.timeout(12000)
  });

  if (!resp.ok) {
    throw new Error(`HTTP ${resp.status} for ${symbol}`);
  }
  const data = await resp.json();
  const result = data?.chart?.result?.[0];
  const meta = result?.meta;
  if (!meta || !Number.isFinite(meta.regularMarketPrice)) {
    throw new Error(`Missing regularMarketPrice for ${symbol}`);
  }

  const price = Number(meta.regularMarketPrice);
  const prevClose = Number(meta.chartPreviousClose ?? meta.previousClose ?? price);
  const changePct = prevClose > 0 ? Number((((price - prevClose) / prevClose) * 100).toFixed(2)) : 0;

  return {
    symbol,
    price: Number(price.toFixed(price >= 100 ? 2 : 4)),
    prevClose: Number(prevClose.toFixed(prevClose >= 100 ? 2 : 4)),
    changePct,
    currency: meta.currency || "USD",
    marketTime: meta.regularMarketTime ? new Date(meta.regularMarketTime * 1000).toISOString() : null
  };
}

async function fetchWorldBankIndicator(indicatorCode) {
  const url = `https://api.worldbank.org/v2/country/TUR;USA;DEU;CHN;JPN;GBR/indicator/${indicatorCode}?format=json&mrv=1&per_page=20`;
  const resp = await fetch(url, { signal: AbortSignal.timeout(12000) });
  if (!resp.ok) throw new Error(`World Bank HTTP ${resp.status}`);
  const json = await resp.json();
  if (!Array.isArray(json) || !Array.isArray(json[1])) return {};
  const out = {};
  for (const row of json[1]) {
    if (row && row.countryiso3code && row.value !== null && row.value !== undefined) {
      out[row.countryiso3code] = { value: Number(row.value), year: row.date };
    }
  }
  return out;
}

async function fetchWorldBankData(fallbackPrev) {
  const ISO_TO_GOV = { TUR: "tr", USA: "us", DEU: "eu", CHN: "cn", JPN: "jp", GBR: "uk" };
  try {
    const [gdp, inf, unemp, pop] = await Promise.all([
      fetchWorldBankIndicator("NY.GDP.MKTP.CD"),
      fetchWorldBankIndicator("FP.CPI.TOTL.ZG"),
      fetchWorldBankIndicator("SL.UEM.TOTL.ZS"),
      fetchWorldBankIndicator("SP.POP.TOTL")
    ]);
    const byGovId = {};
    for (const [iso, govId] of Object.entries(ISO_TO_GOV)) {
      if (gdp[iso] || inf[iso] || unemp[iso] || pop[iso]) {
        byGovId[govId] = {
          gdpUsd: gdp[iso] ? gdp[iso].value : null,
          gdpYear: gdp[iso] ? gdp[iso].year : null,
          inflation: inf[iso] ? Number(inf[iso].value.toFixed(1)) : null,
          infYear: inf[iso] ? inf[iso].year : null,
          unemployment: unemp[iso] ? Number(unemp[iso].value.toFixed(1)) : null,
          unempYear: unemp[iso] ? unemp[iso].year : null,
          population: pop[iso] ? pop[iso].value : null,
          popYear: pop[iso] ? pop[iso].year : null
        };
      }
    }
    console.log(`Fetched World Bank macro data for ${Object.keys(byGovId).length} economies.`);
    return byGovId;
  } catch (err) {
    console.warn(`WARN World Bank fetch failed: ${err.message}`);
    return fallbackPrev || {};
  }
}

async function main() {
  let previous = { quotes: {} };
  if (fs.existsSync(OUT_PATH)) {
    try {
      previous = JSON.parse(fs.readFileSync(OUT_PATH, "utf8"));
    } catch (_e) {
      previous = { quotes: {} };
    }
  }

  const quotes = { ...(previous.quotes || {}) };
  let successCount = 0;

  for (const item of SYMBOLS) {
    try {
      const q = await fetchYahooQuote(item.symbol);
      quotes[item.id] = q;
      successCount++;
      console.log(`OK ${item.id} (${item.symbol}): ${q.price} ${q.currency} (${q.changePct >= 0 ? "+" : ""}${q.changePct}%)`);
    } catch (err) {
      console.warn(`WARN ${item.id} (${item.symbol}): ${err.message}`);
    }
  }

  if (successCount === 0 && Object.keys(quotes).length === 0) {
    throw new Error("No quotes could be fetched from Yahoo Finance.");
  }

  const output = {
    fetchedAt: new Date().toISOString(),
    source: "Yahoo Finance Public Market Charts & World Bank Open Data",
    successCount,
    totalSymbols: SYMBOLS.length,
    quotes,
    worldBank: await fetchWorldBankData(previous.worldBank || {})
  };

  fs.mkdirSync(path.dirname(OUT_PATH), { recursive: true });
  fs.writeFileSync(OUT_PATH, JSON.stringify(output, null, 2) + "\n", "utf8");
  console.log(`Saved ${successCount}/${SYMBOLS.length} live quotes to ${OUT_PATH}`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
