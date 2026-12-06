import { defineConfig } from "vite";

export default defineConfig({
  // Relative asset paths, so the build works from any itch.io upload URL.
  base: "./",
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
