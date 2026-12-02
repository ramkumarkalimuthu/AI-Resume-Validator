import { useEffect, useRef, useState } from "react";
import {
  FileText, UploadCloud, Sparkles, ShieldCheck, CheckCircle2,
  AlertCircle, LoaderCircle, X, Target, BriefcaseBusiness, WandSparkles,
  LogOut, UserRound, BarChart3, Sun, Moon, Monitor
} from "lucide-react";

const configuredApiUrl = import.meta.env.VITE_API_URL || (import.meta.env.DEV
  ? "/api"
  : "https://ai-resume-validator.onrender.com/api");
const API = `${configuredApiUrl.replace(/\/+$/, "").replace(/\/api$/i, "")}/api`;

async function getCsrfToken() {
  const response = await fetch(`${API}/auth/csrf`, { credentials: "include" });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.message || "Could not start a secure request.");
  return payload.csrfToken;
}

function Score({ value, label }) {
  return (
    <div className="score-card">
      <div className="score-ring" style={{ "--score": `${value}%` }}>
        <div className="score-inner"><strong>{value}</strong><span>/ 100</span></div>
      </div>
      <div><h3>{label}</h3><p>AI-estimated score</p></div>
    </div>
  );
}

function ListPanel({ title, items, tone = "plain", empty = "Nothing to report." }) {
  const styles = { good: "dot-good", warn: "dot-warn", plain: "dot-blue" };
  return (
    <section className="panel">
      <h3>{title}</h3>
      {items?.length ? <ul className="result-list">{items.map((item, index) => (
        <li key={`${index}-${item}`}><span className={styles[tone]} />{item}</li>
      ))}</ul> : <p className="muted">{empty}</p>}
    </section>
  );
}

function ThemeButton({ preference, onCycle }) {
  const ThemeIcon = preference === "light" ? Sun : preference === "dark" ? Moon : Monitor;
  return (
    <button className="theme-button" type="button" onClick={onCycle} aria-label={`Theme: ${preference}. Activate to change theme.`}>
      <ThemeIcon size={16}/>
      <span>{preference}</span>
    </button>
  );
}

