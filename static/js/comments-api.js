const Comments = (() => {
  const base = SUPABASE_URL.replace(/\/rest\/v1\/?$/, "").replace(/\/$/, "") + "/rest/v1";
  console.log("Supabase base:", base);

  function headers(extra = {}) {
    const h = { apikey: SUPABASE_KEY, "Content-Type": "application/json", ...extra };
    if (SUPABASE_KEY.startsWith("eyJ")) h.Authorization = "Bearer " + SUPABASE_KEY; // legacy anon keys
    return h;
  }

  async function request(path, opts) {
    const r = await fetch(base + path, opts);
    if (!r.ok) throw new Error(r.status + " " + (await r.text()));
    return r;
  }

  // e.g. "iPhone · Safari"
  function device() {
    const ua = navigator.userAgent;
    let os = "Unknown device";
    if (/iPhone/.test(ua)) os = "iPhone";
    else if (/iPad/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1)) os = "iPad";
    else if (/Android/.test(ua)) os = /Mobile/.test(ua) ? "Android phone" : "Android tablet";
    else if (/Windows/.test(ua)) os = "Windows";
    else if (/Mac OS X/.test(ua)) os = "Mac";
    else if (/CrOS/.test(ua)) os = "Chromebook";
    else if (/Linux/.test(ua)) os = "Linux";
    let br = "";
    if (/Edg\//.test(ua)) br = "Edge";
    else if (/OPR\//.test(ua)) br = "Opera";
    else if (/FxiOS|Firefox\//.test(ua)) br = "Firefox";
    else if (/CriOS|Chrome\//.test(ua)) br = "Chrome";
    else if (/Safari\//.test(ua)) br = "Safari";
    return br ? os + " · " + br : os;
  }

  // approximate city-level location from the visitor's IP; null if it fails
  async function location() {
    const ctrl = new AbortController();
    const timer = setTimeout(() => ctrl.abort(), 4000);
    try {
      const r = await fetch("https://ipwho.is/", { signal: ctrl.signal });
      const d = await r.json();
      if (d.success) return [d.city, d.region, d.country].filter(Boolean).join(", ") || null;
    } catch (e) {
      /* blocked or offline: post without a location */
    } finally {
      clearTimeout(timer);
    }
    return null;
  }

  async function post(message) {
    try {
      if (Date.now() - Number(localStorage.getItem("lastPost") || 0) < 8000) {
        const err = new Error("Slow down a little, then try again.");
        err.friendly = true;
        throw err;
      }
    } catch (e) {
      if (e.friendly) throw e;
    }
    const body = { message, device: device(), location: await location() };
    await request("/comments", {
      method: "POST",
      headers: headers({ Prefer: "return=minimal" }),
      body: JSON.stringify(body),
    });
    try { localStorage.setItem("lastPost", String(Date.now())); } catch (e) {}
  }

  const ORDER = {
    top: "hearts.desc,created_at.desc",
    new: "created_at.desc",
    old: "created_at.asc",
  };

  async function list(sort = "top") {
    const q = "/comments?select=id,message,device,location,hearts,created_at&order=" +
      (ORDER[sort] || ORDER.top) + "&limit=200";
    return (await request(q, { headers: headers() })).json();
  }

  // delta: +1 to heart, -1 to un-heart. Returns the new count.
  async function heart(id, delta) {
    const r = await request("/rpc/heart_comment", {
      method: "POST",
      headers: headers(),
      body: JSON.stringify({ cid: id, delta }),
    });
    return r.json();
  }

  return { post, list, heart };
})();