export default function processData() {
  return {
    environment: process.env.ELEVENTY_ENV || "development",
  };
}
