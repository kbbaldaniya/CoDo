# CoDo on Firebase (free) – setup guide

CoDo now runs with **no server of its own**:

| What | Service | Plan |
|---|---|---|
| Sign-in (email + password, reset and verification emails) | Firebase Authentication | Spark (free) |
| All app data (groups, lists, tasks, comments, notifications…) | Firebase Realtime Database | Spark (free) |
| Who may read/write what | `firebase/database.rules.json` | – |
| Privacy policy + account-deletion pages | Firebase Hosting | Spark (free) |
| Task and profile photos | Cloudinary | Free tier |
| Push notifications | Expo push service (uses FCM / APNs) | Free |
| Due-date reminders | Scheduled on the phone (expo-notifications) | Free |

No credit card is needed for any of the above. The only costs to publish are the store fees
(Google Play $25 once, Apple $99/year).

The old Node/MySQL API in `backend/` is no longer used by the app. It is kept for reference.
A copy of the app before the switch is in `_backup_before_firebase/`.

---

## 1. Create the Firebase project (5 min)

1. Go to <https://console.firebase.google.com> → **Add project** → name it (e.g. `codo`).
   Google Analytics is optional (you can turn it off).
2. **Build → Authentication → Get started → Sign-in method → Email/Password → Enable** → Save.
3. **Build → Realtime Database → Create database** → pick the region closest to your users
   (e.g. `asia-southeast1` for India) → start in **locked mode**.
4. **Project settings (gear) → General → Your apps → Web (`</>`)** → register an app called `CoDo`
   (no hosting checkbox needed). Copy the `firebaseConfig` values.
5. Paste them into `mobile/app.json` under `expo.extra.firebase`:

   ```json
   "firebase": {
     "apiKey": "AIza...",
     "authDomain": "codo-xxxx.firebaseapp.com",
     "databaseURL": "https://codo-xxxx-default-rtdb.asia-southeast1.firebasedatabase.app",
     "projectId": "codo-xxxx",
     "storageBucket": "codo-xxxx.firebasestorage.app",
     "messagingSenderId": "1234567890",
     "appId": "1:1234567890:web:abc123"
   }
   ```

   These values are not secrets; they identify the project. Security comes from the rules (step 2).
   **Make sure `databaseURL` is filled in** – the web config only includes it after step 3.

## 2. Deploy the security rules and the web pages (5 min)

The rules are what stop people reading other groups' data. **Deploy them before anyone uses the app.**

```bash
npm install -g firebase-tools
firebase login
cd firebase                              # .firebaserc already points at codo-e3f29
firebase deploy --only database          # the security rules
```

Before publishing the web app (section 4b), open `firebase/public/privacy.html` and
`delete-account.html` and replace every `[PLACEHOLDER]` (date, your name or company, support email).
The web build copies them next to the app, so they are deployed with it.

You get two public links for the store listings:

- Privacy policy: `https://<project-id>.web.app/privacy`
- Account deletion: `https://<project-id>.web.app/delete-account`

To try the rules before going live: Firebase console → Realtime Database → **Rules → Rules Playground**.
(Running the local emulator needs Java installed.)

## 3. Photo uploads with Cloudinary (3 min, free)

Firebase Storage needs the paid plan, so photos go to Cloudinary's free tier.

1. Sign up at <https://cloudinary.com> (free plan). Copy your **Cloud name** from the dashboard.
2. **Settings → Upload → Upload presets → Add upload preset**:
   - Signing mode: **Unsigned**
   - Folder: `codo`
   - Optional but recommended: *Allowed formats* `jpg,png,heic`, *Max file size* 5 MB,
     *Incoming transformation* `c_limit,w_1600`.
   - Save, and copy the preset name.
3. Put both into `mobile/app.json`:

   ```json
   "cloudinary": { "cloudName": "your-cloud-name", "uploadPreset": "your-preset-name" }
   ```

Without this, everything works except attaching photos.

## 4. Run it

```bash
cd mobile
npm install
npx expo start
```

Everything except push notifications works in **Expo Go**. Create two accounts (e.g. on two phones,
or sign out and in) to try groups, invitations and assignments.

## 4b. Use it from a link (web app, no store needed)

The same app runs in a phone's browser from Firebase Hosting, and can be added to the home screen
so it opens full screen with the CoDo icon.

```bash
cd mobile
npm run deploy:web        # builds into firebase/site, adds the privacy pages, deploys to Hosting
```

Open **https://codo-e3f29.web.app** on the phone, then:

