```markdown
# PulseWatch(Title)
#Descrption
PulseWatch is a full-stack MERN endpoint health monitoring and incident management web application built for the Frigga Cloud Labs Software Developer Intern technical assessment. It lets you register HTTP/HTTPS endpoints, run manual or scheduled health checks, inspect latency logs, and track/resolve downtime incidents.

- **GitHub Repository:** https://github.com/Pra-2815/pulsewatch
- **Demo Videos (Google Drive):** [Watch Demo Videos](https://drive.google.com/drive/folders/1YXx-WEn2vbGlQiPA0BUEuIiVfCoqynME?usp=sharing)

---

## Features and Functionality

- **Endpoint CRUD:** Add, view, pause/resume, and delete monitored HTTP/HTTPS endpoints with configurable check intervals (default `60s`).
- **Manual Health Checks:** Click **Check Now** on any endpoint to trigger an immediate HTTP check and record response latency.
- **Automated Background Scheduling:** A Node.js scheduler (`server/services/scheduler.js`) continuously evaluates `Active` endpoints on their configured interval while skipping `Paused` ones.
- **Health Check Logs:** View timestamped check history per endpoint, including status (`UP`/`DOWN`), HTTP status code, and latency bar.
- **Downtime Alerting & Incident Management:** Failed checks automatically log a `DOWN` alert and create an `OPEN` incident card, which can be closed using the **Resolve** button.
- **Deployment-Ready Configuration:** Uses `VITE_API_BASE` on the frontend and `CLIENT_ORIGIN` CORS settings on the backend so local and hosted environments work without editing source code.

---

## Technologies Used

- **Frontend:** React, Vite
- **Backend:** Node.js, Express
- **Database:** MongoDB Atlas (Mongoose)
- **Tools & Workflow:** Visual Studio Code, Code0 VS Code Extension (`frigga.code0`), PowerShell, Git & GitHub

---

## Application Architecture

```text
pulsewatch/
├── client/                  # React + Vite frontend (http://localhost:5173)
├── server/                  # Express API + background scheduler (http://localhost:5000)
│   ├── services/
│   │   └── scheduler.js     # Interval-based health check scheduler
│   └── .env.example         # Environment variable template
├── screenshots/             # UI screenshots for documentation
├── .gitignore
└── README.md
```

**Request & Monitoring Flow:**
1. The **React + Vite** client communicates with the **Express** REST API (`/api/endpoints`, `/api/incidents`, `/api/endpoints/:id/logs`) via `VITE_API_BASE`.
2. **Express** validates requests and persists endpoints, health check logs, and incidents in **MongoDB Atlas**.
3. The background **scheduler** (`server/services/scheduler.js`) periodically checks active endpoints, records latency/status logs, and creates `OPEN` incidents when checks fail.

---

## Setup and Installation

### Prerequisites
- Node.js (v18 or higher)
- MongoDB Atlas connection string (`MONGO_URI`)

### 1. Clone the Repository
```bash
git clone [https://github.com/Pra-2815/pulsewatch.git](https://github.com/Pra-2815/pulsewatch.git)
cd pulsewatch
```

### 2. Configure Environment Variables
Create `server/.env` (based on `server/.env.example`):
```env
MONGO_URI=your_mongodb_atlas_connection_string
PORT=5000
CLIENT_ORIGIN=http://localhost:5173
```

Create `client/.env`:
```env
VITE_API_BASE=http://localhost:5000/api
```

### 3. Install Dependencies
```bash
cd server && npm install
cd ../client && npm install
```

---

## Running the Application

Open two terminals:

**Terminal 1 — Backend:**
```bash
cd server
npm run dev
```

**Terminal 2 — Frontend:**
```bash
cd client
npm run dev
```

Open `http://localhost:5173` in your browser.

---

## Screenshots & Demonstration

- **Demo Videos (Google Drive):** [Watch Demo Videos](https://drive.google.com/drive/folders/1YXx-WEn2vbGlQiPA0BUEuIiVfCoqynME?usp=sharing)
  - `executionof_front ned_backend.mp4` — Full frontend & backend execution (`UP` checks, logs, and scheduling)
  - `down-alert.mp4` — Downtime detection (`DOWN` check) and incident resolution

### Dashboard Overview (`UP` Endpoints & Schedules)
<img width="956" height="468" alt="dashboard" src="https://github.com/user-attachments/assets/69f02706-15b2-4a6a-9b40-06a740e8c66c" />


### Health Check Logs & Incidents
<img width="949" height="455" alt="logs-incident" src="https://github.com/user-attachments/assets/fb57307f-a204-4436-9767-1c3869653feb" />


### Downtime Alert & Open Incident (`DOWN` Test)
<img width="944" height="395" alt="down-alert" src="https://github.com/user-attachments/assets/1d4d827f-2e47-469e-a9ff-a1fbfafc7ef6" />


---

## AI Development Experience (Code0)

I used the **Code0 VS Code extension (`frigga.code0`)** during development to assist with structuring code, debugging runtime issues, and checking deployment configuration, while independently reviewing and testing every change locally in PowerShell, MongoDB Atlas, and browser DevTools.

### Specific Tasks Where I Used Code0

1. **Automated Interval Scheduler (`server/services/scheduler.js`)**
   - *How I used Code0:* Helped structure the background scheduler so active endpoints are checked on their configured intervals while paused endpoints are skipped.
   - *How I verified it:* Ran the backend past a 60s window and confirmed new timestamped rows appeared in **Health Check Logs** without clicking **Check Now**.

2. **Downtime Detection & Incident Logging**
   - *How I used Code0:* Assisted in handling failed HTTP checks cleanly so unreachable or `500` responses log a `DOWN` status and create an `OPEN` incident instead of crashing the server.
   - *How I verified it:* Tested with `https://httpbin.org/status/500`, confirmed the red `DOWN` badge and `OPEN` incident card appeared, and verified the **Resolve** button updated the status.

3. **Port Conflict (`EADDRINUSE`) Debugging**
   - *How I used Code0:* Helped diagnose why `npm run dev` failed on port `5000` after restarts.
   - *How I verified it:* Stopped stale `node.exe` processes in PowerShell, restarted both `server` and `client`, and confirmed clean startup with MongoDB Atlas connected.

4. **CORS & Environment Variable Configuration**
   - *How I used Code0:* Helped replace hardcoded local URLs with `VITE_API_BASE` on the frontend and `CLIENT_ORIGIN` CORS settings on the backend.
   - *How I verified it:* Checked the DevTools Network and Console tabs to verify zero CORS errors against `http://localhost:5000`.
```
