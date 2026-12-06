import { appendFileSync, mkdirSync } from "node:fs";
import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths, so the build works from any itch.io upload URL.
  base: "./",
  plugins: [
    {
      // The game posts what the lead does while playing (see "Telemetry" in src/main.ts).
      // Each play session is appended to its own file in telemetry/, which is not committed.
      name: "telemetry",
      configureServer(server) {
        server.middlewares.use("/telemetry", (req, res) => {
          let body = "";
          req.on("data", (chunk) => (body += chunk));
          req.on("end", () => {
            try {
              const { session, events } = JSON.parse(body) as { session: string; events: object[] };
              if (/^[\w-]+$/.test(session)) {
                mkdirSync("telemetry", { recursive: true });
                appendFileSync(
                  `telemetry/${session}.jsonl`,
                  events.map((e) => JSON.stringify(e)).join("\n") + "\n",
                );
              }
            } catch {
              // A malformed post is dropped.
            }
            res.end("ok");
          });
        });
      },
    },
  ],
  server: {
    // The SSH tunnel from the Mac connects to 127.0.0.1:8080-8089 (see docker/README.md).
    host: "127.0.0.1",
    port: 8080,
    // The lead plays while agents edit: the page changes only on a manual refresh.
    hmr: false,
  },
  preview: {
    host: "127.0.0.1",
    port: 8081,
  },
});
