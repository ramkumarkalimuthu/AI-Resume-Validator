import crypto from "crypto";
import jwt from "jsonwebtoken";
import User from "../models/User.js";

const SESSION_COOKIE = "resumeiq_session";
const CSRF_COOKIE = "resumeiq_csrf";
const COOKIE_SAME_SITE = (process.env.COOKIE_SAME_SITE ||
  (process.env.NODE_ENV === "production" ? "none" : "lax")).toLowerCase();

function cookieOptions() {
  const secure = process.env.NODE_ENV === "production";
  return { secure, sameSite: COOKIE_SAME_SITE, path: "/", httpOnly: true };
}

export function issueSession(res, user) {
  const token = jwt.sign(
    { userId: user._id.toString(), sessionVersion: user.sessionVersion || 0 },
    process.env.JWT_SECRET,
    {
      algorithm: "HS256",
      expiresIn: process.env.JWT_EXPIRES_IN || "1d",
      issuer: "resumeiq-api",
      audience: "resumeiq-client"
    }
  );
  res.cookie(SESSION_COOKIE, token, cookieOptions());
}

export function clearSession(res) {
  res.clearCookie(SESSION_COOKIE, cookieOptions());
}

export function setCsrfCookie(res) {
  const token = crypto.randomBytes(32).toString("hex");
  res.cookie(CSRF_COOKIE, token, {
    httpOnly: false,
    secure: process.env.NODE_ENV === "production",
    sameSite: COOKIE_SAME_SITE,
    path: "/",
    maxAge: 2 * 60 * 60 * 1000
  });
  return token;
}

export function requireCsrf(req, res, next) {
  const cookieToken = req.cookies?.[CSRF_COOKIE] || "";
  const headerToken = req.get("x-csrf-token") || "";
  const validFormat = /^[a-f0-9]{64}$/.test(cookieToken) && /^[a-f0-9]{64}$/.test(headerToken);
  const valid = validFormat && crypto.timingSafeEqual(
    Buffer.from(cookieToken, "hex"),
    Buffer.from(headerToken, "hex")
  );
  if (!valid) return res.status(403).json({ success: false, message: "Security token missing or expired. Refresh and try again." });
  return next();
}

export async function requireAuth(req, res, next) {
  try {
    const token = req.cookies?.[SESSION_COOKIE];
    if (!token) return res.status(401).json({ success: false, message: "Please sign in to continue." });
    const payload = jwt.verify(token, process.env.JWT_SECRET, {
      algorithms: ["HS256"],
      issuer: "resumeiq-api",
      audience: "resumeiq-client"
    });
    if (!payload.userId) throw new Error("Invalid session");
    const user = await User.findById(payload.userId).select("name email emailVerified resumeCount +sessionVersion");
    if (!user) return res.status(401).json({ success: false, message: "Account not found. Please sign in again." });
    if ((payload.sessionVersion || 0) !== (user.sessionVersion || 0)) return res.status(401).json({ success: false, message: "Session has been revoked. Please sign in again." });
    if (!user.emailVerified) return res.status(403).json({ success: false, message: "Please verify your email before continuing." });
    req.user = user;
    return next();
  } catch {
    return res.status(401).json({ success: false, message: "Your session is invalid or expired. Please sign in again." });
  }
}
