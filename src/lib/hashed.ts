// Files the browser keeps for good (public/_headers: /data/* is immutable): each is asked for with a hash of its own
// content in the address, so new content is a new address.
import { createHash } from "node:crypto";

/** The address with the content's hash: /data/x.json?v=0123456789ab. */
export const hashedUrl = (path: string, content: string) => `${path}?v=${createHash("sha256").update(content).digest("hex").slice(0, 12)}`;
