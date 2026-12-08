import { useState } from 'react';
import { deleteField, doc, serverTimestamp, writeBatch } from 'firebase/firestore';
import { db } from '../../firebase';
import { useAuth } from '../../context/AuthContext';
import Alert from '../../components/Alert';
import PasswordSettings from '../../components/PasswordSettings';
import ProfilePhotoEditor from '../../components/ProfilePhotoEditor';
import SearchableSelect from '../../components/SearchableSelect';
import { LockIcon, UserIcon } from '../../components/Icons';
import {
  ACADEMIC_LEVELS,
  BAPTISM_STATUSES,
  HOUSE_NUMBER_MAX,
  LEADERSHIP_POSITIONS,
  MINISTRY_WINGS,
  RESIDENTIAL_AREAS,
  YEAR_OPTIONS,
  canonicalArea,
  coursesForLevel,
  feeStatusInfo,
  formatRole,
  getAcademicLevel,
  getCourseCode,
  getFeeStatus,
  getHouseNumber,
  isOfficerRole
} from '../../data/constants';
import { DIRECTORY_COLLECTION, directoryEntryFrom } from '../../lib/directory';
import { formatLongDate } from '../../utils/format';

const PHONE_PATTERN = /^\+?[\d\s-]{9,16}$/;

const getSaveError = (error) => {
  switch (error?.code) {
    case 'permission-denied':
      return 'You do not have permission to change these details (check that the latest firestore.rules are deployed).';
    case 'unavailable':
      return 'Connection lost while saving. Please check your internet and try again.';
    case 'not-found':
      return 'Your member profile could not be found. Please contact the church leadership.';
    default:
      return 'Your changes could not be saved. Please try again.';
  }
};

const fromProfile = (profile) => ({
  profilePictureUrl: profile?.profilePictureUrl || '',
  phone: profile?.phone || '',
  academicLevel: getAcademicLevel(profile?.academicDetails) || '',
  courseCode: getCourseCode(profile?.academicDetails) || '',
  yearOfStudy: profile?.academicDetails?.yearOfStudy || '1',
  ministryWing: MINISTRY_WINGS.some((w) => w.value === profile?.ministryWing) ? profile.ministryWing : 'None',
  // Older free-text areas (e.g. "Mafiati") are shown as their official name.
  residentialArea: canonicalArea(profile?.location?.residentialArea || ''),
  // Older profiles kept this in roomNumber; it is moved into houseNumber on save.
  houseNumber: getHouseNumber(profile?.location),
  // Private (users/{uid} only).
  baptismStatus: BAPTISM_STATUSES.some((s) => s.value === profile?.baptismStatus) ? profile.baptismStatus : '',
  // Leaders & treasurer only.
  leadershipPosition: LEADERSHIP_POSITIONS.includes(profile?.leadershipPosition) ? profile.leadershipPosition : '',
  showLeaderContact: profile?.showLeaderContact === true
});

const sameForm = (a, b) => Object.keys(a).every((key) => String(a[key]).trim() === String(b[key]).trim());

