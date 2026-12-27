import { FoxMascot } from './Mascot';

// Printable Course Completion Certificate (pure React + window.print(), zero extra libraries).
// Appears automatically whenever a student passes a course's Final Assessment.
function CompletionCertificate({
  studentName = 'Student',
  courseTitle = 'Course',
  courseCategory = '',
  instructorName = '',
  scorePercentage = 0,
  scoreFraction = '',
  completedAt = null,
  resultId = '',
}) {
  const dateObj = completedAt ? new Date(completedAt) : new Date();
  const formattedDate = dateObj.toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

  // Short deterministic certificate ID derived from MongoDB result ID
  const shortId = String(resultId || Date.now().toString(16))
    .slice(-8)
    .toUpperCase();
  const certCode = `LIT-${shortId.slice(0, 4)}-${shortId.slice(4)}`;

  const handlePrint = () => {
    window.print();
  };

  return (
    <div className="certificate-section">
      <div className="certificate-toolbar no-print">
        <div>
          <h3>Course Completion Certificate Unlocked!</h3>
          <p className="mini-subtext">
            Save it as a PDF or print directly — only the certificate will print.
          </p>
        </div>
        <button
          type="button"
          className="btn btn-primary btn-sm"
          onClick={handlePrint}
        >
          Print / Save as PDF
        </button>
      </div>

      <article className="certificate-paper" id="learnit-certificate">
        <div className="certificate-border-inner">
          {/* Top Brand Header */}
          <div className="cert-header">
            <div className="cert-brand">
              <span className="cert-logo-badge" aria-hidden="true">
                <svg
                  width="22"
                  height="22"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                >
                  <path d="M22 10 12 5 2 10l10 5 10-5Z" />
                  <path d="M6 12v5c0 1.66 2.69 3 6 3s6-1.34 6-3v-5" />
                </svg>
              </span>
              <span className="cert-brand-name">
                Learn<span className="accent">IT</span>
              </span>
            </div>
            <span className="cert-id">ID: {certCode}</span>
          </div>

          {/* Center Diploma Content */}
          <div className="cert-body">
            <span className="cert-eyebrow">Certificate of Completion</span>
            <p className="cert-intro">This proudly certifies that</p>
            <h2 className="cert-student-name">{studentName}</h2>
            <p className="cert-intro">
              has successfully completed all topics and passed the Final Assessment for
            </p>
            <h3 className="cert-course-title">{courseTitle}</h3>
            {courseCategory && (
              <span className="cert-category-pill">{courseCategory}</span>
            )}
          </div>

          {/* Verified Achievement Stats */}
          <div className="cert-meta-grid">
            <div className="cert-meta-box">
              <span className="cert-meta-label">Final Score</span>
              <strong>
                {scorePercentage}%{scoreFraction ? ` (${scoreFraction})` : ''}
              </strong>
            </div>
            <div className="cert-meta-box">
              <span className="cert-meta-label">Date Awarded</span>
              <strong>{formattedDate}</strong>
            </div>
            <div className="cert-meta-box">
              <span className="cert-meta-label">Instructor</span>
              <strong>{instructorName || 'LearnIT Faculty'}</strong>
            </div>
          </div>

          {/* Bottom Seal & Signature Row */}
          <div className="cert-footer">
            <div className="cert-signature">
              <div className="cert-sig-line">LearnIT Academic Board</div>
              <span className="cert-sig-sub">Verified Digital Credential</span>
            </div>

            <div className="cert-seal-wrap">
              <FoxMascot mood="trophy" size={76} className="cert-seal-mascot" />
              <span className="cert-seal-label">Honors Verified</span>
            </div>

            <div className="cert-signature right">
              <div className="cert-sig-line">
                {instructorName || 'Lead Instructor'}
              </div>
              <span className="cert-sig-sub">Course Instructor</span>
            </div>
          </div>
        </div>
      </article>
    </div>
  );
}

export default CompletionCertificate;
