/**
 * SiteData.gs  -  Civic 10DS website data feed (for the new site on Cloudflare)
 * A separate Apps Script project from the app feed, so nothing the app uses changes.
 *
 * GET  ?tab=<Sheet tab>   rows of one tab, read-only, only for the tabs listed in SD_TABS.
 *                         Shape: { tab, updated, items: [ { id, fields: { Column: value } } ] }
 *                         Blank cells are null. Dates and formatted numbers are [kind, value, shown text] (see sdCell_).
 * POST {tab, fields}      adds one row to the Get in Touch tab (the website contact form). Nothing else can be written.
 *
 * Deploy: Deploy > New deployment > Web app, Execute as: Me, Who has access: Anyone.
 * After any edit: Deploy > Manage deployments > pencil > Version: New version > Deploy (the URL stays the same).
 * Test: testSiteData() in the editor, or open the Web app URL with ?tab=Homepage_Headlines
 */

var SD_SHEET_ID = '1BWmcZxvI4hU5Ax5ohxGqbellXuQuQQ5dB8ZUQKvu3bA';
var SD_TZ = 'Europe/London';
var SD_TABS = [
  "ASC_Breakdown", "ASC_Kpis", "ASC_Regions", "Aid_Country_Sector_2025", "Aid_Country_Year", "Aid_Dept_Year",
  "Aid_Sector_Year", "Aid_Type_Year", "Audit_Log", "Biz_FDI", "Biz_FDI_Detail", "Biz_Industries",
  "Biz_InsIndustry", "Biz_Insolvency", "Biz_Kpis", "Biz_Meta", "Biz_Register", "Biz_RegisterLong",
  "Biz_Size", "Biz_Timeseries", "CS_Commitments", "CS_Departments", "CS_Dept_History", "CS_Dept_Summary",
  "CS_Kpis", "CS_Trend", "Capitals_Compare", "Capitals_Meta", "Council_Budget", "Councils", "Crime",
  "Ctax_Party_Summary", "Daily_Number", "Debt_Holders", "Debt_Holders_Trend", "Def_Equipment", "Def_Flows",
  "Def_Harmony", "Def_Industry", "Def_Kpis", "Def_Nato", "Def_Personnel", "Def_Risks", "Def_Spend",
  "Ed_Kpis", "Ed_Pisa", "Ed_Sourced", "Ed_Trend", "G7_Growth", "G7_Summary", "GMPP_Projects",
  "Historical_Yearly_Totals", "Historical_crossings", "Homepage_Headlines", "Imm_AsyNat", "Imm_Asylum",
  "Imm_Kpis", "Imm_Meta", "Imm_Net", "Imm_Reason", "Imm_Returns", "Imm_Visas", "Jobs", "Just_CCOpen",
  "Just_CCTrials", "Just_CCWait", "Just_CSEW", "Just_Courts", "Just_Kpis", "Just_Meta", "Just_Police",
  "Just_PoliceLong", "Just_Prison", "Just_PrisonOffence", "Just_Probation", "Just_Recorded", "Just_Releases",
  "Just_Reoffending", "Labour_Ages", "Labour_Kpis", "Labour_Pay", "Labour_Paye", "Labour_Regions",
  "Labour_Trend", "MPX_Countries", "MPX_Donors", "MPX_Family", "MPX_Hosts", "MPX_Ids", "MPX_Ipsa",
  "MPX_IpsaAll", "MPX_IpsaCats", "MPX_Landlords", "MPX_Meta", "MPX_Ministers", "MPX_Monthly", "MPX_PartyDon",
  "MPX_Payers", "MPX_Shares", "MPX_Work", "MP_Dossier_Master", "Macro_History", "NHS_Ambulance", "NHS_Beds",
  "NHS_Delay_Reasons", "NHS_Discharge", "NHS_Kpis", "NHS_Trend", "PM_Terms", "Parliament_Byelections",
  "Parliament_Divisions", "Parliament_Kpis", "Parliament_Parties", "Parliament_polling", "Polling_History",
  "Polling_Latest", "Regional_Profiles", "Release_Calendar", "SB_Meta", "SB_Nationality", "SB_Outcomes",
  "SB_Records", "SB_Terms", "SB_Years", "Schools", "Site_Search", "Site_Updates", "Small_Boats_Arrivals",
  "Small_boats_kpis", "Spend_Functions", "Spend_Kpis", "Spend_Latest", "Spend_Meta", "Spend_Totals",
  "Tax_Annual", "Tax_Kpis", "Tax_Meta", "Tax_Monthly", "Tax_Taxes", "Tax_Years", "Tr_Aviation", "Tr_Bus",
  "Tr_Bus_Support", "Tr_Casualties", "Tr_Daily_Use", "Tr_Kpis", "Tr_Rail_Cancel", "Tr_Rail_Journeys",
  "Tr_Rail_Perf", "Tr_Road_Condition", "Tr_Road_Rating", "Tr_Speeding", "Tr_Spend", "Tr_Spend_Total",
  "Tr_Traffic", "Tr_Ulev", "Tr_Vehicles", "Welfare_Benefits", "Welfare_Meta", "Welfare_Totals",
  "World_Compare", "World_Meta", "asylum_hotel_spend", "parliamentary_bills"
];
var SD_WRITE_TAB = 'Get in Touch';
var SD_WRITE_FIELDS = { 'full name': 1000, name: 1000, email: 320, message: 5000 };   // by column heading, lower case

