#!/usr/bin/env node
/**
 * Records a ~2-minute product demo as a video, driving the real UI with
 * on-screen captions.
 *
 *   BASE_URL=http://localhost:3000 npm run demo:record
 *
 * Works against the mock agent (FAL_MOCK=1, placeholder media) or a real
 * deployment with a fal key (real generations; slower and costs credits).
 * Output: demo/P2P-demo.webm (1440×900). Uses the installed Google Chrome
 * (or DEMO_CHROME_PATH). DEMO_PACE scales the pauses (default 1.7).
 */
import { mkdir, readdir, rename, rm } from "node:fs/promises";
import path from "node:path";
import { chromium } from "@playwright/test";

const BASE_URL = process.env.BASE_URL ?? "http://localhost:3000";
const OUT_DIR = path.resolve("demo");
const OUT = path.join(OUT_DIR, "prompt-to-pixel-demo.webm");
const MOCK = process.env.DEMO_MOCK !== "0"; // caption note about placeholder media
const W = 1440;
const H = 900;

// Stretches every scripted pause; ~1.7 gives a ~2-minute video with the mock.
const PACE = Number(process.env.DEMO_PACE ?? 1.7);
const pause = (ms) => new Promise((r) => setTimeout(r, ms * PACE));

async function caption(page, title, sub = "") {
  await page.evaluate(
    ([t, s]) => {
      let el = document.getElementById("__demo_caption");
      if (!el) {
        el = document.createElement("div");
        el.id = "__demo_caption";
        el.style.cssText =
          "position:fixed;left:50%;bottom:28px;transform:translateX(-50%);z-index:99999;max-width:880px;" +
          "padding:14px 22px;border-radius:16px;background:rgba(8,8,12,.88);color:#fff;" +
          "font:500 18px/1.4 ui-sans-serif,system-ui;box-shadow:0 20px 60px rgba(0,0,0,.6);" +
          "border:1px solid rgba(155,123,255,.45);backdrop-filter:blur(8px);text-align:center;pointer-events:none;transition:opacity .3s";
        document.body.appendChild(el);
      }
      el.innerHTML = `<div>${t}</div>${s ? `<div style="font-size:14px;opacity:.7;margin-top:4px">${s}</div>` : ""}`;
      el.style.opacity = "1";
    },
    [title, sub],
  );
}

async function hideCaption(page) {
  await page.evaluate(() => {
    const el = document.getElementById("__demo_caption");
    if (el) el.style.opacity = "0";
  });
}

async function typeSlowly(locator, text) {
  await locator.click();
  await locator.pressSequentially(text, { delay: 35 });
}

