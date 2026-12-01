import {
  EmailAuthProvider,
  createUserWithEmailAndPassword,
  deleteUser,
  reauthenticateWithCredential,
  sendEmailVerification,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  updateProfile,
} from '@firebase/auth';
import { auth } from '../firebase/app';
import { ApiError, read, requireUid, toApiError, write } from './client';
import type { User } from '../types/api';
import type { PrivateUserRec, ProfileRec } from '../firebase/model';
import { forgetProfiles, initialsOf, presenceOf, rememberProfile, toIso } from '../firebase/people';
import { myGroupIds, readMembers } from '../firebase/groupData';
import { leaveGroup } from './groups.api';

/**
 * Sign-in with Firebase Authentication (email + password, free). Firebase
 * keeps the session on the phone, so there are no tokens to manage here.
 */

export interface AuthResult {
  user: User;
}

function normaliseEmail(email: string): string {
  return email.trim().toLowerCase();
}

async function call<T>(work: () => Promise<T>): Promise<T> {
  try {
    return await work();
  } catch (err) {
    throw toApiError(err);
  }
}

/** Builds the app's User from Firebase Auth plus the profile and private record. */
async function loadMe(): Promise<User> {
  const current = auth.currentUser;
  if (!current) throw new ApiError('Please sign in again.', 'UNAUTHORIZED', 401);
  const uid = current.uid;

  let [profile, priv] = await Promise.all([
    read<ProfileRec>(`profiles/${uid}`),
    read<PrivateUserRec>(`users/${uid}`),
  ]);

  // Sign-up was interrupted before the records were written: finish it now.
  if (!profile || !priv) {
    const now = Date.now();
    profile = profile ?? { name: current.displayName || 'CoDo user', lastActiveAt: now };
    priv = priv ?? { email: normaliseEmail(current.email ?? ''), createdAt: now };
    await write({ [`profiles/${uid}`]: profile, [`users/${uid}`]: priv });
  }
  rememberProfile(uid, profile);

  const name = profile.name;
  return {
    id: uid,
    name,
    profileImage: profile.profileImage ?? null,
    initials: initialsOf(name),
    email: current.email ?? priv.email,
    phone: priv.phone ?? null,
    phoneVerified: false,
    emailVerified: current.emailVerified,
    presence: presenceOf(profile.lastActiveAt),
    lastActiveAt: toIso(profile.lastActiveAt),
  };
}

/** Marks the person as active now (shown as "active" to their groups). */
export async function touchLastActive(): Promise<void> {
  const uid = auth.currentUser?.uid;
  if (!uid) return;
  try {
    await write({ [`profiles/${uid}/lastActiveAt`]: Date.now() });
  } catch {
    /* not important enough to surface */
  }
}

export async function register(payload: {
  name: string;
  email: string;
  password: string;
  phone?: string | null;
}): Promise<AuthResult> {
  return call(async () => {
    const credential = await createUserWithEmailAndPassword(
      auth,
      normaliseEmail(payload.email),
      payload.password,
    );
    const uid = credential.user.uid;
    const now = Date.now();
    await updateProfile(credential.user, { displayName: payload.name.trim() });
    const profile: ProfileRec = { name: payload.name.trim(), lastActiveAt: now };
    const priv: PrivateUserRec = {
      email: normaliseEmail(payload.email),
      phone: payload.phone?.trim() || null,
      createdAt: now,
    };
    await write({ [`profiles/${uid}`]: profile, [`users/${uid}`]: priv });
    // Needed before accepting invitations, so nobody can claim someone else's.
    void sendEmailVerification(credential.user).catch(() => undefined);
    return { user: await loadMe() };
  });
}

export async function login(email: string, password: string): Promise<AuthResult> {
  return call(async () => {
    await signInWithEmailAndPassword(auth, normaliseEmail(email), password);
    void touchLastActive();
    return { user: await loadMe() };
  });
}