function doGet(e) {
  var p = (e && e.parameter) || {};
  var out;
  try {
    var tab = String(p.tab || '');
    if (SD_TABS.indexOf(tab) < 0) out = { error: 'unknown tab' };
    else out = sdRead_(tab);
  } catch (err) {
    out = { error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

function sdRead_(tab) {
  var sh = SpreadsheetApp.openById(SD_SHEET_ID).getSheetByName(tab);
  if (!sh) return { error: 'tab not found' };
  var range = sh.getDataRange();
  var vals = range.getValues(), shown = range.getDisplayValues();
  if (!vals.length) return { tab: tab, updated: new Date().toISOString(), items: [] };
  var head = vals[0].map(function (h) { return String(h).trim(); });
  var idCol = -1, seen = {};
  head.forEach(function (h, i) { if (idCol < 0 && /record id/i.test(h)) idCol = i; });
  var items = [];
  for (var r = 1; r < vals.length; r++) {
    var fields = {}, any = false;
    for (var c = 0; c < head.length; c++) {
      var h = head[c];
      if (!h || c === idCol || fields.hasOwnProperty(h)) continue;   // blank or repeated headings are skipped
      var v = sdCell_(vals[r][c], shown[r][c]);
      if (v !== null) any = true;
      fields[h] = v;
    }
    if (!any) continue;
    var id = idCol >= 0 && String(vals[r][idCol]).trim() ? String(vals[r][idCol]).trim() : 'row' + (r + 1);
    items.push({ id: id, fields: fields });
  }
  return { tab: tab, updated: new Date().toISOString(), items: items };
}

function sdCell_(v, shown) {
  // Dates and numbers also carry the text shown in the sheet, so the website can use whichever its column expects:
  // ["D", "yyyy-mm-dd", shown] for dates, ["N", number, shown] when the number is formatted (e.g. 35%, 1,234).
  if (v === '' || v === null || v === undefined) return null;
  if (v instanceof Date) {
    var hasTime = v.getHours() || v.getMinutes() || v.getSeconds();
    return ['D', Utilities.formatDate(v, SD_TZ, hasTime ? "yyyy-MM-dd'T'HH:mm:ss" : 'yyyy-MM-dd'), String(shown)];
  }
  if (typeof v === 'number') {
    if (!isFinite(v)) return String(shown);
    return String(shown) === String(v) ? v : ['N', v, String(shown)];
  }
  if (typeof v === 'boolean') return v;
  return String(v);
}

function doPost(e) {
  var out = { ok: false };
  try {
    var body = JSON.parse((e && e.postData && e.postData.contents) || '{}');
    if (body.tab !== SD_WRITE_TAB) throw new Error('not allowed');
    var f = body.fields || {};
    var sh = SpreadsheetApp.openById(SD_SHEET_ID).getSheetByName(SD_WRITE_TAB);
    var head = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(function (h) { return String(h).trim(); });
    var row = head.map(function () { return ''; });
    var used = 0;
    Object.keys(f).forEach(function (k) {
      var key = String(k).toLowerCase(), max = SD_WRITE_FIELDS[key];
      if (!max) return;
      var col = -1;
      head.forEach(function (h, i) { if (col < 0 && h.toLowerCase() === key) col = i; });
      if (col < 0) return;
      var text = String(f[k] == null ? '' : f[k]).slice(0, max);
      if (/^[=+\-@]/.test(text)) text = "'" + text;   // stop text being read as a formula
      row[col] = text; used++;
    });
    if (!used) throw new Error('nothing to save');
    head.forEach(function (h, i) { if (/^(created|date|submitted|timestamp)/i.test(h) && row[i] === '') row[i] = new Date(); });
    sh.appendRow(row);
    out = { ok: true };
  } catch (err) {
    out = { ok: false, error: String(err.message || err) };
  }
  return ContentService.createTextOutput(JSON.stringify(out)).setMimeType(ContentService.MimeType.JSON);
}

/** Run from the editor: reads every listed tab and logs row counts and any tab that fails. */
function testSiteData() {
  var bad = [];
  SD_TABS.forEach(function (t) {
    var o = sdRead_(t);
    if (o.error) bad.push(t + ': ' + o.error); else Logger.log(t + ' ' + o.items.length);
  });
  Logger.log(bad.length ? 'Problems: ' + bad.join(' | ') : 'All ' + SD_TABS.length + ' tabs read');
}
