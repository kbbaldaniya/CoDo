# Requirements traceability

Where each numbered requirement in `CoDo_Project_Requirements.txt` is implemented.

## §3 Authentication

| Requirement | Implementation |
|---|---|
| Register with name, email, password | `POST /api/auth/register` · `auth.controller.ts` · `RegisterScreen` |
| Login / logout | `POST /api/auth/login`, `/logout`, `/logout-all` · `LoginScreen` |
| Forgot / reset password by email | `/auth/forgot-password`, `/auth/reset-password` · `passwordReset.repo.ts` · `email.service.ts` |
| Profile with photo, else initials | `users.profile_image`; `initialsOf()` in `presenter.ts`; `Avatar.tsx` |
| Short-lived access + refresh handling | `tokens.ts`, `session.repo.ts`; rotation with reuse detection in `auth.controller.refresh` |
| Persist the session between launches | `expo-secure-store` via `utils/storage.ts`; `authStore.bootstrap()` |
| Validate email, prevent duplicates | `uq_users_email`; `emailExists()`; `EMAIL_IN_USE` |
| Update profile | `PUT /api/users/me` · `EditProfileScreen` |

## §4 Group management

| ID | Implementation |
|---|---|
| GR-01 | `POST /api/groups` · `CreateGroupScreen` |
| GR-02 | `groups.image` / `color` / `icon`; icon + colour picker |
| GR-03 | `POST /api/groups/:groupId/invitations` · `InviteMemberScreen` |
| GR-04 | `/invitations/:id/accept` and `/reject` · `InvitationsScreen` |
| GR-05 | `GET /api/groups/:groupId/members` · `GroupMembersScreen` |
| GR-06 | `group_members.role ENUM('admin','member')` |
| GR-07 | `requireGroupAdmin`; `PUT /groups/:id`; `PATCH /members/:userId/role` |
| GR-08 | `DELETE /groups/:id/members/:userId`; open tasks are unassigned |
| GR-09 | `POST /groups/:id/leave`; refused for the last admin |
| GR-10 | Membership is many-to-many; `GET /api/groups` lists them all |
| GR-11 | `group_invitations.status`; `expireOverdue()`; 24h `INVITATION_TTL_HOURS` |
| GR-12 | `middleware/groupAccess.ts` answers 404 to non-members |

## §5 Lists and items

| ID | Implementation |
|---|---|
| LI-01 | `POST /groups/:groupId/lists` |
| LI-02 | `POST /lists/:listId/tasks` |
| LI-03 / LI-04 | `tasks.created_by`, `created_at`; shown on `TaskCard` and `TaskDetailScreen` |
| LI-05 / LI-06 | `PATCH /tasks/:taskId/assign`; `assigned_to`, `assigned_by`, `assigned_at` |
| LI-07 | `PUT` / `DELETE /tasks/:taskId`; creator or admin |
| LI-08 | `PATCH /tasks/:taskId/status` |
| LI-09 | `tasks.due_date`, `tasks.priority` |
| LI-10 | `POST /tasks/:taskId/comments` |
| LI-11 | `taskFilterQuery` + `task.repo.buildWhere` + `SortSheet` |
| LI-12 | `?search=` across title and description |
| LI-13 | `task_activity` + `activity.service.describe()` |
| LI-14 | Empty states, loading states, confirmations, one-tap primary actions |
| LI-15 | NativeWind class names only; no stylesheets, no inline styles (except runtime colours) |
| LI-16 | `middleware/error.ts` envelope; `ApiError` on the client; `ErrorState` / `ErrorBanner` |
| LI-17 | `useResponsive()` window-size classes; responsive gutters and grid columns |
| LI-18 | Role resolved per request from the database; the UI reads `myRole` and hides what is not permitted |
| LI-19 | `users.last_active_at` + `presenceOf()` → Active / Inactive on avatars and member rows |

## §7 Notifications

| ID | Implementation |
|---|---|
| NT-01 | `task.controller.assignTask` notifies only `assignedTo` |
| NT-02 | `invitation.controller.createInvitation` notifies only the invitee |
| NT-03 | `jobs/reminder.job.ts`, `task_due_soon` / `task_overdue` |
| NT-04 | `updateStatus` notifies `created_by` on completion |
| NT-05 | `extractMentions()` + `findGroupMembersByNames()` |
| NT-06 | `GET /api/notifications` · `NotificationsScreen` |
| NT-07 | `user_notification_preferences` · `NotificationPreferencesScreen` |
| NT-08 | `push.service.ts` (FCM HTTP v1, APNs config) · `usePushNotifications` |
| NT-09 | `notifications.dedupe_key` with a unique index; `INSERT IGNORE` |
| NT-10 | `pushMessage` carries a shorter body than the in-app `message` |

## §8 Dashboard

`analytics.repo.ts` → `GET /api/dashboard/summary` and `/groups/:id/analytics`.
`completed` counts `status = 'completed'`; the daily chart is built from `completed_at`
and `created_at` as separate event streams, so adding an item is never counted as
completing one.

## §20 Acceptance criteria

All fourteen criteria are exercised by the end-to-end check in `docs/smoke-test.md`.
