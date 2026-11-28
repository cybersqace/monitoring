const STATUS_URL =
  "https://support.rockstargames.com/servicestatus?oldsiteredirect=Welcome";

const COMPONENTS = {
  gta_ps5: ["PlayStation 5"],
  gta_ps4: ["PlayStation 4"],
  gta_xbox_series: ["Xbox Series X|S", "Xbox Series X/S"],
  gta_xbox_one: ["Xbox One"],
  gta_pc: ["PC"],
  online_auth: ["Authentication"],
  launcher: ["Rockstar Games Launcher"],
  store: ["Store"]
};

function normalize(value) {
  return String(value || "")
    .normalize("NFKC")
    .toLowerCase()
    .replace(/[ё]/g, "е")
    .replace(/[^a-zа-я0-9]+/g, " ")
    .trim();
}

function toStatus(value) {
  const s = normalize(value);

  if (/major outage|major disruption|не работает|недоступ|критическ/.test(s))
    return "outage";

  if (/partial outage|service disruption|degraded|limited|maintenance|перебо|огранич|обслужив|частич/.test(s))
    return "degraded";

  if (/all services operational|operational|работает|нормальн/.test(s))
    return "operational";

  return "unknown";
}

function cleanHtml(html) {
  return html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/gi, " ")
    .replace(/&amp;/gi, "&")
    .replace(/'/g, "'")
    .replace(/&quot;/gi, '"')
    .replace(/\s+/g, " ")
    .trim();
}

function getSection(text, startName, endName) {
  const start = text.indexOf(normalize(startName));
  if (start === -1) return "";

  const end = endName
    ? text.indexOf(normalize(endName), start + 1)
    : -1;

  return text.slice(start, end === -1 ? undefined : end);
}

function findStatus(section, aliases) {
  for (const alias of aliases) {
    const name = normalize(alias);
    const index = section.indexOf(name);

    if (index === -1) continue;

    const nearby = section.slice(index + name.length, index + name.length + 180);

    const match = nearby.match(
      /all services operational|major outage|major disruption|partial outage|service disruption|degraded performance|limited|maintenance|operational|outage|unavailable|не работает|недоступен|перебои/ 
    );

    if (match) return toStatus(match[0]);
  }

  return "unknown";
}

function parsePage(html) {
  const text = normalize(cleanHtml(html));

  const gta = getSection(
    text,
    "Grand Theft Auto Online",
    "Red Dead Online"
  );

  const online = getSection(
    text,
    "Online Services",
    "Cfx"
  );

  const services = {};

  for (const [key, aliases] of Object.entries(COMPONENTS)) {
    const section = key.startsWith("gta_") ? gta : online;
    services[key] = findStatus(section, aliases);
  }

  const recognized = Object.values(services)
    .filter(status => status !== "unknown").length;

  return {
    updatedAt: new Date().toISOString(),
    services,
    recognized
  };
}

export async function onRequestGet() {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=30, s-maxage=30",
    "access-control-allow-origin": "*"
  };

  try {
    const response = await fetch(STATUS_URL, {
      headers: {
        "accept": "text/html",
        "user-agent": "Mozilla/5.0 (compatible; GTA6GO-Monitor/1.0)"
      },
      cf: {
        cacheTtl: 30,
        cacheEverything: true
      }
    });

    if (!response.ok) {
      throw new Error(`Rockstar returned HTTP ${response.status}`);
    }

    const html = await response.text();
    const result = parsePage(html);

    if (result.recognized === 0) {
      return new Response(JSON.stringify({
        error: "Could not recognize Rockstar status page format",
        services: result.services,
        updatedAt: result.updatedAt
      }), {
        status: 502,
        headers
      });
    }

    return new Response(JSON.stringify({
      updatedAt: result.updatedAt,
      services: result.services,
      source: "Rockstar Games Service Status"
    }), {
      status: 200,
      headers
    });

  } catch (error) {
    return new Response(JSON.stringify({
      error:


"Unable to retrieve Rockstar status",
      details: String(error?.message || error),
      updatedAt: new Date().toISOString(),
      services: Object.fromEntries(
        Object.keys(COMPONENTS).map(key => [key, "unknown"])
      )
    }), {
      status: 502,
      headers
    });
  }
}
