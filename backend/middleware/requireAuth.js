import jwt from "jsonwebtoken";
import User from "../models/User.js";

export async function requireAuth(req, res, next) {
  try {
    const header = req.headers.authorization || "";
    const match = /^Bearer ([A-Za-z0-9._-]+)$/.exec(header);
    if (!match) {
      return res.status(401).json({ success: false, message: "Please log in to continue." });
    }

    const payload = jwt.verify(match[1], process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "resumeiq-api",
      audience: "resumeiq-client"
    });
    if (!payload.userId) throw new Error("Invalid token subject");

    const user = await User.findById(payload.userId).select("name email resumeCount");
    if (!user) {
      return res.status(401).json({ success: false, message: "Account not found. Please log in again." });
    }

    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Your session is invalid or expired. Please log in again." });
  }
}
