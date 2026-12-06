import { defineConfig } from "@neon/config/v1";

export default defineConfig({
  auth: true,
  buckets: {
    "library-uploads": {},
  },
  functions: {},
  preview: {
    realtime: true,
  },
});
