import { useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { createUserWithEmailAndPassword, deleteUser } from 'firebase/auth';
import { doc, serverTimestamp, setDoc } from 'firebase/firestore';
import { auth, db } from '../firebase';
import SearchableSelect from '../components/SearchableSelect';
import AuthLayout from '../components/AuthLayout';
import { CameraIcon, CheckIcon, CloseIcon, EyeIcon, EyeOffIcon, LockIcon } from '../components/Icons';
import {
  ACADEMIC_LEVELS,
  BAPTISM_STATUSES,
  HOUSE_NUMBER_MAX,
  LEADERSHIP_POSITIONS,
  MINISTRY_WINGS,
  RESIDENTIAL_AREAS,
  YEAR_OPTIONS,
  coursesForLevel
} from '../data/constants';
import { ACCEPTED_IMAGE_TYPES, isCloudinaryConfigured, uploadImage, validateImage } from '../lib/cloudinary';
import '../styles/auth.css';

const INITIAL_FORM = {
  fullName: '',
  email: '',
  phone: '',
  password: '',
  confirmPassword: '',
  accessLevel: 'member', // Default level
  academicLevel: '',
  yearOfStudy: '1',
  courseCode: '',
  residentialArea: '',
  houseNumber: '',
  ministryWing: 'None',
  baptismStatus: '',
  leadershipPosition: '', // leaders only
  showLeaderContact: true, // leaders only: phone shown on the members' "Our Leaders" page
  leaderPasscode: '' // only used for the client-side check; never saved to Firestore
};

const LEADER_AUTH_ERROR = 'Authorization Failed: Invalid Leader Passcode. Please verify with the Church Secretariat.';

// Client-side leader key check. NOTE: both values are compiled into the public
// JavaScript bundle, so they are readable by anyone who inspects the site.
const LEADER_REGISTRATION_KEY = (import.meta.env.VITE_LEADER_REGISTRATION_KEY ?? '').trim();
const LEADER_FALLBACK_KEY = 'TucasaMbeya2026';

const isValidLeaderPasscode = (typed) => {
  const passcode = (typed ?? '').trim();
  if (!passcode) return false;
  return (LEADER_REGISTRATION_KEY !== '' && passcode === LEADER_REGISTRATION_KEY) || passcode === LEADER_FALLBACK_KEY;
};

const getFriendlyError = (error) => {
  switch (error?.code) {
    case 'auth/email-already-in-use':
      return 'An account with this email already exists. Please log in or use a different email.';
    case 'auth/invalid-email':
      return 'The email address is not valid. Please check it and try again.';
    case 'auth/weak-password':
      return 'Password is too weak. Use at least 6 characters.';
    case 'auth/network-request-failed':
    case 'unavailable':
      return 'Network connection lost. Please check your internet and try again.';
    case 'auth/too-many-requests':
      return 'Too many attempts. Please wait a moment and try again.';
    case 'auth/operation-not-allowed':
      return 'Email/password registration is not enabled for this portal. Please contact the church leaders.';
    case 'permission-denied':
      return 'Your profile could not be saved (permission denied). Please contact the church leaders.';
    default:
      return 'Registration failed due to an unexpected error. Please try again.';
  }
};

export default function Registration() {
  const navigate = useNavigate();
  const [formData, setFormData] = useState(INITIAL_FORM);

  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);
  const [message, setMessage] = useState({ type: '', text: '' });

  // Profile picture (uploaded to Cloudinary the moment it is selected)
  const [profilePictureUrl, setProfilePictureUrl] = useState('');
  const [previewUrl, setPreviewUrl] = useState('');
  const [uploadState, setUploadState] = useState('idle'); // idle | uploading | done | error
  const [uploadError, setUploadError] = useState('');
  const [dragActive, setDragActive] = useState(false);
  const fileInputRef = useRef(null);
  const uploadControllerRef = useRef(null);

  // Release the local preview blob when it is replaced or the page unmounts.
  useEffect(() => {
    if (!previewUrl) return undefined;
    return () => URL.revokeObjectURL(previewUrl);
  }, [previewUrl]);

  // Cancel an in-flight upload if the student leaves the page.
  useEffect(() => () => uploadControllerRef.current?.abort(), []);

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target;
    setFormData((prev) => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value,
      // Switching away from "Leader" discards the passcode and the chosen office.
      ...(name === 'accessLevel' && value !== 'leader' ? { leaderPasscode: '', leadershipPosition: '' } : {}),
      // Each qualification level has its own course list — clear a course from another level.
      ...(name === 'academicLevel' && !coursesForLevel(value).some((c) => c.code === prev.courseCode)
        ? { courseCode: '' }
        : {})
    }));
  };

  const levelCourses = coursesForLevel(formData.academicLevel);
  const isLeaderSignup = formData.accessLevel === 'leader';

  const setField = (name) => (value) => {
    setFormData((prev) => ({ ...prev, [name]: value }));
  };

  const handleFile = async (file) => {
    if (!file) return;

    const problem = validateImage(file);
    if (problem) {
      setUploadState('error');
      setUploadError(problem);
      return;
    }

    uploadControllerRef.current?.abort();
    const controller = new AbortController();
    uploadControllerRef.current = controller;

    setPreviewUrl(URL.createObjectURL(file));
    setProfilePictureUrl('');
    setUploadError('');
    setUploadState('uploading');

    try {
      const secureUrl = await uploadImage(file, { signal: controller.signal });
      if (controller.signal.aborted) return;
      setProfilePictureUrl(secureUrl);
      setUploadState('done');
    } catch (error) {
      if (error.name === 'AbortError') return;
      console.error('Profile picture upload error:', error);
      setUploadState('error');
      setUploadError(error.message || 'Upload failed. Please try again.');
    }
  };

  const handleFileInput = (e) => {
    handleFile(e.target.files?.[0]);
    e.target.value = ''; // allow re-selecting the same file
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setDragActive(false);
    if (!isCloudinaryConfigured || loading) return;
    handleFile(e.dataTransfer.files?.[0]);
  };

  const removePhoto = () => {
    uploadControllerRef.current?.abort();
    setProfilePictureUrl('');
    setPreviewUrl('');
    setUploadError('');
    setUploadState('idle');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    // Leader passcode is checked first — a wrong key never reaches Firebase Auth.
    if (isLeaderSignup && !isValidLeaderPasscode(formData.leaderPasscode)) {
      setMessage({ type: 'error', text: LEADER_AUTH_ERROR });
      return;
    }

    if (isLeaderSignup && !LEADERSHIP_POSITIONS.includes(formData.leadershipPosition)) {
      setMessage({ type: 'error', text: 'Please select your leadership position (Nafasi ya Uongozi).' });
      return;
    }

    if (uploadState === 'uploading') {
      setMessage({
        type: 'info',
        text: 'Please wait for your profile picture to finish uploading.'
      });
      return;
    }

    if (formData.password !== formData.confirmPassword) {
      setMessage({ type: 'error', text: 'Passwords do not match!' });
      return;
    }

    if (!formData.academicLevel) {
      setMessage({
        type: 'error',
        text: 'Please select your academic qualification level.'
      });
      return;
    }

    if (!BAPTISM_STATUSES.some((s) => s.value === formData.baptismStatus)) {
      setMessage({ type: 'error', text: 'Please select your baptism status (Hali ya Ubatizo).' });
      return;
    }

    const selectedCourse = levelCourses.find((course) => course.code === formData.courseCode);
    if (!selectedCourse) {
      setMessage({ type: 'error', text: 'Please select your course.' });
      return;
    }

    if (!formData.residentialArea) {
      setMessage({
        type: 'error',
        text: 'Please select your Mbeya residential area.'
      });
      return;
    }

    setLoading(true);
    setMessage({ type: 'info', text: 'Creating your account...' });

    let createdUser = null;

    try {
      const email = formData.email.trim();
      const { user } = await createUserWithEmailAndPassword(auth, email, formData.password);
      createdUser = user;

      // Profile payload is built field-by-field, so leaderPasscode is never saved.
      await setDoc(doc(db, 'users', user.uid), {
        uid: user.uid,
        fullName: formData.fullName.trim(),
        email,
        phone: formData.phone.trim(),
        role: formData.accessLevel, // 'reader' | 'member' | 'associate' | 'leader' — defaults to 'member'
        // Leaders are active immediately.
        ...(isLeaderSignup ? { status: 'approved' } : {}),
        feeStatus: 'unpaid', // semester ledger: 'unpaid' | 'semester1_paid' | 'fully_paid'
        membershipFeePaid: false, // kept in sync (true only when fully paid)
        profilePictureUrl,
        academicDetails: {
          level: formData.academicLevel, // 'certificate' | 'diploma' | 'degree'
          courseCode: selectedCourse.code, // e.g. 'BAC'
          course: selectedCourse.name, // e.g. 'Bachelor in Accountancy'
          yearOfStudy: formData.yearOfStudy
        },
        location: {
          residentialArea: formData.residentialArea,
          houseNumber: formData.houseNumber.trim()
        },
        ministryWing: formData.ministryWing,
        // Private: kept in users/{uid} only, never copied to the member directory.
        baptismStatus: formData.baptismStatus,
        ...(isLeaderSignup
          ? { leadershipPosition: formData.leadershipPosition, showLeaderContact: formData.showLeaderContact === true }
          : {}),
        createdAt: serverTimestamp()
      });

      setFormData((prev) => ({ ...prev, leaderPasscode: '' }));

      // Accounts are active immediately — leaders land in the Command Center, everyone
      // else in their personal workspace.
      navigate(isLeaderSignup ? '/leader' : '/dashboard', { replace: true });
    } catch (error) {
      console.error('Registration error:', error);

      // Roll back the auth account if the profile document failed to save,
      // so the student can retry with the same email.
      if (createdUser) {
        try {
          await deleteUser(createdUser);
        } catch (rollbackError) {
          console.error('Rollback failed:', rollbackError);
        }
      }

      setMessage({ type: 'error', text: getFriendlyError(error) });
    } finally {
      setLoading(false);
    }
  };

  const courseOptions = levelCourses.map((course) => `${course.code} — ${course.name}`);
  const courseLabel = levelCourses.find((c) => c.code === formData.courseCode);
  const photoBusy = uploadState === 'uploading';

  return (
    <AuthLayout
      wide
      title="Join the TUCASA family."
      message="Three short steps: your photo and details, your studies and ministry, then where you live on campus."
      verse={{
        text: '“Behold, how good and how pleasant it is for brethren to dwell together in unity!”',
        ref: 'Psalm 133:1'
      }}
    >
      <div className="auth-card-head">
        <h1>Create your account</h1>
        <p>The photo is optional — everything else helps the leadership reach and welcome you.</p>
      </div>

      {message.text && (
        <div className={`alert alert-${message.type}`} role={message.type === 'error' ? 'alert' : 'status'}>
          <span>{message.text}</span>
        </div>
      )}

      <form onSubmit={handleSubmit} className="reg-form">
        {/* ---------- 1 · Profile photo & personal info ---------- */}
        <fieldset className="reg-section">
          <legend className="reg-section-title">
            <span className="reg-step">1</span> Profile photo &amp; personal info
          </legend>

          <div
            className={['reg-photo', dragActive ? 'is-drag' : '', uploadState === 'error' ? 'is-error' : '']
              .join(' ')
              .trim()}
            onDragOver={(e) => {
              e.preventDefault();
              if (isCloudinaryConfigured) setDragActive(true);
            }}
            onDragLeave={() => setDragActive(false)}
            onDrop={handleDrop}
          >
            <button
              type="button"
              className="reg-avatar"
              onClick={() => fileInputRef.current?.click()}
              disabled={!isCloudinaryConfigured || loading || photoBusy}
              aria-label={previewUrl ? 'Change profile picture' : 'Choose a profile picture'}
            >
              {previewUrl ? <img src={previewUrl} alt="" /> : <CameraIcon width={30} height={30} />}
              {photoBusy && (
                <span className="reg-avatar-overlay">
                  <span className="spinner spinner-light" />
                </span>
              )}
              {uploadState === 'done' && (
                <span className="reg-avatar-badge">
                  <CheckIcon width={12} height={12} />
                </span>
              )}
            </button>

            <div className="reg-photo-text">
              <strong>Profile Picture</strong>
              {!isCloudinaryConfigured ? (
                <p>Photo uploads are not available right now. You can register without one.</p>
              ) : photoBusy ? (
                <p role="status">Uploading your photo…</p>
              ) : uploadState === 'done' ? (
                <p className="is-done" role="status">
                  Photo uploaded.
                </p>
              ) : uploadState === 'error' ? (
                <p className="is-error" role="alert">
                  {uploadError}
                </p>
              ) : (
                <p>Optional · JPG, PNG or WebP up to 5 MB. Tap the circle or drop a photo.</p>
              )}
            </div>

            {isCloudinaryConfigured && previewUrl && (
              <div className="reg-photo-actions">
                <button
                  type="button"
                  className="btn btn-outline btn-sm"
                  onClick={() => fileInputRef.current?.click()}
                  disabled={loading || photoBusy}
                >
                  <CameraIcon width={15} height={15} />
                  <span>Change</span>
                </button>
                <button type="button" className="btn btn-outline btn-sm" onClick={removePhoto} disabled={loading}>
                  <CloseIcon width={15} height={15} />
                  <span>Remove</span>
                </button>
              </div>
            )}

            <input
              ref={fileInputRef}
              className="upload-input"
              type="file"
              accept={ACCEPTED_IMAGE_TYPES.join(',')}
              onChange={handleFileInput}
              tabIndex={-1}
              aria-hidden="true"
            />
          </div>

          <div className="reg-field">
            <label htmlFor="reg-name">Full Name</label>
            <input
              id="reg-name"
              type="text"
              name="fullName"
              autoComplete="name"
              value={formData.fullName}
              onChange={handleChange}
              placeholder="Enter your full name"
              required
            />
          </div>

          <div className="reg-grid">
            <div className="reg-field">
              <label htmlFor="reg-email">Email Address</label>
              <input
                id="reg-email"
                type="email"
                name="email"
                autoComplete="email"
                value={formData.email}
                onChange={handleChange}
                placeholder="name@example.com"
                required
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-phone">Phone Number</label>
              <input
                id="reg-phone"
                type="tel"
                name="phone"
                autoComplete="tel"
                value={formData.phone}
                onChange={handleChange}
                placeholder="e.g. 0712345678"
                required
              />
            </div>
          </div>

          <div className="reg-grid">
            <div className="reg-field">
              <label htmlFor="reg-password">Password</label>
              <div className="password-wrap">
                <input
                  id="reg-password"
                  type={showPassword ? 'text' : 'password'}
                  name="password"
                  autoComplete="new-password"
                  value={formData.password}
                  onChange={handleChange}
                  placeholder="At least 6 characters"
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="password-toggle"
                  onClick={() => setShowPassword((prev) => !prev)}
                  aria-label={showPassword ? 'Hide passwords' : 'Show passwords'}
                >
                  {showPassword ? <EyeOffIcon width={18} height={18} /> : <EyeIcon width={18} height={18} />}
                </button>
              </div>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-confirm">Confirm Password</label>
              <input
                id="reg-confirm"
                type={showPassword ? 'text' : 'password'}
                name="confirmPassword"
                autoComplete="new-password"
                value={formData.confirmPassword}
                onChange={handleChange}
                placeholder="Repeat password"
                required
              />
            </div>
          </div>
        </fieldset>

        {/* ---------- 2 · Academic & campus ---------- */}
        <fieldset className="reg-section">
          <legend className="reg-section-title">
            <span className="reg-step">2</span> Academic &amp; campus details
          </legend>

          <div className="reg-grid">
            <div className="reg-field">
              <label htmlFor="reg-level">Qualification Level</label>
              <select
                id="reg-level"
                name="academicLevel"
                value={formData.academicLevel}
                onChange={handleChange}
                required
              >
                <option value="" disabled>
                  Select your level
                </option>
                {ACADEMIC_LEVELS.map((level) => (
                  <option key={level.value} value={level.value}>
                    {level.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-year">Year of Study</label>
              <select id="reg-year" name="yearOfStudy" value={formData.yearOfStudy} onChange={handleChange}>
                {YEAR_OPTIONS.map((year) => (
                  <option key={year.value} value={year.value}>
                    {year.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          <div className="reg-field">
            <span className="reg-label" id="reg-course-label">
              TIA Course
            </span>
            {formData.academicLevel ? (
              <SearchableSelect
                id="reg-course"
                name="courseCode"
                value={courseLabel ? `${courseLabel.code} — ${courseLabel.name}` : ''}
                onChange={(label) => setField('courseCode')(label.split(' — ')[0])}
                options={courseOptions}
                placeholder="Select your course"
                searchPlaceholder="Search by code or name..."
                emptyText="No course matches your search"
                searchThreshold={0}
                required
              />
            ) : (
              <select id="reg-course" disabled value="">
                <option value="">Select your qualification level first</option>
              </select>
            )}
          </div>

          <div className="reg-grid">
            <div className="reg-field">
              <label htmlFor="reg-ministry">Ministry Wing / Choir</label>
              <select id="reg-ministry" name="ministryWing" value={formData.ministryWing} onChange={handleChange}>
                {MINISTRY_WINGS.map((wing) => (
                  <option key={wing.value} value={wing.value}>
                    {wing.label}
                  </option>
                ))}
              </select>
            </div>
            <div className="reg-field">
              <label htmlFor="reg-baptism">Baptism Status / Hali ya Ubatizo</label>
              <select
                id="reg-baptism"
                name="baptismStatus"
                value={formData.baptismStatus}
                onChange={handleChange}
                required
              >
                <option value="" disabled>
                  Select your baptism status
                </option>
                {BAPTISM_STATUSES.map((status) => (
                  <option key={status.value} value={status.value}>
                    {status.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <p className="reg-hint">Your baptism status is private: only church leaders can see it.</p>
        </fieldset>

        {/* ---------- 3 · Location & access role ---------- */}
        <fieldset className="reg-section">
          <legend className="reg-section-title">
            <span className="reg-step">3</span> Location &amp; access role
          </legend>

          <div className="reg-grid">
            <div className="reg-field">
              <span className="reg-label">Residential Area</span>
              <SearchableSelect
                id="reg-area"
                name="residentialArea"
                value={formData.residentialArea}
                onChange={setField('residentialArea')}
                options={RESIDENTIAL_AREAS}
                placeholder="Select your area"
                searchPlaceholder="Search areas..."
                emptyText="No area matches your search"
                required
              />
            </div>
            <div className="reg-field">
              <label htmlFor="reg-house">House Number / Hostel Block</label>
              <input
                id="reg-house"
                type="text"
                name="houseNumber"
                value={formData.houseNumber}
                onChange={handleChange}
                maxLength={HOUSE_NUMBER_MAX}
                placeholder="e.g. Hostel Block B, Room 12"
              />
            </div>
          </div>
          <p className="reg-hint">Used only by the welfare team, never shown to other members.</p>

          <div className="reg-grid">
            <div className="reg-field">
              <label htmlFor="reg-access">Access Level</label>
              <select id="reg-access" name="accessLevel" value={formData.accessLevel} onChange={handleChange}>
                <option value="reader">Reader (Visitor / Network)</option>
                <option value="member">Member (Active Student)</option>
                <option value="associate">Associate (Alumni / Supporter)</option>
                <option value="leader">Leader (Church Leadership)</option>
              </select>
            </div>
          </div>

          {/* Opens only when "Leader" is selected. */}
          <div className={`leader-key ${isLeaderSignup ? 'is-open' : ''}`} aria-hidden={!isLeaderSignup}>
            <div className="leader-key-inner">
              <div className="leader-key-panel">
                <div className="leader-key-head">
                  <span className="leader-key-icon">
                    <LockIcon width={16} height={16} />
                  </span>
                  <div>
                    <strong>Leadership verification required</strong>
                    <span>Leader accounts get full Command Center access immediately.</span>
                  </div>
                </div>
                <div className="reg-field">
                  <label htmlFor="reg-leader-key">Leader Verification Passcode</label>
                  <input
                    id="reg-leader-key"
                    type="password"
                    name="leaderPasscode"
                    value={formData.leaderPasscode}
                    onChange={handleChange}
                    placeholder="Enter official leader key"
                    autoComplete="off"
                    maxLength={200}
                    disabled={!isLeaderSignup}
                    tabIndex={isLeaderSignup ? 0 : -1}
                    required={isLeaderSignup}
                  />
                </div>
                <div className="reg-field">
                  <label htmlFor="reg-position">Leadership Position / Nafasi ya Uongozi</label>
                  <select
                    id="reg-position"
                    name="leadershipPosition"
                    value={formData.leadershipPosition}
                    onChange={handleChange}
                    disabled={!isLeaderSignup}
                    tabIndex={isLeaderSignup ? 0 : -1}
                    required={isLeaderSignup}
                  >
                    <option value="" disabled>
                      Select your office
                    </option>
                    {LEADERSHIP_POSITIONS.map((position) => (
                      <option key={position} value={position}>
                        {position}
                      </option>
                    ))}
                  </select>
                </div>
                <label className="toggle" htmlFor="reg-contact">
                  <input
                    id="reg-contact"
                    type="checkbox"
                    name="showLeaderContact"
                    checked={formData.showLeaderContact}
                    onChange={handleChange}
                    disabled={!isLeaderSignup}
                    tabIndex={isLeaderSignup ? 0 : -1}
                  />
                  <span className="toggle-track" aria-hidden="true">
                    <span className="toggle-thumb" />
                  </span>
                  <span className="toggle-label">Show my phone to members on “Our Leaders”</span>
                </label>
              </div>
            </div>
          </div>
        </fieldset>

        <div className="reg-submit">
          <button type="submit" className="btn btn-primary" disabled={loading || photoBusy}>
            {loading && <span className="spinner spinner-light" />}
            <span>{loading ? 'Creating account…' : photoBusy ? 'Uploading photo…' : 'Create Account'}</span>
          </button>
          <p className="auth-switch">
            Already registered? <Link to="/login">Sign in</Link>
          </p>
        </div>
      </form>
    </AuthLayout>
  );
}
