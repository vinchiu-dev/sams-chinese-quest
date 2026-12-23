#!/usr/bin/env node
/* Mocked silent-print checks. Never POSTs to the real Apps Script endpoint. */
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || "playwright");
const http = require("http");
const fs = require("fs");
const path = require("path");

const ROOT = path.resolve(__dirname, "..");
const PORT = Number(process.env.PORT || 8765);
const TOKEN = "samprint-2026-9f4c8e2a7b1d";
const ENDPOINT_HOST = "script.google.com";
const PAGES = "https://vinchiu-dev.github.io/sams-chinese-quest/";

function contentType(file) {
  if (file.endsWith(".html")) return "text/html; charset=utf-8";
  if (file.endsWith(".js")) return "text/javascript; charset=utf-8";
  if (file.endsWith(".json")) return "application/json; charset=utf-8";
  if (file.endsWith(".css")) return "text/css; charset=utf-8";
  if (file.endsWith(".svg")) return "image/svg+xml";
  return "application/octet-stream";
}

function startServer() {
  return new Promise((resolve) => {
    const server = http.createServer((req, res) => {
      const url = new URL(req.url, "http://127.0.0.1");
      let rel = decodeURIComponent(url.pathname);
      if (rel === "/") rel = "/index.html";
      const file = path.normalize(path.join(ROOT, rel));
      if (!file.startsWith(ROOT)) {
        res.writeHead(403); res.end(); return;
      }
      fs.readFile(file, (err, data) => {
        if (err) { res.writeHead(404); res.end("not found"); return; }
        res.writeHead(200, { "Content-Type": contentType(file) });
        res.end(data);
      });
    });
    server.listen(PORT, "127.0.0.1", () => resolve(server));
  });
}

function assert(cond, msg) {
  if (!cond) throw new Error(msg);
}

async function withMock(page, handler) {
  const calls = [];
  await page.route("**/*", async (route) => {
    const req = route.request();
    const url = req.url();
    if (url.includes(ENDPOINT_HOST) || url.includes("script.googleusercontent.com")) {
      const headers = req.headers();
      let body = {};
      try { body = JSON.parse(req.postData() || "{}"); } catch (e) { body = { raw: req.postData() }; }
      const call = { url, method: req.method(), headers, body };
      calls.push(call);
      const result = handler ? await handler(call) : { ok: true, printed: "mock" };
      await new Promise((r) => setTimeout(r, 180));
      await route.fulfill({
        status: result && result.httpStatus ? result.httpStatus : 200,
        contentType: "application/json",
        body: JSON.stringify(result && result.httpStatus ? { ok: false, error: result.error || "fail" } : result)
      });
      return;
    }
    await route.continue();
  });
  return calls;
}