async function main() {
  await mkdir(OUT_DIR, { recursive: true });
  const tmp = path.join(OUT_DIR, ".rec");
  await rm(tmp, { recursive: true, force: true });

  // DEMO_CHROME_PATH lets you point at a specific Chrome / Chrome for Testing build.
  const browser = await chromium.launch(
    process.env.DEMO_CHROME_PATH ? { executablePath: process.env.DEMO_CHROME_PATH } : { channel: "chrome" },
  );
  const context = await browser.newContext({
    viewport: { width: W, height: H },
    recordVideo: { dir: tmp, size: { width: W, height: H } },
  });
  const page = await context.newPage();
  page.setDefaultTimeout(90_000);

  // 1. Landing
  await page.goto(BASE_URL);
  await page.getByRole("heading", { name: /Say it once/ }).waitFor();
  await caption(
    page,
    "Prompt to Pixel: a chat-first creative studio on the fal Agent SDK",
    MOCK ? "Recorded with the built-in mock agent, so the media are placeholders" : "",
  );
  await pause(5000);

  await caption(page, "Start from an idea, or just describe what you want");
  await page.mouse.wheel(0, 420);
  await pause(1800);
  await page.getByRole("tab", { name: "Social ads" }).click();
  await pause(1500);
  await page.mouse.wheel(0, -420);
  await pause(1200);

  // 2. Composer controls
  await caption(page, "Pick output, style, quality, and pin models per task", "Sent as the SDK's generation_settings_overrides");
  await page.getByRole("button", { name: "Models and settings" }).click();
  await pause(2200);
  await page.getByRole("tab", { name: "Video" }).click();
  await pause(2000);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Style", exact: true }).click();
  await pause(1800);
  await page.keyboard.press("Escape");

  // 3. Prompt → clarifying question (OpenUI) → result
  await caption(page, "Describe it in plain words");
  const prompt = page.getByRole("textbox", { name: "Prompt" });
  await typeSlowly(prompt, "A hero image for my candle brand, cosy autumn mood");
  await pause(600);
  await prompt.press("Enter");
  await page.waitForURL(/\/c\//);
  await caption(page, "The agent asks when something is unclear", "Rendered as an OpenUI form");
  const form = page.locator("[data-openui-form]");
  await form.waitFor();
  await pause(2200);
  await form.getByRole("button", { name: /Portrait 9:16/ }).click();
  await pause(700);
  await form.getByRole("button", { name: "Continue" }).click();
  await caption(page, "Progress streams live, and runs survive a reload", "Snapshots stream over SSE");
  await page.getByAltText("Generated image").first().waitFor();
  await pause(1500);
  await caption(page, "Every run shows what it cost");
  await pause(2500);

  // 4. Credits panel
  const credits = page.getByRole("button", { name: /^(Credits|Spent):/ });
  if (await credits.count()) {
    await caption(page, "Credits & usage: balance, this chat's spend by media type, total");
    await credits.click();
    await pause(3500);
    await page.keyboard.press("Escape");
  }

  // 5. Reuse a creation
  await caption(page, "Everything you make lands in My creations, ready to reuse in one click");
  await page.getByRole("button", { name: "My creations" }).first().click();
  await pause(2500);
  await page.keyboard.press("Escape");
  await pause(600);

  // 6. Editable plan
  await page.goto(BASE_URL);
  await page.getByRole("heading", { name: /Say it once/ }).waitFor();
  await caption(page, "Plan first: review and edit the agent's plan before it spends anything");
  await page.getByRole("button", { name: /Plan first/ }).click();
  await typeSlowly(page.getByRole("textbox", { name: "Prompt" }), "A launch visual for a ceramic mug brand");
  await page.getByRole("textbox", { name: "Prompt" }).press("Enter");
  await page.waitForURL(/\/c\//);
  await page.getByRole("button", { name: "Edit plan" }).waitFor();
  await pause(2000);
  await page.getByRole("button", { name: "Edit plan" }).click();
  await caption(page, "Edit, reorder, add steps, or add approval checkpoints", "agent.plans.update with revision checks");
  const step2 = page.getByLabel("Step 2");
  await step2.fill("");
  await step2.pressSequentially("Generate 3 warm, cosy variations", { delay: 30 });
  await page.getByRole("button", { name: "Add step" }).click();
  await page.getByLabel("Step 4").pressSequentially("Animate the best one into a 5s loop", { delay: 30 });
  await pause(1000);
  await page.getByRole("button", { name: "Save & approve" }).click();
  await caption(page, "Approve, and the agent runs exactly your plan");
  await page.getByAltText("Generated image").first().waitFor();
  await pause(3000);

  // 7. Skills: audio + 3D
  await caption(page, "Saved skills: reusable recipes that run in one click");
  await page.locator('aside button[title^="Run “Brand jingle"]').click();
  await page.locator("audio").first().waitFor();
  await pause(2500);
  await caption(page, "Audio and 3D outputs too");
  await page.getByRole("button", { name: "Output" }).click();
  await page.getByRole("option", { name: /3D/ }).click();
  await typeSlowly(page.getByRole("textbox", { name: "Prompt" }), "A ceramic vase");
  await page.getByRole("textbox", { name: "Prompt" }).press("Enter");
  await page.locator("model-viewer").first().waitFor();
  await pause(1500);
  await page.locator("model-viewer").first().scrollIntoViewIfNeeded();
  await pause(4000);

  // 8. Login
  await caption(page, "Optional accounts: guest chats move to your account on sign-in");
  await page.goto(`${BASE_URL}/login`);
  await page.getByRole("heading", { name: "Log in" }).waitFor();
  await pause(4000);

  await caption(page, "Next.js · fal Agent SDK · OpenUI · Supabase · deployed on Vercel");
  await pause(3500);
  await hideCaption(page);

  const video = page.video();
  await context.close();
  await browser.close();
  const recorded = video ? await video.path() : path.join(tmp, (await readdir(tmp))[0]);
  await rename(recorded, OUT);
  await rm(tmp, { recursive: true, force: true });
  console.log(`Saved ${path.relative(process.cwd(), OUT)}`);
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
