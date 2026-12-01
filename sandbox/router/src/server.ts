import app, { previewProxy } from "./app.js";

const server = app.listen(3000, () => {
  console.log("Proxy server running on port 3000");
});
server.on("upgrade", previewProxy.upgrade);
