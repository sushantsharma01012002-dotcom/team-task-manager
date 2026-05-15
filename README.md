# ⚡ TaskFlow — Team Task Manager

A full-stack web application for managing team projects, assigning tasks, and tracking progress with **role-based access control**.

## 🌐 Live Demo
> [Add your Railway URL here after deployment]

## ✨ Features

- **Authentication** — Signup/Login with JWT tokens (7-day expiry)
- **Role-Based Access** — Global roles (Admin/Member) + per-project roles
- **Project Management** — Create, update, delete projects; add/remove team members
- **Task Tracking** — Create tasks with status (To Do / In Progress / Done), priority (High/Medium/Low), assignee, due date
- **Dashboard** — Live stats: total projects, tasks, in-progress count, overdue alerts
- **Overdue Detection** — Tasks past due date are highlighted automatically
- **Responsive UI** — Works on desktop and mobile

## 🛠️ Tech Stack

| Layer | Technology |
|-------|-----------|
| Backend | Node.js + Express.js |
| Database | PostgreSQL |
| Auth | JWT (jsonwebtoken) + bcryptjs |
| Validation | express-validator |
| Frontend | HTML5 + CSS3 + Vanilla JavaScript |
| Deployment | Railway |

## 🔐 Role-Based Access Control

| Action | Admin | Member |
|--------|-------|--------|
| Create project | ✅ | ✅ |
| Update/Delete project | ✅ (project admin) | ❌ |
| Add/Remove members | ✅ (project admin) | ❌ |
| Create task | ✅ | ✅ (self-assigned) |
| Assign tasks to others | ✅ | ❌ |
| Update any task | ✅ | Own tasks only |
| Delete task | ✅ | ❌ |

## 📦 Local Setup

### Prerequisites
- Node.js 18+
- PostgreSQL 14+

### 1. Clone & Install
```bash
git clone <your-repo-url>
cd team-task-manager/backend
npm install
```

### 2. Configure Environment
```bash
cp .env.example .env
# Edit .env with your PostgreSQL credentials
```

`.env` file:
```
DATABASE_URL=postgresql://postgres:password@localhost:5432/taskmanager
JWT_SECRET=your-super-secret-key
NODE_ENV=development
PORT=3000
```

### 3. Run
```bash
npm run dev
# OR
npm start
```

Visit `http://localhost:3000`

## 🚀 Deploy to Railway

### Step 1 — Push to GitHub
```bash
git init
git add .
git commit -m "Initial commit"
git remote add origin <your-github-repo-url>
git push -u origin main
```

### Step 2 — Create Railway Project
1. Go to [railway.app](https://railway.app) → **New Project**
2. Click **Deploy from GitHub repo** → select your repo
3. Add a **PostgreSQL** service: click **+ New** → **Database** → **PostgreSQL**

### Step 3 — Set Environment Variables
In Railway dashboard → your app service → **Variables**:
```
DATABASE_URL  = (auto-filled from Postgres service via ${{Postgres.DATABASE_URL}})
JWT_SECRET    = some-long-random-secret-string-here
NODE_ENV      = production
PORT          = 3000
```

### Step 4 — Configure Start Command
Railway auto-detects `npm start` from root `package.json`.

**Root start command:** `node backend/server.js`

### Step 5 — Deploy!
Railway will build and deploy automatically. The DB schema is auto-created on first boot.

## 📡 API Reference

### Auth
| Method | Endpoint | Body | Auth |
|--------|----------|------|------|
| POST | `/api/auth/signup` | `{name, email, password, role}` | ❌ |
| POST | `/api/auth/login` | `{email, password}` | ❌ |
| GET | `/api/auth/me` | — | ✅ |

### Projects
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/projects` | List my projects | ✅ |
| POST | `/api/projects` | Create project | ✅ |
| GET | `/api/projects/:id` | Project details + members | ✅ |
| PUT | `/api/projects/:id` | Update project | ✅ Admin |
| DELETE | `/api/projects/:id` | Delete project | ✅ Admin |
| POST | `/api/projects/:id/members` | Add member | ✅ Admin |
| DELETE | `/api/projects/:id/members/:uid` | Remove member | ✅ Admin |
| GET | `/api/projects/:id/tasks` | List project tasks | ✅ |

### Tasks
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| POST | `/api/tasks` | Create task | ✅ |
| PUT | `/api/tasks/:id` | Update task | ✅ |
| DELETE | `/api/tasks/:id` | Delete task | ✅ Admin |

### Dashboard
| Method | Endpoint | Description | Auth |
|--------|----------|-------------|------|
| GET | `/api/dashboard` | Stats + overdue + recent | ✅ |

## 🗃️ Database Schema

```sql
users            → id, name, email, password_hash, role
projects         → id, name, description, owner_id
project_members  → project_id, user_id, role  [composite unique]
tasks            → id, title, description, project_id, assigned_to,
                   created_by, status, priority, due_date
```

## 📁 Project Structure

```
team-task-manager/
├── backend/
│   ├── server.js              # Express app entry point
│   ├── package.json
│   ├── .env.example
│   ├── controllers/
│   │   └── db.js              # PostgreSQL pool + schema init
│   ├── middleware/
│   │   └── auth.js            # JWT middleware + role guard
│   └── routes/
│       ├── auth.js            # Signup, login, me
│       ├── projects.js        # CRUD + members
│       ├── tasks.js           # CRUD with RBAC
│       ├── users.js           # User listing
│       └── dashboard.js       # Aggregate stats
├── frontend/
│   ├── index.html             # Single-page app
│   ├── style.css              # Full custom CSS design system
│   └── app.js                 # All frontend logic
├── package.json               # Root (for Railway)
├── .gitignore
└── README.md
```

## 👤 Author
Built with ⚡ for the Team Task Manager assignment.
