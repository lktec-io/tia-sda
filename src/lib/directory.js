// Flock Directory: the member-visible projection of a profile.
// Only these keys ever leave the leader-only `users` collection. Housing, fee status
// and baptism status are deliberately absent (and rejected by firestore.rules).
// A phone number appears ONLY for a leader/treasurer who opted in to being contacted
// from the "Our Leaders" page (showLeaderContact).
import { getAcademicLevel, getCourseCode, getCourseName, isOfficerRole } from '../data/constants';

export const DIRECTORY_COLLECTION = 'directory';

/** Safe directory card fields for a `users/{uid}` profile (no timestamp). */
export const directoryEntryFrom = (profile) => {
  const officer = isOfficerRole(profile.role);
  return {
    uid: profile.uid,
    fullName: profile.fullName || '',
    profilePictureUrl: profile.profilePictureUrl || '',
    courseCode: getCourseCode(profile.academicDetails) || '',
    courseName: getCourseName(profile.academicDetails) || '',
    academicLevel: getAcademicLevel(profile.academicDetails) || '',
    ministryWing: profile.ministryWing || 'None',
    yearOfStudy: profile.academicDetails?.yearOfStudy || '',
    leadershipPosition: officer ? profile.leadershipPosition || '' : '',
    contactPhone: officer && profile.showLeaderContact === true ? profile.phone || '' : ''
  };
};

const SYNC_KEYS = [
  'fullName',
  'profilePictureUrl',
  'courseCode',
  'courseName',
  'academicLevel',
  'ministryWing',
  'yearOfStudy',
  'leadershipPosition',
  'contactPhone'
];

/** True when the stored entry already matches the profile (skip the write). */
export const isDirectoryEntryCurrent = (stored, entry) =>
  Boolean(stored) && SYNC_KEYS.every((key) => (stored[key] ?? '') === entry[key]);

/** A–Z bucket for the letter index ('#' for names that don't start with a letter). */
export const directoryLetter = (name = '') => {
  const first = name.trim().charAt(0).toUpperCase();
  return first >= 'A' && first <= 'Z' ? first : '#';
};

export const byName = (a, b) =>
  (a.fullName || '').localeCompare(b.fullName || '', 'en', { sensitivity: 'base' });
