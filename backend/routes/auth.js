import { Router } from "express";
import crypto from "crypto";
import bcrypt from "bcryptjs";
import rateLimit from "express-rate-limit";
import User from "../models/User.js";
import { sendSecurityEmail } from "../services/mailer.js";
import { issueSession, clearSession, requireAuth, requireCsrf, setCsrfCookie } from "../middleware/session.js";

const router = Router();
const authAttemptLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { success: false, message: "Too many account security attempts. Wait 15 minutes and try again." }
});
const FRONTEND_URL = (process.env.FRONTEND_URL || "http://localhost:5173").replace(/\/$/, "");
const hashToken = value => crypto.createHash("sha256").update(value).digest("hex");
const randomToken = () => crypto.randomBytes(32).toString("hex");

function publicUser(user) {
  return {
    id: user._id.toString(), name: user.name, email: user.email,
    emailVerified: user.emailVerified, resumeCount: user.resumeCount, createdAt: user.createdAt
  };
}

function strongPassword(password) {
  return password.length >= 10 && password.length <= 72 &&
    /[a-z]/.test(password) && /[A-Z]/.test(password) && /\d/.test(password);
}

router.get("/csrf", (req, res) => {
  const csrfToken = setCsrfCookie(res);
  res.set("Cache-Control", "no-store");
  res.json({ success: true, csrfToken });
});

router.post("/register", requireCsrf, authAttemptLimiter, async (req, res, next) => {
  try {
    const name = String(req.body.name || "").trim();
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (name.length < 2 || name.length > 80 || /[<>]/.test(name)) {
      return res.status(400).json({ success: false, message: "Enter a valid name (2–80 characters)." });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
      return res.status(400).json({ success: false, message: "Enter a valid email address." });
    }
    if (!strongPassword(password)) {
      return res.status(400).json({ success: false, message: "Password must be 10–72 characters and include uppercase, lowercase, and a number." });
    }
    if (await User.findOne({ email }).select("_id")) {
      return res.status(409).json({ success: false, message: "An account with this email already exists." });
    }

    const verifyToken = randomToken();
    await User.create({
      name, email, passwordHash: await bcrypt.hash(password, 12),
      emailVerified: false,
      emailVerificationTokenHash: hashToken(verifyToken),
      emailVerificationExpires: new Date(Date.now() + 24 * 60 * 60 * 1000)
    });
    const verifyUrl = `${FRONTEND_URL}/api/auth/verify-email?token=${verifyToken}`;
    let emailSent = true;
    try {
      await sendSecurityEmail({
        to: email,
        subject: "Verify your ResumeIQ email",
        text: `Hello ${name},\n\nVerify your email within 24 hours: ${verifyUrl}\n\nIf you did not create this account, ignore this message.`,
        html: `<p>Hello ${escapeHtml(name)},</p><p><a href="${verifyUrl}">Verify your email address</a> (expires in 24 hours).</p><p>If you did not create this account, ignore this message.</p>`
      });
    } catch (error) {
      emailSent = false;
      console.error("Verification email delivery failed after account creation:", error.message);
    }
    return res.status(201).json({
      success: true,
      requiresEmailVerification: true,
      emailSent,
      message: emailSent
        ? "Account created. Check your email for a verification link before signing in."
        : "Account created, but the verification email could not be sent. Sign in with your email and use Resend verification email to try again."
    });
  } catch (error) {
    if (error.code === 11000) return res.status(409).json({ success: false, message: "An account with this email already exists." });
    return next(error);
  }
});

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
}

router.get("/verify-email", async (req, res, next) => {
  try {
    const token = String(req.query.token || "");
    if (!/^[a-f0-9]{64}$/.test(token)) return res.redirect(`${FRONTEND_URL}/?verified=invalid`);
    const user = await User.findOne({
      emailVerificationTokenHash: hashToken(token),
      emailVerificationExpires: { $gt: new Date() }
    }).select("+emailVerificationTokenHash +emailVerificationExpires");
    if (!user) return res.redirect(`${FRONTEND_URL}/?verified=invalid`);
    user.emailVerified = true;
    user.emailVerificationTokenHash = undefined;
    user.emailVerificationExpires = undefined;
    await user.save();
    return res.redirect(`${FRONTEND_URL}/?verified=success`);
  } catch (error) { return next(error); }
});

