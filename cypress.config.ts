import { defineConfig } from "cypress";

// Tests run against the live site, so they check the real deployed app.
export default defineConfig({
  e2e: {
    baseUrl: "https://global-cuisine-hub.netlify.app",
    supportFile: false,
    video: false,
    defaultCommandTimeout: 10000,
    viewportWidth: 1280,
    viewportHeight: 900,
  },
});
