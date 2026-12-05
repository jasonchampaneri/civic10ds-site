// GET /api/csv/<Sheet tab>.csv: the same rows as /api/data/<tab>.json, as a spreadsheet-friendly CSV download
export async function onRequestGet({ params, request }) {
  const tab = decodeURIComponent(String(params.file || "")).replace(/\.csv$/, "");
  const r = await fetch(new URL("/api/data/" + encodeURIComponent(tab) + ".json", request.url));
  if (!r.ok) return new Response("Not found", { status: r.status === 404 ? 404 : 502 });
  const rows = (await r.json()).map((i) => i.fields);
  const cols = [];
  rows.forEach((f) => Object.keys(f).forEach((k) => { if (!cols.includes(k)) cols.push(k); }));
  const cell = (v) => {
    if (v === null || v === undefined) return "";
    let s = typeof v === "object" ? JSON.stringify(v) : String(v);
    if (/^[=+\-@]/.test(s) && isNaN(Number(s))) s = "'" + s;   // stop spreadsheets reading text as a formula
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  };
  const csv = "﻿" + [cols.map(cell).join(","), ...rows.map((f) => cols.map((c) => cell(f[c])).join(","))].join("\r\n") + "\r\n";
  return new Response(csv, {
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="civic10ds-${tab.toLowerCase().replace(/[^a-z0-9]+/g, "-")}.csv"`,
      "Cache-Control": "public, max-age=900",
      "Access-Control-Allow-Origin": "*",
    },
  });
}