/** Firebase emails a reset link (free). */
export async function sendPasswordReset(email: string): Promise<void> {
  return call(async () => {
    try {
      await sendPasswordResetEmail(auth, normaliseEmail(email));
    } catch (err) {
      // Don't reveal whether an account exists for that email.
      if ((err as { code?: string }).code !== 'auth/user-not-found') throw err;
    }
  });
}

export async function resendVerificationEmail(): Promise<void> {
  return call(async () => {
    if (auth.currentUser) await sendEmailVerification(auth.currentUser);
  });
}

/** Re-reads the account so a just-clicked verification link takes effect. */
export async function refreshEmailVerified(): Promise<boolean> {
  const current = auth.currentUser;
  if (!current) return false;
  await current.reload();
  if (current.emailVerified) await current.getIdToken(true);
  return current.emailVerified;
}

export async function logout(): Promise<void> {
  forgetProfiles();
  await signOut(auth);
}

export async function getMe(): Promise<{ user: User }> {
  return { user: await call(loadMe) };
}

export async function updateMe(payload: {
  name?: string;
  profileImage?: string | null;
}): Promise<{ user: User }> {
  return call(async () => {
    const uid = requireUid();
    const updates: Record<string, unknown> = {};
    if (payload.name !== undefined) {
      updates[`profiles/${uid}/name`] = payload.name.trim();
      if (auth.currentUser) await updateProfile(auth.currentUser, { displayName: payload.name.trim() });
    }
    if (payload.profileImage !== undefined) {
      updates[`profiles/${uid}/profileImage`] = payload.profileImage;
    }
    if (Object.keys(updates).length > 0) await write(updates);
    return { user: await loadMe() };
  });
}

/** The mobile number is a contact detail on the profile (not used to sign in). */
export async function updatePhone(phone: string | null): Promise<{ user: User }> {
  return call(async () => {
    const uid = requireUid();
    await write({ [`users/${uid}/phone`]: phone?.trim() || null });
    return { user: await loadMe() };
  });
}

/**
 * Deletes the account (§16), confirmed with the password. Leaves every group
 * first; refuses if the person is the only admin of a group with other members.
 */
export async function deleteAccount(password: string): Promise<{ message: string }> {
  return call(async () => {
    const current = auth.currentUser;
    if (!current?.email) throw new ApiError('Please sign in again.', 'UNAUTHORIZED', 401);
    await reauthenticateWithCredential(
      current,
      EmailAuthProvider.credential(current.email, password),
    ).catch((err: unknown) => {
      const code = (err as { code?: string }).code;
      if (code === 'auth/invalid-credential' || code === 'auth/wrong-password') {
        throw ApiError.badRequest('That password is not right.', 'INVALID_CREDENTIALS', 'password');
      }
      throw err;
    });

    const uid = current.uid;
    const groupIds = await myGroupIds();
    // A group that refuses the read is one you are no longer in: skip it.
    const memberships = (
      await Promise.all(
        groupIds.map(async (id) => {
          try {
            return [id, await readMembers(id)] as const;
          } catch (err) {
            if (err instanceof ApiError && err.status === 403) return null;
            throw err;
          }
        }),
      )
    ).filter((row): row is readonly [string, Awaited<ReturnType<typeof readMembers>>] => row !== null);

    for (const [, members] of memberships) {
      const others = Object.keys(members).filter((id) => id !== uid);
      const otherAdmins = others.filter((id) => members[id]?.role === 'admin');
      if (members[uid]?.role === 'admin' && others.length > 0 && otherAdmins.length === 0) {
        throw ApiError.conflict(
          'You are the only admin of a group with other members. Make someone else an admin, then try again.',
          'SOLE_ADMIN',
        );
      }
    }

    // Leave each group (a group you are alone in is deleted with you).
    for (const [groupId] of memberships) await leaveGroup(groupId);

    await write({
      [`profiles/${uid}`]: { name: '', deleted: true } satisfies ProfileRec,
      [`users/${uid}`]: null,
      [`notifications/${uid}`]: null,
      [`userGroups/${uid}`]: null,
    });
    await deleteUser(current);
    forgetProfiles();
    return { message: 'Your account has been deleted.' };
  });
}

