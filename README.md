# 🎓 LearnIT — Student Learning and Performance Analytics Platform

> 🚀 **DIGIT IT Internship Recruitment — Technical Assignment (December 2026)**

**LearnIT** is a full-stack MERN learning platform where **Admins** manage users and approve instructors, **Instructors** create courses and AI-powered quizzes with human review, and **Students** learn, attempt timed quizzes, track topic-wise scores, get personalized study tips, and earn printable completion certificates.

---

## 🔗 Live Links

- 🌐 **Live Web App:** https://learn-it-ruby.vercel.app/
- ⚙️ **Backend API:** https://learnit-backend-hy7s.onrender.com
- 💻 **GitHub Repository:** https://github.com/harshasree2809/LearnIT

> ✨ Both the live app and **Gemini AI** work directly online — evaluators do not need to install anything or enter their own API keys. Test login credentials for all three roles (**Admin**, **Instructor**, and **Student**) and the demonstration video link are provided in the submission email.

---

## 🛠️ Tech Stack

| Part | Technology |
| :--- | :--- |
| 🎨 **Frontend** | React 19, Vite 6, React Router 7, Axios, Responsive CSS (Hosted on **Vercel**) |
| ⚙️ **Backend** | Node.js, Express.js 4, Nodemon (Hosted on **Render**) |
| 🍃 **Database** | MongoDB Atlas + Mongoose 8 (16 collections) |
| 🔐 **Auth & Security** | JWT (`jsonwebtoken`), `bcryptjs`, Role-Based Middleware |
| 🤖 **AI Integration** | Google Gemini API (server-side only) |
| ☁️ **Profile Photos** | Cloudinary + Multer (5 MB limit) |

---

## 👥 Key Features by Role

- 🛡️ **Admin:** View platform stats, approve or reject pending instructors, activate/deactivate users, view all courses, monitor Live Sessions, and chat with users.
- 👩‍🏫 **Instructor:** Register with professional details (waits for Admin approval), create and publish courses, add ordered topics with text notes / YouTube videos / PDF links, build **Topic Quizzes**, **General Quizzes** (custom mixed topics), and **Final Assessments**, generate MCQs with **Gemini AI**, review/edit/approve/reject/bulk-approve questions, view class analytics, export **CSV** reports, host Live Sessions, get enrollment alerts, and chat.
- 🎓 **Student:** Register and log in directly, search and filter published courses, enroll, mark topics as read, attempt timed quizzes, view **My Enrolled Courses** and **Completed Courses**, check topic-wise scores with course badges and filters, read encouraging AI tips, download/print **Completion Certificates**, join Live Sessions, browse the ranked Instructors Directory, edit profile, and chat.

---

## 📁 Project Structure

```text
LearnIT/
├── backend/
│   ├── config/        # db.js, gemini.js, cloudinary.js
│   ├── controllers/   # Business logic for each module
│   ├── middleware/    # JWT auth, active check, role guard, file upload
│   ├── models/        # 16 Mongoose schemas
│   ├── routes/        # Express API routes
│   ├── utils/         # retakeRules.js (cooldown & mastery rules)
│   ├── .env.example   # Example env file (no real secrets)
│   └── server.js      # Express server entry point
│
└── frontend/
    ├── public/        # favicon.svg, avatars/, mascots/
    ├── src/
    │   ├── components/# Navbar, Footer, ProtectedRoute, Certificate, ConfirmModal, Mascot
    │   ├── pages/     # Dashboards, Courses, Quizzes, Live Sessions, Messages, Profile
    │   ├── App.jsx    # Routes & role guards
    │   └── index.css  # Responsive styling
    └── vercel.json    # SPA rewrite rule (fixes 404 on refresh)
```

---

## 💻 Local Installation & Execution

### 📌 Prerequisites
- **Node.js** v18+ and **npm**
- **MongoDB** (Atlas or local)
- **Google Gemini API key** *(only for AI generation locally)*
- **Cloudinary account** *(optional — only for uploading custom profile photos)*

### 1️⃣ Clone the Repository
```bash
git clone https://github.com/harshasree2809/LearnIT.git
cd LearnIT
```

### 2️⃣ Install & Run Backend
```bash
cd backend
npm install
```

Create a `.env` file inside `backend/` (copy from `backend/.env.example`):
```env
PORT=5000
MONGO_URI=mongodb+srv://<username>:<password>@<cluster>.mongodb.net/learntrack_ai?retryWrites=true&w=majority
JWT_SECRET=your_long_random_secret_here
CLIENT_URL=http://localhost:5173
CLOUDINARY_CLOUD_NAME=your_cloud_name
CLOUDINARY_API_KEY=your_api_key
CLOUDINARY_API_SECRET=your_api_secret
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-4-hydrogen
```

Start the backend:
```bash
# Development (auto-restart with nodemon)
npm run dev

# Production
npm start
```
Runs at **`http://localhost:5000`**.

### 3️⃣ Install & Run Frontend
Open a second terminal:
```bash
cd frontend
npm install
```

*(Optional)* Create `frontend/.env` if your backend URL is different:
```env
VITE_API_URL=http://localhost:5000
```

Start the frontend:
```bash
npm run dev
```
Open **`http://localhost:5173`** in your browser.

### 4️⃣ Production Build (Frontend)
```bash
cd frontend
npm run build
npm run preview
```

---

## ⚡ Features & Business Logic