- **iPhone (Safari):** Share button → **Add to Home Screen**.
- **Android (Chrome):** ⋮ menu → **Add to Home screen** / **Install app**.

To try the web version on your PC first: `npm run web` (opens it at http://localhost:8081).

Group join links (`…/join/<code>`) point at the web address, so they open for anyone.

What does not work in the web version: push notifications when the app is closed, and due-date
reminders (both are phone-only). The bell, invitations and everything else work. QR scanning works
in the browser, but the join link is more reliable.

Each `npm run deploy:web` updates everyone's web app straight away (they may need to close and reopen it).

## 5. Push notifications (needed before store release)

Push messages are sent from phone to phone through Expo's free push service.

1. `npm install -g eas-cli && eas login` (free Expo account), then in `mobile/`: `eas init`.
   This adds `extra.eas.projectId` to `app.json` – the app needs it to get a push token.
2. **Android (FCM, free):**
   - Firebase console → Project settings → **Add app → Android**, package name `app.codo.shared`.
   - Download `google-services.json` into `mobile/` and add to `app.json` → `expo.android`:
     `"googleServicesFile": "./google-services.json"`
   - Firebase console → Project settings → **Service accounts → Generate new private key**, then
     `eas credentials` → Android → *Google Service Account* → *FCM V1* → upload that JSON file.
     **Never commit this key or put it in the app.**
3. **iOS (needs the $99 Apple Developer account):** `eas credentials` → iOS → *Push Notifications*
   → let EAS create the APNs key.
4. Push only works in a real build (`eas build --profile development` or `preview`), not Expo Go.

## 6. Build for the stores

```bash
cd mobile
eas build --platform android --profile production   # .aab for Google Play
eas build --platform ios --profile production       # needs Apple Developer account
eas submit --platform android                        # or upload the .aab in Play Console
```

Store listing needs: the privacy-policy URL and the account-deletion URL (step 2), screenshots,
a demo account for reviewers (create one in the app), and Google's Data Safety form – the privacy page
lists exactly what is collected.

---

## Free-plan limits (Spark)

| Limit | Free amount | What it means for CoDo |
|---|---|---|
| Realtime Database storage | 1 GB | Text only (photos are on Cloudinary) – hundreds of thousands of tasks |
| Database downloads | 10 GB / month | Each screen re-reads the group; fine for a few thousand active users |
| Simultaneous connections | 100 | 100 people with the app *open at the same moment*. The first limit you would hit |
| Authentication | Email/password is free with no practical limit | – |
| Hosting | 10 GB storage, 360 MB/day transfer | Only two small pages |
| Cloudinary | ~25 credits / month | Roughly several thousand photos plus views |
| Expo push | Free | Rate-limited to 600 messages/second |

Watch usage at Firebase console → Realtime Database → **Usage**. If you outgrow Spark, switching to the
Blaze plan keeps the same free allowances and bills only what is above them.

## What changed compared with the old API

- **Sign-in** is email + password (with "Forgot password"), not one-time codes by SMS.
  The mobile number is an optional private profile field.
- **Invitations** go by email address but **no email is sent** (that needs a server). The invitee sees the
  invitation in the app after signing in with that email, once they have **confirmed their email**
  (Firebase sends the confirmation link at sign-up). Invitations last 7 days. The join link / QR code
  works for anyone and needs nothing else.
- **Reminders** ("due soon", "overdue") are scheduled on the assignee's phone instead of by a server job.
- **Notifications** are written and pushed by the phone of the person who made the change.
- **Charts and counts** are worked out on the phone from the group's tasks.
- Offline changes (add item, complete, comment, react) still queue and sync, as before.

## Data layout

See `mobile/src/firebase/model.ts` for every path and field, and `firebase/database.rules.json` for who
can read and write each one.

## Known trade-offs of having no server

These follow from the free, serverless design. They are acceptable for a household/team app, but you
should know them:

- **Group members can see each other's push tokens and email addresses** (needed to send notifications
  from the phone). A member with a modified app could send unwanted push messages to people in their groups.
- **Members can write notifications to other members' inboxes.** The rules limit them to known types and the
  sender is always recorded, but they cannot stop a member from spamming.
- **Any member can see the group's join link**, and anyone with the link can join. Rotate it
  (Group → Invite people → new link) if it leaks. People removed by an admin cannot rejoin by link,
  only by a new invitation.
- **Long texts** beyond the rule limits (comment 2,000 characters, descriptions 1,000–5,000) are refused
  with a generic "permission" message.

Moving to the Blaze plan with a few Cloud Functions would remove the first two; that is a later option.
