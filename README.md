# AI Resume Validator — Gemini Edition

A full-stack resume review app powered by Google Gemini.

## Features
- ATS-readiness score (AI estimate)
- Job-description match score
- Matched and missing skills
- Grammar and wording feedback
- Resume strengths and weaknesses
- Keyword suggestions and prioritized improvements
- Section-by-section scores
- PDF and DOCX upload (maximum 5 MB)
- Account registration/login with HttpOnly cookie sessions and MongoDB-backed successful-analysis count
- CSRF protection, email verification, password reset, and account deletion
- System-aware light/dark themes and a self-serve email password-reset flow

## Project structure

```text
ai-resume-validator-gemini/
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
└── README.md
```

## Requirements
- Node.js 20 LTS or newer
- MongoDB Atlas database (or a local MongoDB instance)
- Google Gemini API key

## 1. Configure and start the backend

Open a terminal in the project folder:

```bash
cd backend
```

Copy `backend/.env.example` to `backend/.env` and set these values (Resend is used for verification and password reset emails; verify your sending domain in Resend):

```env
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-2.5-flash
MONGO_URI=your_mongodb_connection_string
JWT_SECRET=replace_with_a_random_secret_at_least_32_characters
JWT_EXPIRES_IN=1d
FRONTEND_URL=http://localhost:5173
COOKIE_SAME_SITE=lax
RESEND_API_KEY=re_your_resend_api_key
MAIL_FROM=ResumeIQ <no-reply@your-verified-domain.com>
```

Install dependencies and start the API:

```bash
npm install
npm run dev
```

The API should be available at `http://localhost:5000`. Check `http://localhost:5000/api/health`.

## 2. Configure and start the frontend

Open a second terminal from the project root:

```bash
cd client
npm install
npm run dev
```

Open the Vite URL shown in the terminal (normally `http://localhost:5173`).

The Vite development server proxies `/api` requests to `http://localhost:5000`.

### Render deployment

Configure these environment variables in Render and redeploy both services:

- Backend: set `CLIENT_ORIGIN` to the exact frontend origin (no trailing slash), `FRONTEND_URL` to that same frontend URL, and set `RESEND_API_KEY` plus `MAIL_FROM` to a sender address on a domain verified in Resend. Production session and CSRF cookies use `SameSite=None; Secure` automatically for the cross-origin frontend.
- Frontend: `VITE_API_URL=https://ai-resume-validator.onrender.com` (the client adds `/api` automatically; including `/api` also works).

The backend allows only the configured frontend origins. The frontend sends credentialed requests so the browser can use the backend session and CSRF cookies.

## 3. First use

1. Register an account in the app.
2. Verify your email using the link sent to your inbox.
3. Sign in.
4. Upload a text-based PDF or DOCX resume (up to 5 MB).
5. Optionally paste the target job description.
6. Select **Analyze my resume**.
7. Review the ATS estimate, job match, skills, grammar feedback, and improvement actions.

## API reference

| Method | Endpoint | Authentication | Purpose |
|---|---|---|---|
| GET | `/api/health` | No | Backend/database/Gemini status |
| POST | `/api/auth/register` | No | Create an account |
| POST | `/api/auth/login` | No | Sign in |
| GET | `/api/auth/csrf` | No | Obtain CSRF token cookie |
| POST | `/api/auth/register` | CSRF token | Create account, then send verification email; response reports delivery status |
| GET | `/api/auth/verify-email` | Email token | Verify email address |
| POST | `/api/auth/resend-verification` | CSRF token | Resend verification email |
| POST | `/api/auth/login` | CSRF token | Sign in and set HttpOnly session cookie |
| GET | `/api/auth/me` | Session cookie | Current verified account |
| POST | `/api/auth/forgot-password` | CSRF token | Send password reset link |
| POST | `/api/auth/reset-password` | CSRF token | Set a new password |
| POST | `/api/auth/logout` | CSRF token | Clear session cookie |
| DELETE | `/api/auth/account` | Session + CSRF | Delete account after password confirmation |
| POST | `/api/resume/analyze` | Session + CSRF | Extract and analyze a PDF/DOCX resume |

For `/api/resume/analyze`, send multipart form data with:
- `resume`: PDF or DOCX file
- `jobDescription`: optional job description text

## Security

See [SECURITY.md](./SECURITY.md) for the included HttpOnly cookie sessions, CSRF protection, email verification, password reset, account deletion, SMTP setup, and production deployment checklist. Registration passwords must be at least 10 characters and include uppercase, lowercase, and a number.

## Notes and limitations
- Resume content is extracted in memory and is not saved as an uploaded file. The app stores the account's successful analysis count, not resume history.
- Scanned/image-only PDFs need OCR; this starter supports text-based PDFs.
- ATS and job-match scores are AI-generated estimates, not actual employer ATS results or hiring predictions.
- Do not add skills or experience you do not genuinely have.
- This is a runnable security-hardened starter, not a fully audited production service. Before public launch, complete a security review, add a strict Content Security Policy, monitoring, backups, and a documented privacy/retention policy.
- Never commit `.env` or expose your Gemini API key in frontend code.
