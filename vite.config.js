import { defineConfig } from "vite";
const proxy = {
  target: "http://127.0.0.1:3001",
  configure(p) {
    p.on("error", (err, req, res) => {
      if (res && !res.headersSent && typeof res.writeHead === "function") {
        res.writeHead(502, { "Content-Type": "application/json" });
        res.end(
          JSON.stringify({
            error:
              "Backend tidak dapat dihubungi. Jalankan npm run server dan periksa MySQL.",
          }),
        );
      }
    });
  },
};
export default defineConfig({
  server: { proxy: { "/api": proxy, "/uploads": "http://127.0.0.1:3001" } },
});
