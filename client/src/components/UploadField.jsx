import { useEffect, useId, useState } from 'react';

const EMPTY_FILES = [];

export default function UploadField({
  label,
  description,
  accept = 'image/jpeg,image/png,image/webp',
  multiple = false,
  maxFiles = 1,
  fileTypesText = 'JPG, PNG or WebP · up to 1 MB each',
  files = EMPTY_FILES,
  onChange,
  disabled = false,
}) {
  const id = useId();
  const [previews, setPreviews] = useState([]);
  const [error, setError] = useState('');

  useEffect(() => {
    const urls = files.map((file) => (file.type.startsWith('image/') ? URL.createObjectURL(file) : null));
    setPreviews(urls);
    return () => urls.filter(Boolean).forEach((url) => URL.revokeObjectURL(url));
  }, [files]);

  const selectFiles = (event) => {
    const selected = Array.from(event.currentTarget.files || []);
    event.currentTarget.value = '';
    if (selected.length > maxFiles) {
      setError(`Choose up to ${maxFiles} file${maxFiles === 1 ? '' : 's'}.`);
      return;
    }
    if (selected.some((file) => file.size > 1024 * 1024)) {
      setError('Each file must be 1 MB or smaller.');
      return;
    }
    setError('');
    onChange(selected);
  };

  const removeFile = (index) => onChange(files.filter((file, fileIndex) => fileIndex !== index));

  return (
    <div className="upload-field">
      <label className="label" htmlFor={id}>{label}</label>
      {description && <p className="upload-description">{description}</p>}
      <label className={`upload-dropzone ${disabled ? 'is-disabled' : ''}`} htmlFor={id}>
        <input id={id} type="file" accept={accept} multiple={multiple} disabled={disabled} onChange={selectFiles} />
        <span className="upload-icon" aria-hidden="true">↑</span>
        <span><b>Choose {multiple ? 'files' : 'a file'}</b><small>{fileTypesText}</small></span>
      </label>
      {error && <p className="err" role="alert">{error}</p>}
      {files.length > 0 && (
        <div className="upload-previews">
          {files.map((file, index) => (
            <div className="upload-preview" key={`${file.name}-${file.lastModified}-${index}`}>
              {previews[index] ? <img src={previews[index]} alt={`Preview of ${file.name}`} /> : <span className="upload-file-icon">PDF</span>}
              <span className="upload-file-name" title={file.name}>{file.name}</span>
              <button type="button" aria-label={`Remove ${file.name}`} onClick={() => removeFile(index)} disabled={disabled}>×</button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
