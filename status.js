const ROCKSTAR_ENDPOINTS = [
  "https://support.rockstargames.com/services/status.json",
  "https://support.rockstargames.com/ru/services/status.json"
];

const COMPONENTS = {
  gta_ps5: ["Grand Theft Auto Online", ["PlayStation 5", "PS5"]],
  gta_ps4: ["Grand Theft Auto Online", ["PlayStation 4", "PS4"]],
  gta_xbox_series: ["Grand Theft Auto Online", ["Xbox Series X|S", "Xbox Series X/S"]],
  gta_xbox_one: ["Grand Theft Auto Online", ["Xbox One"]],
  gta_pc: ["Grand Theft Auto Online", ["PC"]],
  online_auth: ["Online Services", ["Authentication"]],
  launcher: ["Online Services", ["Rockstar Games Launcher"]],
  store: ["Online Services", ["Store"]]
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
  if (!s) return "unknown";
  if (/(major outage|major incident|outage|не работает|критическ|серьезн|недоступ)/.test(s)) return "outage";
  if (/(degraded|partial|limited|maintenance|перебо|огранич|обслужив|частич|сниж)/.test(s)) return "degraded";
  if (/(operational|active|up|работает|активен|нормальн)/.test(s)) return "operational";
  return "unknown";
}

function findGroup(groups, wanted) {
  const target = normalize(wanted);
  return groups.find(group => normalize(group.name) === target);
}

function findComponent(group, aliases) {
  const platforms = group?.services_platforms || group?.platforms || [];
  const wanted = aliases.map(normalize);
  return platforms.find(item => wanted.includes(normalize(item.name)));
}

function extractStatus(item) {
  return item?.service_status?.status ??
         item?.status?.status ??
         item?.status ??
         item?.service_status ??
         item?.state ??
         null;
}

function parsePayload(payload) {
  const groups = payload?.statuses || payload?.data?.statuses || [];
  const services = {};

  for (const [key, [groupName, aliases]] of Object.entries(COMPONENTS)) {
    const group = findGroup(groups, groupName);
    const component = findComponent(group, aliases);
    services[key] = toStatus(extractStatus(component));
  }

  return {
    updatedAt: payload?.updated || payload?.updated_at || new Date().toISOString(),
    services,
    source: "Rockstar Games Service Status"
  };
}

export async function onRequestGet({ request }) {
  const headers = {
    "content-type": "application/json; charset=utf-8",
    "cache-control": "public, max-age=30, s-maxage=30",
    "access-control-allow-origin": "*"
  };

  let lastError = "Unknown upstream error";

  for (const endpoint of ROCKSTAR_ENDPOINTS) {
    try {
      const upstream = await fetch(endpoint, {
        headers: {
          "accept": "application/json",
          "user-agent": "GTA6GO-Service-Monitor/1.0"
        },
        cf: { cacheTtl: 30, cacheEverything: true }
      });

      if (!upstream.ok) {
        lastError = `Rockstar returned HTTP ${upstream.status}`;
        continue;
      }

      const payload = await upstream.json();
      const result = parsePayload(payload);

      // Guard against a changed or unexpected upstream schema.
      const recognized = Object.values(result.services).filter(v => v !== "unknown").length;
      if (recognized === 0) {
        return new Response(JSON.stringify({
          error: "Rockstar status feed format was not recognized",
          updatedAt: result.updatedAt,
          services: result.services
        }), { status: 502, headers });
      }

      return new Response(JSON.stringify(result), { status: 200, headers });
    } catch (error) {
      lastError = String(error?.message || error);
    }
  }

  return new Response(JSON.stringify({
    error: "Unable to retrieve Rockstar status",
    details: lastError,
    updatedAt: new Date().toISOString(),
    services: Object.fromEntries(Object.keys(COMPONENTS).map(key => [key, "unknown"]))
  }), { status: 502, headers });
}
