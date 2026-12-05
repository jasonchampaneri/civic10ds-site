// POST /submit {tab, fields} -> adds one row to the Get in Touch tab through the Apps Script feed.
export async function onRequestPost({ request, env }) {
  let body;
  try { body = await request.json(); } catch (e) { return Response.json({ ok: false }, { status: 400 }); }
  if (!body || body.tab !== "Get in Touch" || typeof body.fields !== "object") return Response.json({ ok: false }, { status: 400 });
  const payload = JSON.stringify({ tab: "Get in Touch", fields: body.fields });
  if (payload.length > 12000) return Response.json({ ok: false }, { status: 413 });
  try {
    const r = await fetch(env.FEED_URL, { method: "POST", headers: { "Content-Type": "application/json" }, body: payload, redirect: "follow" });
    const out = await r.json();
    return Response.json({ ok: !!out.ok }, { status: out.ok ? 200 : 502 });
  } catch (e) {
    return Response.json({ ok: false }, { status: 502 });
  }
}
