// Workers cannot `require("node:buffer")` from bundled CommonJS; give safe-buffer an ESM entry.
import { Buffer } from "node:buffer";
export { Buffer };
export default { Buffer };
