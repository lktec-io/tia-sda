import { useEffect, useRef, useState } from 'react';
import MemberAvatar from './MemberAvatar';
import { CameraIcon, CheckIcon } from './Icons';
import { ACCEPTED_IMAGE_TYPES, isCloudinaryConfigured, uploadImage, validateImage } from '../lib/cloudinary';

/**
 * Circular profile photo with instant local preview and Cloudinary upload.
 * Calls onChange(secureUrl) when the upload finishes and onBusyChange(bool) while it
 * runs. Nothing is saved to Firestore here — the parent form does that on "Save".
 */
export default function ProfilePhotoEditor({ name, value, onChange, onBusyChange, disabled = false }) {
  const inputRef = useRef(null);
  const controllerRef = useRef(null);
  const [preview, setPreview] = useState('');
  const [state, setState] = useState('idle'); // idle | uploading | done | error
  const [error, setError] = useState('');

  // Release the preview blob when replaced / unmounted; cancel uploads on unmount.
  useEffect(() => {
    if (!preview) return undefined;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);
  useEffect(() => () => controllerRef.current?.abort(), []);

  const pick = async (file) => {
    if (!file) return;
    const problem = validateImage(file);
    if (problem) {
      setState('error');
      setError(problem);
      return;
    }

    controllerRef.current?.abort();
    const controller = new AbortController();
    controllerRef.current = controller;

    setPreview(URL.createObjectURL(file));
    setState('uploading');
    setError('');
    onBusyChange?.(true);

    try {
      const url = await uploadImage(file, { signal: controller.signal });
      if (controller.signal.aborted) return;
      onChange(url);
      setState('done');
    } catch (err) {
      if (err.name === 'AbortError') return;
      console.error('Profile photo upload error:', err);
      setPreview('');
      setState('error');
      setError(err.message || 'Upload failed. Please try again.');
    } finally {
      if (!controller.signal.aborted) onBusyChange?.(false);
    }
  };

  const busy = state === 'uploading';

  return (
    <div className="photo-editor">
      <button
        type="button"
        className="photo-editor-avatar"
        onClick={() => inputRef.current?.click()}
        disabled={!isCloudinaryConfigured || disabled || busy}
        aria-label="Change profile picture"
      >
        {preview ? <img src={preview} alt="" /> : <MemberAvatar name={name} photoUrl={value} size="xl" />}
        {busy && (
          <span className="photo-editor-overlay">
            <span className="spinner spinner-light" />
          </span>
        )}
        {!busy && (
          <span className="photo-editor-cam" aria-hidden="true">
            {state === 'done' ? <CheckIcon width={14} height={14} /> : <CameraIcon width={14} height={14} />}
          </span>
        )}
      </button>

      <p className={`photo-editor-status ${state === 'error' ? 'is-error' : ''}`} role={state === 'error' ? 'alert' : 'status'}>
        {!isCloudinaryConfigured
          ? 'Photo uploads are not available right now.'
          : busy
            ? 'Uploading…'
            : state === 'done'
              ? 'New photo ready — press Save Changes.'
              : state === 'error'
                ? error
                : 'Tap the photo to change it (JPG, PNG or WebP, max 5 MB).'}
      </p>

      <input
        ref={inputRef}
        type="file"
        accept={ACCEPTED_IMAGE_TYPES.join(',')}
        className="upload-input"
        tabIndex={-1}
        aria-hidden="true"
        onChange={(e) => {
          pick(e.target.files?.[0]);
          e.target.value = '';
        }}
      />
    </div>
  );
}