### 🔒 Mandatory Requirements (Enforced on Backend)
1. 🔐 **Authentication & Role-Based Access** — Passwords are hashed with `bcryptjs`, login returns a JWT, and `protect` / `requireActive` / `authorize` middlewares enforce permissions for Admin, Instructor, and Student. Admin accounts are added directly in MongoDB (no public signup). Duplicate emails are blocked across all three roles.
2. ✅ **Instructor Approval Workflow** — New instructors start as `pending` and cannot manage courses or quizzes until Admin approves them (`active`). Students register and log in immediately.
3. 📚 **Course & Material Management** — Instructors manage only their own courses with ordered topics and materials (`text` notes, YouTube `video` links, `pdf` links, external `link` resources). Students only see `published` courses.
4. 🚪 **Enrolled-Only Access** — Backend checks enrollment before allowing students to view materials, mark topics read, or attempt quizzes.
5. 🤖 **AI Questions with Human Review** — Google Gemini AI generates MCQs (up to 50 per request) from topics, difficulty, text notes, or custom matter — always saved as `pending`. Instructors must review, edit, approve, or reject questions before publishing. Students only see `approved` questions.
6. ⏱️ **Persistent Timer & Exam Integrity** — Backend saves `startedAt` and `expiresAt` in MongoDB so timers survive browser refreshes, and answers auto-save on click. At `00:00`, quizzes auto-submit; late clicks and duplicate submissions are blocked on the backend.
7. 🙈 **Hidden Correct Answers & Auto-Grading** — `correctAnswer` is removed before sending questions to students. Grading runs strictly on the server and saves real `Result` records in MongoDB.
8. 📊 **Real Analytics & Weak-Topic Recommendations** — Dashboards calculate all stats and topic averages from actual MongoDB records. If a topic score is **below 50%**, backend logic generates a relevant study recommendation pointing to that topic's materials (Gemini only polishes the encouraging message, with a safe fallback template).
9. 🔎 **Search, Filtering & Reporting** — Search courses and contacts; filter by category, level, status, question review state, and course inside Student Analytics; export real **CSV** reports from both Student and Instructor analytics.

### 🌟 Additional Features
- 🎯 **Smart Retake & Mastery Rules:** `<50%` adds a 10-hour review cooldown; `50–79%` allows anytime retake; `80%+` marks the topic mastered.
- 🔓 **Final Assessment Gate:** Unlocks only after completing all published topics **and** passing all topic quizzes. Failing resets both topics and topic quizzes for a fresh round.
- 🧩 **General Quiz:** Optional practice quizzes where instructors type custom mixed topics or extra matter for AI generation (does not block the Final Assessment).
- 🏆 **Completed Courses & Printable Certificates:** Passing a Final Assessment moves the course to **Completed Courses** with a printable certificate (`window.print()`) and topic review access anytime.
- 💬 **Live Sessions & In-App Chat:** Instructors share YouTube Live / Meet / Zoom links, and Admin, Instructors, and Students can chat inside the app.
- 🔔 **Enrollment Notifications:** Instructors receive alerts whenever a student enrolls in their course.
- 🥇 **Ranked Instructors Directory:** Lists approved instructors ranked by total student enrollments alongside their published courses.
- 🧑 **Editable Profile & Cloudinary Photos:** Users can update profile details and upload photos to Cloudinary or pick built-in avatars.
- 🎨 **Custom Modals & Responsive UI:** Styled in-app confirmation modals (no browser alert popups), custom **LearnIT** favicon, 3D learning mascots, and mobile-friendly layouts.

---

## ✅ Requirement Completion Checklist

- [x] User authentication & role-based access (`Admin`, `Instructor`, `Student`)
- [x] Instructor approval workflow & platform management
- [x] Course, topic & learning material management
- [x] AI-generated questions based on topics, difficulty, notes, or custom General Quiz matter
- [x] Instructor review, edit, approve, reject & bulk-approve queue
- [x] Timed MCQ assessments with configurable duration & passing marks
- [x] Persistent server-side timer surviving page refresh + auto-save & auto-submit
- [x] Duplicate submission prevention & hidden correct answers before submission
- [x] Automatic grading & real MongoDB result storage
- [x] Student & instructor dashboards, topic-wise analytics & `<50%` personalized recommendations
- [x] Search, filtering & **CSV report export**
- [x] Responsive web design (desktop, tablet & mobile)
- [x] Demo dataset across all three roles

---
---

## AI Usage Declaration

1. **Product AI Integration (Runtime):** Uses **Google Gemini API** inside `backend/config/gemini.js` to:
   - Generate MCQ drafts from topic details, difficulty, stored text notes/descriptions, or General Quiz custom matter (saved as `pending` for instructor approval).
   - Polish short, encouraging personalized recommendations **after** deterministic backend logic classifies the score tier (with a built-in fallback message if AI is unavailable).
2. **Development Assistance:** AI tools were used as a learning and productivity aid for structuring code, styling UI components, and debugging. All logic, security checks, and deployment steps were reviewed and tested for individual explanation.

---

## Assumptions & Known Limitations

- **No Public Admin Registration:** Admin accounts are added directly in MongoDB for security.
- **Media Storage:** PDFs and YouTube videos are stored as lightweight URLs instead of large binary files inside MongoDB; profile photos are uploaded to **Cloudinary**.
- **AI Input Scope:** Gemini reads stored topic descriptions, text notes (`contentText`), material titles/descriptions, and custom General Quiz matter. It does **not** automatically transcribe YouTube videos or scrape external PDFs/webpages.
- **In-App Chat Sync:** Uses clean polling rather than WebSockets to keep deployment simple on free-tier hosting.
- **Email Alerts:** SMTP/password-reset emails are not implemented; enrollment notifications live inside the app.
- **Free-Tier Hosting:** First request on Render free tier may occasionally take 20–50 seconds if idle without keep-alive pings.

---