async function main() {
  const server = await startServer();
  const browser = await chromium.launch({
    channel: "chrome",
    headless: true,
    args: ["--disable-gpu"]
  });
  const failures = [];
  const shotDir = process.env.SHOT_DIR || "/tmp/silent-print-shots";
  fs.mkdirSync(shotDir, { recursive: true });

  try {
    const context = await browser.newContext({ viewport: { width: 390, height: 844 } });
    const page = await context.newPage();
    page.on("popup", (p) => p.close().catch(() => {}));

    // --- Readings library ---
    let calls = await withMock(page);
    await page.goto(`http://127.0.0.1:${PORT}/readings/index.html`, { waitUntil: "networkidle" });
    await page.waitForSelector(".print-btn");
    const card = page.locator("article.card").filter({ has: page.locator(".print-btn") }).first();
    const readBtn = card.locator("a.go");
    const printBtn = card.locator(".print-btn");
    const worksheet = card.locator("a.link-pill", { hasText: "Worksheet" });
    assert(await readBtn.count() === 1, "Read button missing");
    assert(await printBtn.count() === 1, "Print button missing next to Read");
    assert(await worksheet.count() === 1, "Worksheet preview link missing");
    const sheetHref = await worksheet.getAttribute("href");
    assert(sheetHref && !sheetHref.includes("autoprint"), "Worksheet preview should not autoprint");
    const lessonId = await printBtn.getAttribute("data-lesson-id");
    const worksheetFile = await printBtn.getAttribute("data-worksheet");
    const readBox = await readBtn.boundingBox();
    const printBox = await printBtn.boundingBox();
    assert(readBox && printBox, "Could not measure Read/Print buttons");
    assert(Math.abs(readBox.y - printBox.y) < 28, "Print should sit next to Read on a phone-width card");
    await page.screenshot({ path: path.join(shotDir, "readings-mobile.png"), fullPage: false });

    await printBtn.click();
    await page.waitForFunction(() => {
      const b = document.querySelector(".print-btn");
      return b && b.textContent === "Sending...";
    });
    await page.waitForFunction(() => {
      const b = document.querySelector(".print-btn");
      return b && b.textContent.indexOf("Sent to Printer") !== -1;
    });
    const toast = await page.locator("#sam-print-toast").innerText();
    assert(toast.indexOf("Sent to Printer") !== -1, "Success toast missing");
    assert(calls.length === 1, "Expected one mocked print POST, got " + calls.length);
    const c0 = calls[0];
    assert(c0.method === "POST", "Print request must be POST");
    const ct = (c0.headers["content-type"] || "").toLowerCase();
    assert(ct.indexOf("text/plain") === 0, "Content-Type must be text/plain, got " + ct);
    assert(c0.body.token === TOKEN, "Token mismatch");
    assert(c0.body.url === PAGES + "readings/" + worksheetFile, "Mode A url mismatch: " + c0.body.url);
    assert(c0.body.filename === lessonId, "Mode A filename mismatch");
    assert(c0.body.title, "Mode A title missing");
    assert(!c0.body.html, "Readings print should use Mode A url, not html");

    await printBtn.click({ force: true });
    await page.waitForTimeout(250);
    assert(calls.length === 1, "Double-click sent a second print job");

    // Failure fallback
    await page.unroute("**/*");
    calls = await withMock(page, async () => ({ httpStatus: 500, error: "mock fail" }));
    await page.reload({ waitUntil: "networkidle" });
    await page.waitForSelector(".print-btn");
    const failBtn = page.locator(".print-btn").first();
    const popupPromise = page.waitForEvent("popup", { timeout: 4000 }).catch(() => null);
    await failBtn.click();
    await page.waitForSelector("#sam-print-toast.err");
    const errText = await page.locator("#sam-print-toast").innerText();
    assert(errText.indexOf("Could not send") !== -1, "Error toast missing");
    assert(errText.indexOf("Open worksheet to print") !== -1, "Fallback offer missing");
    const popup = await popupPromise;
    if (popup) {
      assert(popup.url().indexOf("autoprint=1") !== -1, "Fallback should open autoprint worksheet");
      await popup.close();
    }

    // --- Chinese worksheets picker ---
    await page.unroute("**/*");
    calls = await withMock(page);
    await page.goto(`http://127.0.0.1:${PORT}/worksheets/chinese.html`, { waitUntil: "networkidle" });
    await page.waitForSelector(".zh-print");
    await page.screenshot({ path: path.join(shotDir, "chinese-picker-mobile.png"), fullPage: false });
    const zhPrint = page.locator(".zh-print").first();
    const zhId = await zhPrint.getAttribute("data-lesson-id");
    const zhTitle = await zhPrint.getAttribute("data-lesson-title");
    const preview = page.locator(".card").first().locator("a.btn-preview");
    assert(await preview.count() === 1, "Preview link missing on Chinese lesson card");
    await zhPrint.click();
    await page.waitForFunction(() => {
      const b = document.querySelector(".zh-print");
      return b && b.textContent === "Sending...";
    });
    await page.waitForFunction(() => {
      const b = document.querySelector(".zh-print");
      return b && b.textContent.indexOf("Sent to Printer") !== -1;
    });
    assert(calls.length === 1, "Expected one Chinese Mode B POST");
    const c1 = calls[0];
    const ct1 = (c1.headers["content-type"] || "").toLowerCase();
    assert(ct1.indexOf("text/plain") === 0, "Chinese Content-Type must be text/plain");
    assert(c1.body.token === TOKEN, "Chinese token mismatch");
    assert(!c1.body.url, "Chinese print should use Mode B html, not url");
    assert(typeof c1.body.html === "string" && c1.body.html.indexOf("<!doctype html>") === 0, "Mode B html must be a standalone document");
    assert(c1.body.html.indexOf("<style>") !== -1, "Mode B html must include inline styles");
    assert(c1.body.html.indexOf("@page") !== -1, "Mode B html must include print page styles");
    assert(c1.body.html.indexOf("sheet") !== -1, "Mode B html must include the worksheet");
    assert(c1.body.html.indexOf(zhTitle) !== -1, "Mode B html must include the lesson title");
    assert(c1.body.title === "Chinese Worksheet - " + zhTitle, "Mode B title mismatch");
    assert(c1.body.filename === "chinese-" + zhId, "Mode B filename mismatch");

    await preview.click();
    await page.waitForSelector("#sendBtn");
    assert(await page.locator("#printBtn").count() === 1, "Browser Print button missing on preview");
    assert((await page.locator("#sendBtn").innerText()).indexOf("Send to Brother Printer") !== -1, "Send button missing on preview");
    await page.screenshot({ path: path.join(shotDir, "chinese-preview-mobile.png"), fullPage: false });
    await page.locator("#sendBtn").click();
    await page.waitForFunction(() => {
      const b = document.getElementById("sendBtn");
      return b && b.textContent.indexOf("Sent to Printer") !== -1;
    });
    assert(calls.length === 2, "Preview Send should POST Mode B html");
    assert(calls[1].body.html && calls[1].body.html.indexOf("<!doctype html>") === 0, "Preview send html missing");

    console.log("silent-print tests: OK");
    console.log("screenshots:", shotDir);
  } catch (err) {
    failures.push(err);
    console.error("silent-print tests: FAIL");
    console.error(err && err.stack ? err.stack : err);
  } finally {
    await browser.close();
    server.close();
  }
  if (failures.length) process.exit(1);
}

main();
