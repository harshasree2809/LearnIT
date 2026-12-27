# LearnTrack AI — Backend (Phases 1–10)

Simple Node.js + Express + MongoDB backend with:
- Separate collections: `admins`, `instructors`, `students`, `courses`, `materials`, `enrollments`
- **No Admin registration and no Admin seed in code** — insert Admin manually in MongoDB (`admins` collection) with a bcrypt-hashed password
- **Strict instructor approval gating**:
  - Register → `status: "pending"` (no token issued)
  - Login blocked while `pending` / `rejected` / `inactive`
  - Only `status: "active"` can log in
- **Course ownership & enrollment enforcement** on the backend
- **Assessments, AI Questions, Quiz Timer & Analytics**: On hold for later phases

## Main API Routes

- **Auth (`/api/auth`)**: `POST /instructor/register`, `POST /student/register`, `POST /login`, `GET /me`
- **Admin (`/api/admin`, Admin only)**: `GET /stats`, `GET /instructors`, `PATCH /instructors/:id/approve`, `PATCH /instructors/:id/status`, `GET /students`, `PATCH /students/:id/status`, `GET /courses`
- **Courses & Materials (`/api/courses`)**: `GET /instructors/active`, `GET /published`, `GET /enrolled/my`, `GET /my`, `POST /`, `GET /:id`, `PATCH /:id`, `DELETE /:id`, `POST /:id/enroll`, `GET /:id/students`, `GET /:id/materials`, `POST /:id/materials`, `DELETE /:id/materials/:materialId`

## Demo Accounts (after `npm run seed`)
- **Admin**: insert manually in MongoDB (`admins` collection)
- **Active Instructor**: `instructor@learntrack.ai` / `password123`
- **Pending Instructor** (login blocked until approved): `pending@learntrack.ai` / `password123`
- **Active Student**: `student@learntrack.ai` / `password123`
