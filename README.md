<div align="center">

# ✨ ResumeIQ — AI Resume Validator

**Make your resume ready for the next opportunity.**

An AI-powered resume review application built with **React, Node.js, MongoDB, and Google Gemini**. Upload a PDF or DOCX resume, optionally add a job description, and receive practical feedback on ATS readiness, skills, grammar, and job fit.

[![Live Demo](https://img.shields.io/badge/Live%20Demo-Open%20App-159B89?style=for-the-badge)](https://ai-resume-validator-1.onrender.com/)
[![GitHub](https://img.shields.io/badge/GitHub-Source%20Code-181717?style=for-the-badge&logo=github)](https://github.com/ramkumarkalimuthu/AI-Resume-Validator)
[![Powered by Gemini](https://img.shields.io/badge/AI-Google%20Gemini-4285F4?style=for-the-badge&logo=googlegemini)](https://ai.google.dev/)

</div>

---

## 📸 Screenshots

### Desktop experience

<div align="center">
  <img src="assets/screenshots/laptopshot.webp" alt="ResumeIQ desktop dashboard and resume analysis report" width="90%">
</div>

### Mobile experience

<div align="center">
  <img src="assets/screenshots/mobileshot.webp" alt="ResumeIQ responsive mobile dashboard" width="32%">
</div>

### Authentication

<table>
  <tr>
    <td align="center" width="50%">
      <strong>Create account</strong><br><br>
      <img src="assets/screenshots/signup.webp" alt="ResumeIQ registration page" width="100%">
    </td>
    <td align="center" width="50%">
      <strong>Sign in</strong><br><br>
      <img src="assets/screenshots/login.webp" alt="ResumeIQ login page" width="100%">
    </td>
  </tr>
</table>

---

## 🚀 Features

- **AI-powered resume review** using the Google Gemini API.
- **ATS-readiness score** — an AI-generated estimate of resume compatibility.
- **Job description match score** when a target job description is provided.
- **Matched and missing skills** to help identify relevant skill gaps.
- **Grammar and wording feedback** with practical correction suggestions.
- **Resume strengths and areas to improve**.
- **Suggested keywords** and prioritized improvement actions.
- **Section-by-section scores** for areas such as contact information, summary, skills, experience, education, projects, and formatting.
- **PDF and DOCX upload** with a maximum file size of 5 MB.
- **Account registration and login** with secure session cookies.
- **Email verification and password reset**.
- **CSRF protection** and account deletion.
- **Responsive interface** for desktop and mobile devices.
- **System-aware light/dark theme**.

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React 18, Vite, Tailwind CSS, Lucide React |
| Backend | Node.js, Express.js |
| AI | Google Gemini API — `gemini-2.5-flash` by default |
| Database | MongoDB, Mongoose |
| Authentication | JSON Web Tokens, HttpOnly cookies, bcryptjs |
| Resume parsing | `pdf-parse`, `mammoth` |
| Security | Helmet, CORS allowlist, rate limiting, CSRF protection |
| Email | Resend API |
| Deployment | Render |

## 🏗️ Project Structure

```text
AI-Resume-Validator/
├── backend/
│   ├── middleware/
│   ├── models/
│   ├── routes/
│   ├── services/
│   ├── .env.example
│   ├── package.json
│   └── server.js
├── client/
│   ├── src/
│   ├── package.json
│   ├── vite.config.js
│   └── ...
├── assets/
│   └── screenshots/
├── README.md
└── SECURITY.md
```

## ⚙️ Getting Started

### Prerequisites

Install or prepare:

- Node.js 20 LTS or newer
- npm
- MongoDB Atlas database or a local MongoDB instance
- Google Gemini API key
- Resend API key and a verified sender domain for production email delivery

### 1. Clone the repository

```bash
git clone https://github.com/ramkumarkalimuthu/AI-Resume-Validator.git
cd AI-Resume-Validator
```

### 2. Configure the backend

```bash
cd backend
npm install
```

Copy `backend/.env.example` to `backend/.env` and configure the values:

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
FRONTEND_URL=http://localhost:5173

GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash

MONGO_URI=your_mongodb_connection_string

JWT_SECRET=replace_with_a_random_secret_at_least_32_characters
JWT_EXPIRES_IN=1d

COOKIE_SAME_SITE=lax

RESEND_API_KEY=re_your_resend_api_key
MAIL_FROM=ResumeIQ <no-reply@your-verified-domain.com>
```

Generate a strong, private JWT secret. Never commit your `.env` file or expose API keys in frontend code.

Start the backend:

```bash
npm run dev
```

The backend should run at:

```text
http://localhost:5000
```

Health check:

```text
http://localhost:5000/api/health
```

### 3. Configure the frontend

Open a second terminal from the project root:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in your terminal, normally:

```text
http://localhost:5173
```

The local Vite development server proxies `/api` requests to the backend at `http://localhost:5000`.

## ☁️ Render Deployment

For the deployed application, configure the environment variables in the Render dashboard.

**Backend service**
- Set `CLIENT_ORIGIN` to the exact deployed frontend origin.
- Set `FRONTEND_URL` to the deployed frontend URL.
- Configure `GEMINI_API_KEY`, `GEMINI_MODEL`, `MONGO_URI`, and a strong `JWT_SECRET`.
- Configure `RESEND_API_KEY` and `MAIL_FROM` using a sender address on a domain verified in Resend.
- Use HTTPS for the deployed services. The production cross-origin session and CSRF cookies are configured for `SameSite=None; Secure`.

**Frontend service**
- Set `VITE_API_URL` to the backend service URL. The frontend adds `/api` automatically; including `/api` in the value is also supported.

After changing environment variables, redeploy the relevant services.

> Use the exact frontend origin in the backend CORS configuration. Do not add a trailing slash unless the application configuration specifically expects one.

## 🧪 How to Use

1. Open the [live application](https://ai-resume-validator-1.onrender.com/).
2. Create an account.
3. Verify your email using the link sent to your inbox.
4. Sign in.
5. Upload a text-based PDF or DOCX resume (up to 5 MB).
6. Optionally paste the job description for the role you are targeting.
7. Click **Analyze my resume**.
8. Review the ATS estimate, job match, skills, grammar feedback, keywords, and recommended actions.

## 🔌 API Reference

| Method | Endpoint | Purpose |
|---|---|---|
| `GET` | `/api/health` | Backend health check |
| `GET` | `/api/auth/csrf` | Obtain CSRF token cookie |
| `POST` | `/api/auth/register` | Register an account |
| `GET` | `/api/auth/verify-email` | Verify email address |
| `POST` | `/api/auth/resend-verification` | Resend verification email |
| `POST` | `/api/auth/login` | Sign in |
| `GET` | `/api/auth/me` | Get current account |
| `POST` | `/api/auth/forgot-password` | Request password reset |
| `POST` | `/api/auth/reset-password` | Reset password |
| `POST` | `/api/auth/logout` | Sign out |
| `DELETE` | `/api/auth/account` | Delete account |
| `POST` | `/api/resume/analyze` | Analyze a resume |

For `/api/resume/analyze`, send `multipart/form-data` with:

- `resume` — PDF or DOCX file.
- `jobDescription` — optional job description text.

Protected state-changing requests require the session and CSRF protections described in the project.

## 🔐 Security

Security measures included in the project:

- Password hashing with bcryptjs.
- JWT session stored in an HttpOnly cookie.
- CSRF token validation for protected state-changing requests.
- Email verification.
- One-time password-reset flow.
- Session revocation after password reset.
- Account deletion with password confirmation.
- Helmet security headers, configured CORS, and rate limiting.
- Upload size and file-type checks.

See [`SECURITY.md`](SECURITY.md) for configuration and the production security checklist.

## ⚠️ Notes and Limitations

- ATS and job-match scores are **AI-generated estimates**. They are not actual employer ATS results and do not guarantee an interview or job offer.
- Resume content is extracted in memory and is not saved as an uploaded file. The app stores the account's successful analysis count, not resume history.
- Scanned or image-only PDFs require OCR; OCR is not included.
- Do not add skills, qualifications, or experience that you do not genuinely have.
- This project has not undergone an independent security audit. Before a public production launch, perform a security review and add monitoring, backups, a strict Content Security Policy, and a documented privacy/retention policy.

## 🛣️ Future Improvements

Potential enhancements for future versions:

- Resume history and downloadable reports.
- OCR support for scanned resumes.
- Multiple resume templates and formatting checks.
- Export improved resume content.
- More detailed job-role-specific recommendations.

## 🤝 Contributing

Contributions, ideas, and bug reports are welcome.

1. Fork the repository.
2. Create a feature branch: `git checkout -b feature/your-feature`.
3. Commit your changes: `git commit -m "Add your feature"`.
4. Push the branch: `git push origin feature/your-feature`.
5. Open a Pull Request.

## 📄 License

No license is specified in this repository yet. Add a `LICENSE` file before distributing or reusing the project under specific license terms.

## 👨‍💻 Author

**Ram Kumar**

- GitHub: [@ramkumarkalimuthu](https://github.com/ramkumarkalimuthu)
- Project: [AI Resume Validator](https://github.com/ramkumarkalimuthu/AI-Resume-Validator)
- Live Demo: [ResumeIQ](https://ai-resume-validator-1.onrender.com/)

---

<div align="center">

**If you find this project useful, consider giving the repository a ⭐**

Made with ❤️ using React, Node.js, MongoDB, and Google Gemini.

</div>