function AuthScreen({ onAuthenticated, verificationNotice, initialMode, resetToken, themePreference, onCycleTheme }) {
  const [mode, setMode] = useState(initialMode);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [canResendVerification, setCanResendVerification] = useState(false);

  function changeMode(nextMode) {
    setMode(nextMode);
    setError("");
    setNotice("");
    setCanResendVerification(false);
  }

  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const csrfToken = await getCsrfToken();
      const endpoint = mode === "forgot" ? "forgot-password" : mode === "reset" ? "reset-password" : mode;
      const body = mode === "forgot" ? { email }
        : mode === "reset" ? { token: resetToken, password }
          : mode === "register" ? { name, email, password }
            : { email, password };
      const response = await fetch(`${API}/auth/${endpoint}`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify(body)
      });
      const payload = await response.json();
      if (!response.ok) {
        if (mode === "login" && payload.code === "EMAIL_NOT_VERIFIED") setCanResendVerification(true);
        throw new Error(payload.message || "Authentication failed.");
      }
      if (mode === "register") {
        setNotice(payload.message);
        setCanResendVerification(payload.emailSent === false);
        setMode("login");
        setPassword("");
        return;
      }
      if (mode === "forgot") {
        setNotice(payload.message);
        return;
      }
      if (mode === "reset") {
        setNotice(payload.message);
        setPassword("");
        setMode("login");
        return;
      }
      onAuthenticated(payload.user);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function resendVerification() {
    setBusy(true);
    setError("");
    setNotice("");
    try {
      const csrfToken = await getCsrfToken();
      const response = await fetch(`${API}/auth/resend-verification`, {
        method: "POST",
        credentials: "include",
        headers: { "Content-Type": "application/json", "X-CSRF-Token": csrfToken },
        body: JSON.stringify({ email })
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not resend the verification email.");
      setNotice(payload.message);
    } catch (err) {
      setError(err.message || "Could not resend the verification email. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <main className="auth-page">
      <div className="auth-card">
        <div className="auth-card-header">
          <a className="brand auth-brand" href="#"><span className="brand-icon"><Sparkles size={19}/></span>Resume<span>IQ</span></a>
          <ThemeButton preference={themePreference} onCycle={onCycleTheme}/>
        </div>
        <div className="eyebrow"><ShieldCheck size={15}/> Personal Resume Analysis </div>
        <h1>{mode === "login" ? "Welcome back" : mode === "register" ? "Create your account" : mode === "forgot" ? "Forgot your password?" : "Set a new password"}</h1>
        <p className="auth-subtitle">
          {mode === "login" ? "Sign in to continue analyzing your resumes."
            : mode === "register" ? "Register to save your personal analysis usage count."
              : mode === "forgot" ? "Enter your email and we'll send a password reset link if an account exists."
                : "Choose a new password for your account."}
        </p>
        <form onSubmit={submit} className="auth-form">
          {mode === "register" && <label>Full name<input value={name} onChange={e => setName(e.target.value)} minLength={2} maxLength={80} required placeholder="Your name"/></label>}
          {mode !== "reset" && <label>Email address<input type="email" value={email} onChange={e => setEmail(e.target.value)} required autoComplete="email" placeholder="you@example.com"/></label>}
          {(mode === "login" || mode === "register" || mode === "reset") && <label>{mode === "reset" ? "New password" : "Password"}<input type="password" value={password} onChange={e => setPassword(e.target.value)} minLength={mode === "login" ? 1 : 10} maxLength={72} required autoComplete={mode === "login" ? "current-password" : "new-password"} placeholder={mode === "login" ? "Your password" : "10+ chars, upper/lowercase and a number"}/></label>}
          {notice && <div className="success-message"><CheckCircle2 size={16}/>{notice}</div>}
          {verificationNotice && <div className={verificationNotice.success ? "success-message" : "error-message"}>
            {verificationNotice.success ? <CheckCircle2 size={16}/> : <AlertCircle size={16}/>}
            {verificationNotice.message}
          </div>}
          {error && <div className="error-message"><AlertCircle size={16}/>{error}</div>}
          <button className="analyze-button" disabled={busy}>{busy ? <><LoaderCircle className="spin" size={18}/> Please wait...</> : mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "forgot" ? "Send reset link" : "Update password"}</button>
        </form>
        {mode === "login" && <p className="auth-switch"><button type="button" onClick={() => changeMode("forgot")}>Forgot password?</button></p>}
        {(mode === "forgot" || mode === "reset") && <p className="auth-switch"><button type="button" onClick={() => changeMode("login")}>Back to sign in</button></p>}
        {(mode === "login" || mode === "register") && <p className="auth-switch">
          {mode === "login" ? "Don't have an account?" : "Already registered?"}
          <button type="button" onClick={() => changeMode(mode === "login" ? "register" : "login")}>
            {mode === "login" ? "Create account" : "Sign in"}
          </button>
        </p>}
        {mode === "login" && canResendVerification && <p className="auth-switch">
          Didn't receive the email?
          <button type="button" onClick={resendVerification} disabled={busy || !email.trim()}>
            Resend verification email
          </button>
        </p>}
        <p className="auth-footnote">Your account and analysis count are stored in MongoDB. Passwords are securely hashed.</p>
      </div>
    </main>
  );
}

export default function App() {
  const fileRef = useRef(null);
  const [user, setUser] = useState(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [file, setFile] = useState(null);
  const [jobDescription, setJobDescription] = useState("");
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [verificationNotice, setVerificationNotice] = useState(null);
  const [resetToken, setResetToken] = useState("");
  const [initialAuthMode, setInitialAuthMode] = useState("login");
  const [themePreference, setThemePreference] = useState(() => {
    const saved = localStorage.getItem("resumeiq-theme");
    return ["system", "light", "dark"].includes(saved) ? saved : "system";
  });

  useEffect(() => {
    localStorage.setItem("resumeiq-theme", themePreference);
    const colorScheme = window.matchMedia("(prefers-color-scheme: dark)");
    const applyTheme = () => {
      document.documentElement.dataset.theme = themePreference === "system"
        ? colorScheme.matches ? "dark" : "light"
        : themePreference;
    };
    applyTheme();
    if (themePreference !== "system") return undefined;
    colorScheme.addEventListener("change", applyTheme);
    return () => colorScheme.removeEventListener("change", applyTheme);
  }, [themePreference]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const verifyToken = params.get("verifyToken");
    if (verifyToken) {
      window.location.replace(`${API}/auth/verify-email?token=${encodeURIComponent(verifyToken)}`);
      return;
    }

    const token = params.get("resetToken");
    if (token) {
      setResetToken(token);
      setInitialAuthMode("reset");
      window.history.replaceState({}, "", window.location.pathname);
      setAuthChecked(true);
      return;
    }

    const verified = params.get("verified");
    if (verified) {
      setVerificationNotice(verified === "success"
        ? { success: true, message: "Email verified. You can now sign in." }
        : { success: false, message: "This verification link is invalid or expired." });
      window.history.replaceState({}, "", window.location.pathname);
    }

    fetch(`${API}/auth/me`, { credentials: "include" })
      .then(async response => {
        const payload = await response.json();
        if (!response.ok) throw new Error(payload.message);
        setUser(payload.user);
      })
      .catch(() => setUser(null))
      .finally(() => setAuthChecked(true));
  }, []);

  function cycleTheme() {
    setThemePreference(current => {
      const themes = ["system", "light", "dark"];
      return themes[(themes.indexOf(current) + 1) % themes.length];
    });
  }

  async function logout() {
    try {
      const csrfToken = await getCsrfToken();
      const response = await fetch(`${API}/auth/logout`, {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrfToken }
      });
      const payload = await response.json();
      if (!response.ok) throw new Error(payload.message || "Could not sign out.");
      setUser(null);
      setFile(null);
      setResult(null);
      setError("");
    } catch (err) {
      setError(err.message || "Could not sign out. Please try again.");
    }
  }

  function chooseFile(nextFile) {
    setError("");
    setResult(null);
    if (!nextFile) return;
    if (!/\.(pdf|docx)$/i.test(nextFile.name)) return setError("Choose a PDF or DOCX file.");
    if (nextFile.size > 5 * 1024 * 1024) return setError("Maximum file size is 5 MB.");
    setFile(nextFile);
  }

  async function analyze() {
    if (!file) return setError("Please upload your resume first.");
    setLoading(true);
    setError("");
    setResult(null);
    try {
      const form = new FormData();
      form.append("resume", file);
      form.append("jobDescription", jobDescription);
      const csrfToken = await getCsrfToken();
      const response = await fetch(`${API}/resume/analyze`, {
        method: "POST",
        credentials: "include",
        headers: { "X-CSRF-Token": csrfToken },
        body: form
      });
      const payload = await response.json();
      if (response.status === 401) { logout(); throw new Error("Your session expired. Please sign in again."); }
      if (!response.ok) throw new Error(payload.message || "Analysis failed.");
      setResult(payload);
      setUser(payload.user);
    } catch (err) {
      setError(err.message || "Could not connect to the API. Is the backend running?");
    } finally {
      setLoading(false);
    }
  }

  if (!authChecked) return <div className="auth-loading"><LoaderCircle className="spin"/> Checking your session...</div>;
  if (!user) return <AuthScreen
    onAuthenticated={setUser}
    verificationNotice={verificationNotice}
    initialMode={initialAuthMode}
    resetToken={resetToken}
    themePreference={themePreference}
    onCycleTheme={cycleTheme}
  />;

  const data = result?.data;

  return (
    <div className="app-shell">
      <header className="topbar">
        <a className="brand" href="#"><span className="brand-icon"><Sparkles size={19}/></span>Resume<span>IQ</span></a>
        <div className="header-actions">
          <ThemeButton preference={themePreference} onCycle={cycleTheme}/>
          <div className="header-user">
            <span className="user-greeting"><UserRound size={15}/> {user.name}</span>
            <button className="logout-button" onClick={logout}><LogOut size={15}/> Sign out</button>
          </div>
        </div>
      </header>

      <main className="container">
        <section className="hero">
          <div className="eyebrow"><WandSparkles size={15}/> AI-POWERED RESUME REVIEW</div>
          <h1>Make your resume<br/><span>ready for the next opportunity.</span></h1>
          <p>Upload your resume, add a job description, and get practical feedback on ATS readiness, skills, grammar, and job fit.</p>
        </section>

        <section className="usage-card">
          <div className="usage-icon"><BarChart3 size={21}/></div>
          <div className="usage-copy"><span>Your resume analyses</span><strong>{user.resumeCount ?? 0}</strong></div>
          <div className="usage-note">Successful analyses on your account</div>
        </section>

        <section className="workspace">
          <div className="form-panel">
            <div className="section-heading"><div><span className="step">01</span><h2>Upload your resume</h2></div><span className="file-hint">PDF or DOCX · Max 5 MB</span></div>
            <input ref={fileRef} type="file" accept=".pdf,.docx,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document" hidden onChange={e => chooseFile(e.target.files?.[0])}/>
            <button className={`dropzone ${file ? "has-file" : ""}`} type="button" onClick={() => fileRef.current?.click()} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); chooseFile(e.dataTransfer.files?.[0]); }}>
              {file ? <FileText size={30}/> : <UploadCloud size={32}/>}
              <strong>{file ? file.name : "Drop your resume here or browse"}</strong>
              <span>{file ? `${(file.size / 1024).toFixed(0)} KB · Click to replace` : "Your document is processed for analysis and not stored."}</span>
            </button>
            {file && <button className="remove-file" onClick={() => { setFile(null); setResult(null); if (fileRef.current) fileRef.current.value = ""; }}><X size={14}/> Remove file</button>}

            <div className="section-heading jd-heading"><div><span className="step">02</span><h2>Job description <em>(optional)</em></h2></div></div>
            <textarea className="jd-input" value={jobDescription} onChange={e => setJobDescription(e.target.value)} maxLength={12000} placeholder="Paste the job description here to get a job match score, matched skills, and missing skills..."/>
            <div className="textarea-footer"><span>For best results, include the full job requirements.</span><span>{jobDescription.length}/12000</span></div>
            {error && <div className="error-message"><AlertCircle size={17}/>{error}</div>}
            <button className="analyze-button" onClick={analyze} disabled={loading || !file}>
              {loading ? <><LoaderCircle className="spin" size={18}/> Analyzing with Gemini...</> : <><Sparkles size={18}/> Analyze my resume</>}
            </button>
            <div className="privacy-note"><ShieldCheck size={15}/> Resume files are processed in memory, not saved.</div>
          </div>

          <aside className="side-panel">
            <div className="side-icon"><Target size={22}/></div><h3>What you'll receive</h3>
            <ul className="feature-list">
              {["ATS compatibility score","Job description match score","Matched and missing skills","Grammar and wording feedback","Actionable resume improvements"].map(item => <li key={item}><CheckCircle2 size={16}/>{item}</li>)}
            </ul>
            <div className="side-callout"><BriefcaseBusiness size={18}/><div><strong>Recruiter-minded feedback</strong><p>Suggestions are based on the resume text and job description you provide.</p></div></div>
          </aside>
        </section>

        {loading && <div className="loading-panel"><LoaderCircle className="spin" size={22}/><div><strong>Reviewing your resume</strong><p>Gemini is checking your resume. Your count updates after a successful analysis.</p></div></div>}

        {data && (
          <section className="results" id="results">
            <div className="results-title"><div><div className="eyebrow"><CheckCircle2 size={15}/> ANALYSIS COMPLETE</div><h2>Your resume report</h2><p>{result.fileName} · {result.extractedCharacters.toLocaleString()} extracted characters</p></div><span className="engine-pill">Google Gemini</span></div>
            <div className="score-grid">
              <Score value={data.atsScore} label="ATS readiness"/>
              {jobDescription.trim() && <Score value={data.jobMatchScore} label="Job match"/>}
              <div className="rating-card"><span className="rating-label">Overall rating</span><strong>{data.rating}</strong><p>{data.summary}</p></div>
            </div>
            <div className="results-grid">
              <ListPanel title="Matched skills" items={data.matchedSkills} tone="good" empty="No matching skills identified."/>
              <ListPanel title="Missing skills" items={data.missingSkills} tone="warn" empty="No specific missing skills identified."/>
              <ListPanel title="Strengths" items={data.strengths} tone="good"/>
              <ListPanel title="Areas to improve" items={data.weaknesses} tone="warn"/>
              <ListPanel title="Grammar and wording" items={data.grammarIssues} tone="warn" empty="No specific grammar issues identified."/>
              <ListPanel title="Suggested keywords" items={data.keywordSuggestions} tone="plain"/>
              <div className="panel full-panel"><h3>Recommended actions</h3><ol className="action-list">{data.improvements?.length ? data.improvements.map((item, i) => <li key={i}><b>{String(i + 1).padStart(2, "0")}</b>{item}</li>) : <li>No additional recommendations.</li>}</ol></div>
            </div>
            <section className="panel section-scores"><h3>Section breakdown</h3><div className="bars">{Object.entries(data.sectionScores || {}).map(([key, value]) => <div className="bar-row" key={key}><span>{key.replace(/([A-Z])/g, " $1").replace(/^./, s => s.toUpperCase())}</span><div className="bar-track"><div className="bar-fill" style={{ width: `${value}%` }}/></div><b>{value}</b></div>)}</div></section>
            <p className="disclaimer">AI-generated guidance only. Scores are estimates, not a guarantee of passing any employer's ATS. Verify suggestions and never add skills or experience you do not have.</p>
          </section>
        )}
        <footer>&copy; 2026 ResumeIQ · All rights reserved <a href="https://ramkumar.online" target="_blank" rel="noopener noreferrer" style={{ color: 'inherit', textDecoration: 'underline' }}>ramkumar.online</a></footer>
      </main>
    </div>
  );
}
