import { useRef } from 'react';

const PRESET_AVATARS = [
  { id: 'avatar-1', label: 'Avatar 1', url: '/avatars/avatar-1.svg' },
  { id: 'avatar-2', label: 'Avatar 2', url: '/avatars/avatar-2.svg' },
  { id: 'avatar-3', label: 'Avatar 3', url: '/avatars/avatar-3.svg' },
  { id: 'avatar-4', label: 'Avatar 4', url: '/avatars/avatar-4.svg' },
  { id: 'avatar-5', label: 'Avatar 5', url: '/avatars/avatar-5.svg' },
  { id: 'avatar-6', label: 'Avatar 6', url: '/avatars/avatar-6.svg' },
];

function AvatarPicker({
  selectedAvatar,
  previewUrl,
  uploadedFileName,
  onSelectAvatar,
  onFileChange,
  onClearFile,
}) {
  const fileInputRef = useRef(null);

  const handleFileInput = (event) => {
    const file = event.target.files?.[0];
    if (file) {
      onFileChange(file);
    }
  };

  return (
    <div className="avatar-picker">
      <div className="avatar-preview-row">
        <img
          src={previewUrl || selectedAvatar}
          alt="Instructor profile preview"
          className="avatar-preview-img"
        />
        <div className="avatar-upload-controls">
          <p className="avatar-upload-title">Profile Picture</p>
          <p className="avatar-upload-hint">
            Upload your photo (stored on Cloudinary) or choose an avatar below.
          </p>
          <div className="avatar-button-row">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/png,image/jpeg,image/webp"
              onChange={handleFileInput}
              className="hidden-file-input"
              id="profileImage"
            />
            <button
              type="button"
              className="btn btn-outline btn-sm"
              onClick={() => fileInputRef.current?.click()}
            >
              Upload Photo
            </button>
            {previewUrl && (
              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  if (fileInputRef.current) fileInputRef.current.value = '';
                  onClearFile();
                }}
              >
                Use Avatar
              </button>
            )}
          </div>
          {uploadedFileName && (
            <p className="avatar-file-name">Selected file: {uploadedFileName}</p>
          )}
        </div>
      </div>

      <p className="avatar-grid-label">Or choose an avatar:</p>
      <div className="avatar-grid">
        {PRESET_AVATARS.map((avatar) => {
          const isSelected = !previewUrl && selectedAvatar === avatar.url;
          return (
            <button
              key={avatar.id}
              type="button"
              className={`avatar-option ${isSelected ? 'selected' : ''}`}
              onClick={() => {
                if (fileInputRef.current) fileInputRef.current.value = '';
                onSelectAvatar(avatar.url);
              }}
              aria-label={`Choose ${avatar.label}`}
            >
              <img src={avatar.url} alt={avatar.label} />
            </button>
          );
        })}
      </div>
    </div>
  );
}

export { PRESET_AVATARS };
export default AvatarPicker;
