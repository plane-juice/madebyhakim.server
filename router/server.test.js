import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import request from "supertest";

const testDirectory = path.dirname(fileURLToPath(import.meta.url));
const appsDirectory = path.resolve(testDirectory, "../apps");
const appHosts = fs
  .readdirSync(appsDirectory, { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .filter((entry) =>
    fs.existsSync(path.join(appsDirectory, entry.name, "server.js")),
  )
  .map((entry) => `${entry.name}.example.test`);

let router;
const originalWebsiteDomain = process.env.WEBSITE_DOMAIN;

beforeAll(async () => {
  process.env.WEBSITE_DOMAIN = "example.test";
  router = (await import("./server.js")).default;
});

afterAll(() => {
  if (originalWebsiteDomain === undefined) {
    delete process.env.WEBSITE_DOMAIN;
  } else {
    process.env.WEBSITE_DOMAIN = originalWebsiteDomain;
  }
});

describe("Host router", () => {
  it("loads the shared service modules", () => {
    expect(Object.keys(router.locals.services).sort()).toEqual([
      "ffmpeg",
      "mail",
      "sql",
      "storage",
    ]);
  });

  it.each(["example.test", `api.example.test`, ...appHosts])(
    "routes %s to its frontend",
    async (host) => {
      const response = await request(router).get("/").set("Host", host);

      expect(response.status).toBe(200);
      expect(response.headers["content-type"]).toMatch(/text\/html/);
    },
  );

  it("serves the Morse trainer from the CampMarcus path", async () => {
    const response = await request(router)
      .get("/morse/")
      .set("Host", "campmarcus.example.test");

    expect(response.status).toBe(200);
    expect(response.text).toContain(
      "<title>Open Field Morse Telegraph</title>",
    );
  });

  it("redirects the Semaphore trainer path to its existing page", async () => {
    const response = await request(router)
      .get("/semaphore")
      .set("Host", "campmarcus.example.test");

    expect(response.status).toBe(302);
    expect(response.headers.location).toBe("/semaphore/frontend/");
  });

  it("uses the shared 404 page for unknown hosts and paths", async () => {
    const unknownHost = await request(router)
      .get("/")
      .set("Host", "unknown.example.test");
    const unknownPath = await request(router)
      .get("/does-not-exist")
      .set("Host", "www.example.test");

    expect(unknownHost.status).toBe(404);
    expect(unknownPath.status).toBe(404);
    expect(unknownHost.text).toContain("Page not found");
    expect(unknownPath.text).toContain("Page not found");
    expect(unknownPath.text).toContain("/404-assets/Morse.png");
    expect(unknownPath.text).toContain("/404-assets/Booklog.png");
    expect(unknownPath.text).toContain("/404-assets/Semaphore.png");
    expect(unknownPath.text).toContain("/404-assets/favicon.png");
    expect(unknownPath.text).toContain('data-site-root-link=""');
  });

  it.each([
    "MorseIcon.png",
    "BooklogIcon.png",
    "SemaphoreIcon.png",
    "favicon.png",
  ])("serves the 404 page image %s", async (image) => {
    const response = await request(router)
      .get(`/404-assets/${image}`)
      .set("Host", "unknown.example.test");

    expect(response.status).toBe(200);
    expect(response.headers["content-type"]).toMatch(/^image\/png/);
  });
});
