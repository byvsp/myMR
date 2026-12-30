# Lumetaro — Monthly Return Digital Form

Lumetaro is a mobile-first Progressive Web App for creating, editing, storing, and printing Tamil Nadu Monthly Return (MR) forms. It is built for school staff and provides an offline-ready draft workflow, Google Drive storage, and Firebase-backed profiles.

**Live app:** https://byvsp.github.io/myMR/

## Features

- Three-step MR form wizard for general details, pay and service information, and student attendance
- Tamil and Romanized typing support, including a Tamil virtual keyboard
- Automatic totals and next-month rollover
- IndexedDB-backed local drafts and profile caching
- Google Sign-In with Firebase Authentication
- Save and edit PDF/JSON copies in a personal Google Drive folder
- Print-ready PDF output formatted for four Legal-size pages
- Teacher and school profile management
- Admin portal for viewing or managing registered teacher profiles
- PWA installation, light/dark themes, accent colors, and text-size controls
- Responsive desktop and mobile layouts

## Tech Stack

- React 18 and TypeScript
- Vite
- Tailwind CSS
- Firebase Authentication and Cloud Firestore
- Google Drive REST API
- Dexie / IndexedDB
- html2pdf.js
- vite-plugin-pwa

## Getting Started

### Requirements

- Node.js 20 or newer
- npm
- A Firebase project
- A Google Cloud/Firebase OAuth setup that enables Google Drive access

### Install

```bash
git clone https://github.com/byvsp/myMR.git
cd myMR
npm ci
```

### Configure Environment Variables

Copy the example environment file:

```bash
cp .env.example .env.local
```

Fill in your Firebase Web App settings and administrator email:

```dotenv
VITE_FIREBASE_API_KEY=your_api_key
VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
VITE_FIREBASE_PROJECT_ID=your_project_id
VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
VITE_FIREBASE_APP_ID=your_app_id
VITE_ADMIN_EMAIL=admin@example.com
VITE_GITHUB_REPO=your-owner/your-repo
```

The app checks whether the API key and project ID are configured before Firebase-dependent features are used.

### Run Locally

```bash
npm run dev
```

Vite prints the local development URL in the terminal, usually `http://localhost:5173`.

### Production Build

```bash
npm run build
npm run preview
```

The build output is generated in `dist/`.

## Firebase and Google Drive Setup

1. Create a Firebase project and register a Web App.
2. Enable **Google** as a sign-in provider in Firebase Authentication.
3. Add your local and deployed domains to the Firebase authorized domains list.
4. Enable Cloud Firestore.
5. Add an OAuth 2.0 Web Client configuration for Google Drive access and enable the Google Drive API.
6. Ensure the OAuth consent screen includes the Drive file scope used by this app:
   `https://www.googleapis.com/auth/drive.file`
7. Configure the Firebase Web App credentials as Vite environment variables.

The application creates or uses a Google Drive folder named **Lumetaro - MR forms**. It stores:

- A printable PDF for each Monthly Return
- A `_data.json` file containing editable MR data

The JSON file permits reloading and editing a previously saved return.

### Firestore

The included `firestore.rules` demonstrates owner-only teacher profile access and a configurable admin email rule.

Before deploying, replace:

```text
replace_with_your_admin_email
```

with the lower-cased administrator email in `firestore.rules`, then deploy the rules to Firebase.

Teacher basic salaries are stored locally in IndexedDB and in MR files, not in Firestore.

## GitHub Pages Deployment

The repository includes `.github/workflows/deploy.yml`, which builds and deploys the app to GitHub Pages whenever changes are pushed to `main`.

Add these repository secrets for the workflow:

- `VITE_FIREBASE_API_KEY`
- `VITE_FIREBASE_AUTH_DOMAIN`
- `VITE_FIREBASE_PROJECT_ID`
- `VITE_FIREBASE_STORAGE_BUCKET`
- `VITE_FIREBASE_MESSAGING_SENDER_ID`
- `VITE_FIREBASE_APP_ID`
- `VITE_ADMIN_EMAIL`

`VITE_GITHUB_REPO` is set automatically from `github.repository`.

In the repository settings, open **Pages** and set **Source** to **GitHub Actions**.

## Scripts

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Type-check and create a production build |
| `npm run preview` | Preview the production build locally |

## Project Structure

```text
src/
  components/  Reusable UI components
  data/        Default MR values and month/class data
  lib/         Firebase, Google Drive, IndexedDB, and theme helpers
  pages/       Login, dashboard, profile, wizard, preview, and admin screens
  types/       Shared TypeScript types
public/        PWA icons
firestore.rules
vite.config.ts
.github/workflows/deploy.yml
```

## Data Storage and Privacy

- Authentication and school profiles are managed through Firebase.
- Basic teacher salaries remain in local browser storage and saved JSON/Drive files.
- MR drafts are stored locally in IndexedDB so work can continue after a refresh or network interruption.
- PDF and JSON output is saved only to the signed-in user's Google Drive.

Use the app only for authorized educational records and follow your organization's privacy and retention policies.