router.post("/resend-verification", requireCsrf, authAttemptLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const user = await User.findOne({ email });
    // Same response prevents account enumeration.
    if (user && !user.emailVerified) {
      const token = randomToken();
      user.emailVerificationTokenHash = hashToken(token);
      user.emailVerificationExpires = new Date(Date.now() + 24 * 60 * 60 * 1000);
      await user.save();
      const url = `${FRONTEND_URL}/api/auth/verify-email?token=${token}`;
      await sendSecurityEmail({
        to: email, subject: "Verify your ResumeIQ email",
        text: `Verify your email within 24 hours: ${url}`,
        html: `<p><a href="${url}">Verify your email address</a> (expires in 24 hours).</p>`
      });
    }
    return res.json({ success: true, message: "If the account exists and needs verification, a new link has been sent." });
  } catch (error) { return next(error); }
});

router.post("/login", requireCsrf, authAttemptLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const password = String(req.body.password || "");
    if (!email || !password || email.length > 254 || password.length > 72) {
      return res.status(400).json({ success: false, message: "Email and password are required." });
    }
    const user = await User.findOne({ email }).select("+passwordHash +sessionVersion");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: "Invalid email or password." });
    }
    if (!user.emailVerified) {
      return res.status(403).json({ success: false, code: "EMAIL_NOT_VERIFIED", message: "Please verify your email. You can request a new verification link." });
    }
    issueSession(res, user);
    return res.json({ success: true, user: publicUser(user) });
  } catch (error) { return next(error); }
});

router.post("/forgot-password", requireCsrf, authAttemptLimiter, async (req, res, next) => {
  try {
    const email = String(req.body.email || "").trim().toLowerCase();
    const user = await User.findOne({ email, emailVerified: true });
    if (user) {
      const token = randomToken();
      user.passwordResetTokenHash = hashToken(token);
      user.passwordResetExpires = new Date(Date.now() + 30 * 60 * 1000);
      await user.save();
      const url = `${FRONTEND_URL}/?resetToken=${token}`;
      await sendSecurityEmail({
        to: email, subject: "Reset your ResumeIQ password",
        text: `Reset your password within 30 minutes: ${url}\n\nIf you did not request this, ignore this email.`,
        html: `<p><a href="${url}">Reset your password</a> (expires in 30 minutes).</p><p>If you did not request this, ignore this email.</p>`
      });
    }
    return res.json({ success: true, message: "If a verified account exists for that email, a password reset link has been sent." });
  } catch (error) { return next(error); }
});

router.post("/reset-password", requireCsrf, authAttemptLimiter, async (req, res, next) => {
  try {
    const token = String(req.body.token || "");
    const password = String(req.body.password || "");
    if (!/^[a-f0-9]{64}$/.test(token) || !strongPassword(password)) {
      return res.status(400).json({ success: false, message: "Invalid reset request or password does not meet requirements." });
    }
    const user = await User.findOne({
      passwordResetTokenHash: hashToken(token),
      passwordResetExpires: { $gt: new Date() }
    }).select("+passwordResetTokenHash +passwordResetExpires +passwordHash +sessionVersion");
    if (!user) return res.status(400).json({ success: false, message: "This reset link is invalid or expired. Request another link." });
    user.passwordHash = await bcrypt.hash(password, 12);
    user.sessionVersion = (user.sessionVersion || 0) + 1;
    user.passwordResetTokenHash = undefined;
    user.passwordResetExpires = undefined;
    await user.save();
    return res.json({ success: true, message: "Password updated. Please sign in with your new password." });
  } catch (error) { return next(error); }
});

router.get("/me", requireAuth, (req, res) => {
  res.set("Cache-Control", "no-store");
  res.json({ success: true, user: publicUser(req.user) });
});

router.post("/logout", requireCsrf, (req, res) => {
  clearSession(res);
  res.json({ success: true });
});

router.delete("/account", requireCsrf, requireAuth, async (req, res, next) => {
  try {
    const password = String(req.body.password || "");
    const user = await User.findById(req.user._id).select("+passwordHash");
    if (!user || !(await bcrypt.compare(password, user.passwordHash))) {
      return res.status(401).json({ success: false, message: "Password confirmation failed." });
    }
    await User.deleteOne({ _id: user._id });
    clearSession(res);
    return res.json({ success: true, message: "Your account and associated account data have been deleted." });
  } catch (error) { return next(error); }
});

export default router;
