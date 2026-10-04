import { sveltekit } from "@sveltejs/kit/vite";
import { defineConfig } from "vite";
import adapter from "@sveltejs/adapter-static";
import { vitePreprocess } from "@sveltejs/vite-plugin-svelte";
import { execFileSync } from "node:child_process";

export default defineConfig({
    plugins: [sveltekit({
        preprocess: vitePreprocess(),
        adapter: adapter(),
        output: { bundleStrategy: "inline" },
        version: {
            name: execFileSync("git", ["rev-parse", "--short", "HEAD"]).toString().trim(),
            pollInterval: 0,
        },
    })],
});
