import './StatusModal.css';

const StatusModal = ({ status, successMsg = 'Transmission complete.', errorMsg = 'Signal disrupted.' }) => {
  if (status === 'idle') return null;

  return (
    <div className="status-modal-overlay" role="status" aria-live="polite">
      <div className={`status-modal-box ${status}`}>
        {status === 'loading' && <div className="loader-spinner" />}
        {status === 'success' && (
          <div className="modal-content">
            <span className="status-modal-icon status-modal-icon--success" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            </span>
            <p>{successMsg}</p>
          </div>
        )}
        {status === 'error' && (
          <div className="modal-content">
            <span className="status-modal-icon status-modal-icon--error" aria-hidden="true">
              <svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
            </span>
            <p>{errorMsg}</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default StatusModal;
