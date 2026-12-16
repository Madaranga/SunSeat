import { execFile } from "node:child_process";
import { promisify } from "node:util";
import path from "node:path";

// Offline transport adapter for restricted loopback environments.
// Actual FastAPI handlers and upstream services, no synthetic responses.
const bridge = `
from fastapi.testclient import TestClient
from app.main import app
import sys,json
r=TestClient(app).request(sys.argv[1],sys.argv[2],json=json.loads(sys.argv[3]))
print(r.status_code)
print(r.text)
`;
export async function connectSite(page) {
  await page.route("https://sunseat.test/**", async (route) => {
    const req = route.request(),
      url = new URL(req.url());
    if (url.pathname.startsWith("/api/")) {
      const { stdout } = await promisify(execFile)(
        process.env.PYTHON || "python",
        [
          "-X",
          "utf8",
          "-c",
          bridge,
          req.method(),
          url.pathname.slice(4) + url.search,
          req.postData() || "null",
        ],
        { cwd: "../backend", maxBuffer: 32000000 },
      );
      const i = stdout.indexOf("\n");
      console.log(url.pathname, stdout.slice(0, i));
      return route.fulfill({
        status: Number(stdout.slice(0, i)),
        contentType: "application/json",
        body: stdout.slice(i + 1),
      });
    }
    return route.fulfill({
      path: path.join(
        "dist",
        url.pathname === "/" ? "index.html" : url.pathname,
      ),
    });
  });
}
