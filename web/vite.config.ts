import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import tailwindcss from "@tailwindcss/vite";
import { mkdirSync, writeFileSync } from "node:fs";

// 개발 서버 전용: /explore?shot 이 찍은 장소 사진을 public/shots/<id>.jpg 로 저장
const saveShots: Plugin = {
  name: "save-shots",
  apply: "serve",
  configureServer(server) {
    server.middlewares.use("/__shot", (req, res) => {
      const id = new URL(req.url ?? "", "http://x").searchParams.get("id") ?? "";
      if (req.method !== "POST" || !/^[\w-]+$/.test(id)) return void res.writeHead(400).end();
      const chunks: Buffer[] = [];
      req.on("data", (c: Buffer) => chunks.push(c));
      req.on("end", () => {
        mkdirSync("public/shots", { recursive: true });
        writeFileSync(`public/shots/${id}.jpg`, Buffer.concat(chunks));
        res.end("ok");
      });
    });
  },
};

export default defineConfig({
  server: { proxy: { "/api": "http://localhost:8080" } },
  plugins: [react(), tailwindcss(), ...(process.env.SAVE_SHOTS === "1" ? [saveShots] : [])],
});