export default function MyProfile() {
  const { currentUser, userProfile } = useAuth();
  const [form, setForm] = useState(() => fromProfile(userProfile));
  const [saving, setSaving] = useState(false);
  const [photoBusy, setPhotoBusy] = useState(false);
  const [photoKey, setPhotoKey] = useState(0); // remounts the photo editor on discard
  const [message, setMessage] = useState({ type: '', text: '' });

  const saved = fromProfile(userProfile);
  const hasLegacyRoom = userProfile?.location?.roomNumber !== undefined;
  const isDirty = !sameForm(form, saved);
  const levelCourses = coursesForLevel(form.academicLevel);
  const selectedCourse = levelCourses.find((c) => c.code === form.courseCode);
  const isOfficer = isOfficerRole(userProfile?.role);

  const update = (name, value) => {
    setForm((prev) => ({
      ...prev,
      [name]: value,
      // Each level has its own courses — clear a course from another level.
      ...(name === 'academicLevel' && !coursesForLevel(value).some((c) => c.code === prev.courseCode) ? { courseCode: '' } : {})
    }));
    if (message.text) setMessage({ type: '', text: '' });
  };
  const handleChange = (e) =>
    update(e.target.name, e.target.type === 'checkbox' ? e.target.checked : e.target.value);

  const handleDiscard = () => {
    setForm(fromProfile(userProfile));
    setPhotoKey((k) => k + 1);
    setMessage({ type: '', text: '' });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving || photoBusy || !isDirty) return;

    const phone = form.phone.trim();
    const residentialArea = form.residentialArea.trim();
    const houseNumber = form.houseNumber.trim();

    if (!PHONE_PATTERN.test(phone)) {
      setMessage({ type: 'error', text: 'Enter a valid phone number, e.g. 0712345678 or +255712345678.' });
      return;
    }
    if (!form.academicLevel || !selectedCourse) {
      setMessage({ type: 'error', text: 'Choose your qualification level and course.' });
      return;
    }
    if (!residentialArea) {
      setMessage({ type: 'error', text: 'Your Mbeya residential area is required for welfare tracing.' });
      return;
    }
    if (!form.baptismStatus) {
      setMessage({ type: 'error', text: 'Please select your baptism status (Hali ya Ubatizo).' });
      return;
    }

    const academicDetails = {
      level: form.academicLevel,
      courseCode: selectedCourse.code,
      course: selectedCourse.name,
      yearOfStudy: form.yearOfStudy
    };

    setSaving(true);
    setMessage({ type: 'info', text: 'Saving your changes...' });

    try {
      // Profile + public directory card in one atomic write, so the new photo and
      // course appear everywhere in the app at once.
      const batch = writeBatch(db);
      batch.update(doc(db, 'users', currentUser.uid), {
        phone,
        profilePictureUrl: form.profilePictureUrl,
        academicDetails,
        ministryWing: form.ministryWing,
        'location.residentialArea': residentialArea,
        'location.houseNumber': houseNumber,
        // Single-field schema: retire the old roomNumber key.
        ...(hasLegacyRoom ? { 'location.roomNumber': deleteField() } : {}),
        baptismStatus: form.baptismStatus,
        ...(isOfficer
          ? { leadershipPosition: form.leadershipPosition, showLeaderContact: form.showLeaderContact === true }
          : {}),
        updatedAt: serverTimestamp()
      });
      batch.set(doc(db, DIRECTORY_COLLECTION, currentUser.uid), {
        ...directoryEntryFrom({
          ...userProfile,
          uid: currentUser.uid,
          profilePictureUrl: form.profilePictureUrl,
          phone,
          academicDetails,
          ministryWing: form.ministryWing,
          ...(isOfficer
            ? { leadershipPosition: form.leadershipPosition, showLeaderContact: form.showLeaderContact === true }
            : {})
        }),
        updatedAt: serverTimestamp()
      });
      await batch.commit();
      setMessage({ type: 'success', text: 'Your profile has been updated.' });
    } catch (error) {
      console.error('Profile update error:', error);
      setMessage({ type: 'error', text: getSaveError(error) });
    } finally {
      setSaving(false);
    }
  };

  const identity = [
    { label: 'Email', value: userProfile?.email || currentUser?.email },
    { label: 'Access Level', value: formatRole(userProfile) },
    { label: 'Membership Fee', value: feeStatusInfo(getFeeStatus(userProfile)).label },
    { label: 'Member Since', value: formatLongDate(userProfile?.createdAt) }
  ];

  return (
    <div className="view">
      <div className="view-head">
        <div>
          <h2>My Profile</h2>
          <p>Keep your photo, course and contact details current.</p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="profile-layout">
        <section className="panel profile-card">
          <ProfilePhotoEditor
            key={photoKey}
            name={userProfile?.fullName || ''}
            value={form.profilePictureUrl}
            onChange={(url) => update('profilePictureUrl', url)}
            onBusyChange={setPhotoBusy}
            disabled={saving}
          />
          <h3 className="profile-name">{userProfile?.fullName || 'Member'}</h3>
          <span className="badge badge-success">Active {formatRole(userProfile)}</span>

          <dl className="identity-list">
            {identity.map((item) => (
              <div key={item.label}>
                <dt>{item.label}</dt>
                <dd>{item.value}</dd>
              </div>
            ))}
          </dl>

          <p className="profile-note">
            <LockIcon width={15} height={15} />
            Name, email, access level and membership fee are managed by the church leadership.
          </p>
        </section>

        <section className="panel">
          <div className="panel-head">
            <h3>
              <UserIcon width={18} height={18} />
              Edit Details
            </h3>
            {isDirty && <span className="badge badge-warning">Unsaved changes</span>}
          </div>

          {message.text && <Alert type={message.type}>{message.text}</Alert>}

          <div className="profile-form">
            <div className="field">
              <label htmlFor="profile-phone">Phone Number</label>
              <input
                id="profile-phone"
                type="tel"
                name="phone"
                autoComplete="tel"
                value={form.phone}
                onChange={handleChange}
                placeholder="e.g. 0712345678"
                required
              />
            </div>

            <div className="profile-grid-2">
              <div className="field">
                <label htmlFor="profile-level">Qualification Level</label>
                <select id="profile-level" name="academicLevel" value={form.academicLevel} onChange={handleChange} required>
                  <option value="" disabled>Select your level</option>
                  {ACADEMIC_LEVELS.map((level) => (
                    <option key={level.value} value={level.value}>{level.label}</option>
                  ))}
                </select>
              </div>
              <div className="field">
                <label htmlFor="profile-year">Year of Study</label>
                <select id="profile-year" name="yearOfStudy" value={form.yearOfStudy} onChange={handleChange}>
                  {YEAR_OPTIONS.map((year) => (
                    <option key={year.value} value={year.value}>{year.label}</option>
                  ))}
                </select>
              </div>
            </div>

            <div className="field">
              <span className="field-label">TIA Course</span>
              {form.academicLevel ? (
                <SearchableSelect
                  id="profile-course"
                  name="courseCode"
                  value={selectedCourse ? `${selectedCourse.code} — ${selectedCourse.name}` : ''}
                  onChange={(label) => update('courseCode', label.split(' — ')[0])}
                  options={levelCourses.map((c) => `${c.code} — ${c.name}`)}
                  placeholder="Select your course"
                  searchPlaceholder="Search by code or name..."
                  emptyText="No course matches your search"
                  searchThreshold={0}
                  required
                />
              ) : (
                <select disabled value="">
                  <option value="">Select your level first</option>
                </select>
              )}
            </div>

            <div className="field">
              <label htmlFor="profile-ministry">Ministry Wing / Choir</label>
              <select id="profile-ministry" name="ministryWing" value={form.ministryWing} onChange={handleChange}>
                {MINISTRY_WINGS.map((wing) => (
                  <option key={wing.value} value={wing.value}>{wing.label}</option>
                ))}
              </select>
            </div>

            <div className="field">
              <label htmlFor="profile-baptism">Baptism Status / Hali ya Ubatizo</label>
              <select id="profile-baptism" name="baptismStatus" value={form.baptismStatus} onChange={handleChange} required>
                <option value="" disabled>Select your baptism status</option>
                {BAPTISM_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>{status.label}</option>
                ))}
              </select>
              <small className="field-hint">Private: visible only to you and the church leaders.</small>
            </div>

            {isOfficer && (
              <div className="profile-office">
                <div className="field">
                  <label htmlFor="profile-position">Leadership Position / Nafasi ya Uongozi</label>
                  <select id="profile-position" name="leadershipPosition" value={form.leadershipPosition} onChange={handleChange}>
                    <option value="">Not set</option>
                    {LEADERSHIP_POSITIONS.map((position) => (
                      <option key={position} value={position}>{position}</option>
                    ))}
                  </select>
                </div>
                <label className="profile-check" htmlFor="profile-contact">
                  <input
                    id="profile-contact"
                    type="checkbox"
                    name="showLeaderContact"
                    checked={form.showLeaderContact}
                    onChange={handleChange}
                  />
                  <span>Show my phone number to members on the “Our Leaders” page</span>
                </label>
              </div>
            )}

            <div className="profile-grid-2">
              <div className="field">
                <span className="field-label">Mbeya Residential Area</span>
                <SearchableSelect
                  id="profile-area"
                  name="residentialArea"
                  value={form.residentialArea}
                  onChange={(value) => update('residentialArea', value)}
                  options={RESIDENTIAL_AREAS}
                  placeholder="Select your area"
                  searchPlaceholder="Search areas..."
                  emptyText="No area matches your search"
                  required
                />
              </div>
              <div className="field">
                <label htmlFor="profile-house">House Number / Hostel Block</label>
                <input
                  id="profile-house"
                  type="text"
                  name="houseNumber"
                  value={form.houseNumber}
                  onChange={handleChange}
                  maxLength={HOUSE_NUMBER_MAX}
                  placeholder="e.g. Hostel Block B, Room 12"
                />
              </div>
            </div>

            <div className="form-actions">
              <button type="button" className="btn btn-outline" onClick={handleDiscard} disabled={!isDirty || saving}>
                <span>Discard</span>
              </button>
              <button type="submit" className="btn btn-primary" disabled={!isDirty || saving || photoBusy}>
                {saving && <span className="spinner spinner-light" />}
                <span>{saving ? 'Saving...' : photoBusy ? 'Uploading photo…' : 'Save Changes'}</span>
              </button>
            </div>
          </div>
        </section>
      </form>

      <PasswordSettings />
    </div>
  );
}
