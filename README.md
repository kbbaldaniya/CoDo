# CoDo — Collaborate and Do

Shared tasks for families, flatmates and small teams. CoDo answers five questions about
anything a group shares:

> What needs to be done? · Who added it? · Who is responsible? · What is its status? · What has been completed?

**Live web app:** https://codo-e3f29.web.app — open it on a phone and use *Add to Home Screen*.

| Part | Stack | Folder |
|---|---|---|
| App (iOS, Android, web) | Expo SDK 58 · React Native · TypeScript · NativeWind (Tailwind) · React Navigation · Zustand · React Hook Form | [`mobile/`](mobile) |
| Backend | Firebase Authentication + Realtime Database (free Spark plan) · security rules · Hosting | [`firebase/`](firebase) |
| Photos / push | Cloudinary (free tier) · Expo push service | – |

There is no server of our own: the app talks to Firebase directly, and
[`firebase/database.rules.json`](firebase/database.rules.json) decides who may read or change what.

---

## Quick start

Prerequisites: Node.js 20+, and the Firebase CLI (`npm install -g firebase-tools`) for deploying.

```bash
cd mobile
npm install
npm run web          # try it in the browser
npm start            # or scan the QR code with Expo Go
```

The Firebase project settings live in `mobile/app.json` under `expo.extra.firebase`
(they are public identifiers, not secrets). Setting up a new Firebase project, Cloudinary,
push notifications and store builds is described step by step in
[`FIREBASE_SETUP.md`](FIREBASE_SETUP.md).

### Deploy the web app

```bash
cd mobile
npm run deploy:web   # builds into firebase/site and deploys to Firebase Hosting
```

Security rules are deployed separately: `cd firebase && firebase deploy --only database`.

---

## Features

* **Sign-in** with email and password (Firebase Auth); password reset by email; profile with
  photo or initials; your own name always shows as "You".
* **Groups** with Admin and Member roles. Invite by email, or share a **join link / QR code**.
  Invitations appear in the invited person's notifications, also when they sign up later.
* **Lists and items** inside a group, with quantity, notes, priority, due date and assignee.
  Two statuses shown as coloured dots: pending (orange) and completed (green).
  **Swipe an item** to complete it or set it back to pending.
* **Quick add from text**, e.g. `Milk 2L tomorrow @Priya !high` (quantity, due date, assignee, priority).
* **Completion photo** and **reactions** on finished items.
* **Comments with @mentions** (a WhatsApp-style people picker).
* **Notifications** only to the people an action concerns: assignee, creator, mentioned people,
  invited person. In-app bell everywhere; push on installed apps.
* **Dashboard** with counts, group progress and your next tasks; per-group analytics and activity.
* **Works offline**: screens load from cache, and changes made offline are sent when back online.
* **Light, dark or system theme**; the default follows the phone.
* Animated launch screen and sign-in background in the CoDo brand.

## Project layout

```
mobile/
  App.tsx                 start-up: fonts, theme, offline sync, launch screen
  app.json                Expo config, Firebase settings, icons and splash
  assets/                 app icon, splash logos; vector sources in assets/brand/
  public/                 web: index.html, manifest(s), home-screen icons
  scripts/                build helpers (copies the privacy pages into the web build)
  src/
    api/                  one module per area (auth, groups, tasks, notifications) on Firebase
    firebase/             Firebase setup, data model, shared reads, notifications, analytics
    components/           ui/ primitives, charts/, brand/ (logo, animated background), cards
    hooks/                data loading, paging, display names, push, responsive layout
    navigation/           root stack, bottom tabs, deep links (/join/<code>)
    offline/              read cache, write queue, optimistic updates
    screens/              auth, dashboard, groups, tasks, notifications, profile
    services/             due-date reminders scheduled on the phone
    store/                Zustand stores: auth, badges, theme
    theme/                colour palette and status / priority tokens
    utils/                formatting, validation, photos, quick-add parser, web helpers
firebase/
  database.rules.json     who may read / write what
  firebase.json           Hosting (serves firebase/site) and rules config
  public/                 privacy policy and account-deletion pages
```

## Checks

```bash
cd mobile
npm run typecheck    # TypeScript, strict
npm run build:web    # full production build of the web app
```

## Notes

* The requirements ask for React Native together with Tailwind CSS and Ant Design. Ant Design
  and plain Tailwind are web-only, so the app uses **NativeWind** (Tailwind class names compiled
  for React Native) and a small in-house component library in `mobile/src/components/ui`.
* The web version cannot receive push notifications while closed, and due-date reminders are
  scheduled only on installed apps. Everything else works the same.
* Requirements: [`CoDo_Project_Requirements.txt`](CoDo_Project_Requirements.txt).
