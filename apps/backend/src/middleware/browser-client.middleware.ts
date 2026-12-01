// import type { RequestHandler } from "express";
// import { env } from "../config/env.js";

// // Forms cannot send this custom header; cross-origin scripts need CORS approval.
// export const requireBrowserClient: RequestHandler = (req, res, next) => {
//   const origin = req.get("origin");
//   if (
//     req.get("X-FynD-Client") !== "web" ||
//     (origin !== undefined && origin !== new URL(env.WEB_ORIGIN).origin)
//   ) {
//     res.status(403).json({ message: "Request origin is not allowed" });
//     return;
//   }
//   next();
// };
