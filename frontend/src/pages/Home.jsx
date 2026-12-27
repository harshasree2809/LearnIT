import { Link } from 'react-router-dom';
import FeatureCard from '../components/FeatureCard';
import { CatMascot, FoxMascot, FloatingDecor } from '../components/Mascot';
import { getSavedUser, getDashboardPath } from '../utils/auth';

const features = [
  {
    title: 'AI Quiz Generator',
    description: 'Create MCQs with AI. Instructors review and approve before students see them.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l1.9 4.6L18.5 9.5l-4.6 1.9L12 16l-1.9-4.6L5.5 9.5l4.6-1.9L12 3z" />
        <path d="M19 16l.8 2.2L22 19l-2.2.8L19 22l-.8-2.2L16 19l2.2-.8L19 16z" />
      </svg>
    ),
  },
  {
    title: 'Smart Retake Rules',
    description: 'Below 50% waits 10 hours. 50–79% retries anytime. 80%+ is mastered.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 12a9 9 0 1 1-2.64-6.36" />
        <polyline points="21 3 21 9 15 9" />
      </svg>
    ),
  },
  {
    title: 'Final Assessment',
    description: 'Unlocks after all topics. One try per round — failing restarts from Topic 1.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
        <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
        <path d="M4 22h16" />
        <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
        <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
        <path d="M18 2H6v7a6 6 0 0 0 12 0V2Z" />
      </svg>
    ),
  },
  {
    title: 'Safe Quiz Timer',
    description: 'Your countdown and saved answers stay safe even if you refresh the page.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2 2" />
        <path d="M9 2h6" />
      </svg>
    ),
  },
  {
    title: 'AI Study Tips',
    description: 'Helpful tips for every score — study guides under 80% and praise above 80%.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M9 18h6" />
        <path d="M10 22h4" />
        <path d="M12 2a7 7 0 0 0-4 12.74c.54.44 1 1.07 1 1.76V17h6v-.5c0-.69.46-1.32 1-1.76A7 7 0 0 0 12 2Z" />
      </svg>
    ),
  },
  {
    title: 'Easy Analytics & CSV',
    description: 'Track real scores, weak topics, and export clean class reports in one click.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <line x1="18" y1="20" x2="18" y2="10" />
        <line x1="12" y1="20" x2="12" y2="4" />
        <line x1="6" y1="20" x2="6" y2="14" />
      </svg>
    ),
  },
  {
    title: 'Open Live Classes',
    description: 'Join live YouTube, Meet, or Zoom Q&A talks — open to every student.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <rect x="2" y="6" width="15" height="12" rx="2.5" />
        <path d="m17 10 5-3v10l-5-3Z" />
      </svg>
    ),
  },
  {
    title: 'Chat & Alerts',
    description: 'Message teachers, join course chats, and get instant enrollment alerts.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
      </svg>
    ),
  },
  {
    title: 'Top Instructors',
    description: 'Find approved teachers and popular courses ranked by student enrollments.',
    icon: (
      <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    ),
  },
];

const steps = [
  {
    number: 1,
    title: 'Learn',
    description:
      'Discover published courses, explore topics with PDFs, videos, and notes, and mark each one read.',
  },
  {
    number: 2,
    title: 'Practice',
    description:
      'Attempt timed topic quizzes with refresh-safe timers and instructor-approved AI questions.',
  },
  {
    number: 3,
    title: 'Analyze',
    description:
      'Get instant automatic grading, topic-wise breakdowns, and clear weak-topic alerts under 50%.',
  },
  {
    number: 4,
    title: 'Master',
    description:
      'Follow encouraging study tips, earn 80%+ mastery on topic quizzes, and pass the Final Assessment.',
  },
];

const roles = [
  {
    key: 'admin',
    title: 'Admin',
    mascotType: 'fox',
    mascotMood: 'glasses',
    description:
      'Approve or reject instructors, manage active users, oversee every course, and track platform-wide stats.',
    buttonText: 'Admin Login',
    path: '/login/admin',
  },
  {
    key: 'instructor',
    title: 'Instructor',
    mascotType: 'cat',
    mascotMood: 'star',
    description:
      'Build courses, upload topic resources, review AI quizzes, host open live sessions, and chat with students.',
    buttonText: 'Instructor Login',
    path: '/login/instructor',
  },
  {
    key: 'student',
    title: 'Student',
    mascotType: 'fox',
    mascotMood: 'peek',
    description:
      'Enroll in courses, mark topics read, attempt smart quizzes, join live Q&As, and grow with AI recommendations.',
    buttonText: 'Student Login',
    path: '/login/student',
  },
];

const marqueeItems = [
  {
    label: 'AI-Powered Quizzes',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 3l1.9 5.8a2 2 0 0 0 1.3 1.3L21 12l-5.8 1.9a2 2 0 0 0-1.3 1.3L12 21l-1.9-5.8a2 2 0 0 0-1.3-1.3L3 12l5.8-1.9a2 2 0 0 0 1.3-1.3Z" />
      </svg>
    ),
  },
  {
    label: 'Video Lessons',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <polygon points="6 4 20 12 6 20 6 4" />
      </svg>
    ),
  },
  {
    label: 'Refresh-Safe Timer',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="13" r="8" />
        <path d="M12 9v4l2.5 1.5" />
        <path d="M9 2h6" />
      </svg>
    ),
  },
  {
    label: 'Personalized Tips',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M12 2a7 7 0 0 0-4 12.7c.6.5 1 1.2 1 2V18h6v-1.3c0-.8.4-1.5 1-2A7 7 0 0 0 12 2Z" />
        <path d="M9 22h6" />
      </svg>
    ),
  },
  {
    label: 'Live Q&A Sessions',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2Z" />
      </svg>
    ),
  },
  {
    label: 'Verified Certificates',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="8" r="5" />
        <path d="M8.5 13 7 22l5-3 5 3-1.5-9" />
      </svg>
    ),
  },
  {
    label: 'Bite-Sized Topics',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
        <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2Z" />
      </svg>
    ),
  },
  {
    label: 'Smart Retake Rules',
    icon: (
      <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="12" cy="12" r="9" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    ),
  },
];

function Home() {
  const currentUser = getSavedUser();
  const dashboardPath = currentUser ? getDashboardPath(currentUser.role) : '/login';

  return (
    <div>
      {/* Hero Section */}
      <section className="hero hero-learnit">
        <FloatingDecor variant="hero" />
        <div className="container hero-grid-learnit">
          <div className="hero-content">
            <span className="hero-pill">LearnIT &bull; Learn, Quiz &amp; Grow</span>
            <h1>
              Where Curiosity
              <br />
              <span className="hero-gradient-text">Meets Smart AI</span>
            </h1>
            <p className="hero-subtitle">
              Read at your pace, practice with smart quizzes, earn cute
              certificates, and watch your skills shine every day.
            </p>
            <div className="hero-actions">
              <Link to={dashboardPath} className="btn btn-primary">
                {currentUser ? 'Go to Dashboard →' : 'Get Started →'}
              </Link>
              <a href="#features" className="btn btn-secondary">
                Explore Features
              </a>
            </div>
            <div className="hero-highlights">
              <span className="hero-highlight-item">
                <span className="hero-dot" aria-hidden="true" />
                Bite-Sized Lessons
              </span>
              <span className="hero-highlight-item">
                <span className="hero-dot" aria-hidden="true" />
                Friendly Quizzes
              </span>
              <span className="hero-highlight-item">
                <span className="hero-dot" aria-hidden="true" />
                Instant Certificates
              </span>
            </div>
          </div>

          <div className="hero-mascot-stage">
            <div className="hero-mascot-halo hero-mascot-art-halo">
              <CatMascot mood="study" size={292} />
            </div>
            <span className="hero-mascot-badge">Your AI Study Companion</span>
          </div>
        </div>
      </section>

      {/* Sleek Infinite Scrolling Marquee Ribbon */}
      <section className="landing-strip-wrap" aria-label="Platform highlights">
        <div className="container">
          <div className="landing-marquee-card">
            <div className="landing-marquee-viewport">
              <div className="landing-marquee-track">
                {[...marqueeItems, ...marqueeItems].map((item, idx) => (
                  <span
                    key={`${item.label}-${idx}`}
                    className="marquee-item"
                    aria-hidden={idx >= marqueeItems.length ? 'true' : undefined}
                  >
                    <span className="marquee-icon-chip" aria-hidden="true">
                      {item.icon}
                    </span>
                    <span className="marquee-text">{item.label}</span>
                    <span className="marquee-sep" aria-hidden="true" />
                  </span>
                ))}
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section id="features" className="section">
        <div className="container">
          <div className="section-header-with-mascot">
            <div className="section-header" style={{ marginBottom: 0 }}>
              <span className="section-label">Features</span>
              <h2>Everything built for real learning growth</h2>
              <p>
                From instructor-approved AI MCQs to live Q&amp;A talks and smart
                mastery rules — every feature works together in one database.
              </p>
            </div>
            <div className="section-corner-mascot">
              <CatMascot mood="star" size={132} />
            </div>
          </div>
          <div className="grid-3">
            {features.map((feature) => (
              <FeatureCard
                key={feature.title}
                icon={feature.icon}
                title={feature.title}
                description={feature.description}
              />
            ))}
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="section section-subtle">
        <div className="container">
          <div className="section-header-with-mascot reverse">
            <div className="section-corner-mascot">
              <CatMascot mood="sleep" size={146} />
            </div>
            <div className="section-header" style={{ marginBottom: 0 }}>
              <span className="section-label">How It Works</span>
              <h2>Four simple steps from topic to mastery</h2>
              <p>
                A thoughtful learning loop that encourages review instead of
                guesswork — and rewards real understanding.
              </p>
            </div>
          </div>
          <div className="grid-4">
            {steps.map((step) => (
              <article key={step.number} className="card step-card">
                <div className="step-number">{step.number}</div>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      {/* About Section */}
      <section id="about" className="section">
        <div className="container about-grid">
          <div>
            <span className="section-label">About LearnIT</span>
            <h2
              style={{
                fontSize: '2rem',
                fontWeight: 800,
                marginBottom: '14px',
                letterSpacing: '-0.02em',
              }}
            >
              Built for clarity, real mastery, and steady growth
            </h2>
            <p style={{ color: 'var(--text-body)', marginBottom: '22px' }}>
              LearnIT connects administrators, instructors, and students inside one
              clean MERN platform — blending friendly design with strict backend
              business rules so every score actually means something.
            </p>
            <ul className="about-list">
              <li>
                <span className="about-check" aria-hidden="true">&#10003;</span>
                <span>Admins verify instructors, oversee all courses, and monitor live counts.</span>
              </li>
              <li>
                <span className="about-check" aria-hidden="true">&#10003;</span>
                <span>Instructors organize topics, review Gemini AI questions, host live sessions, and export CSV reports.</span>
              </li>
              <li>
                <span className="about-check" aria-hidden="true">&#10003;</span>
                <span>Students enjoy refresh-safe quizzes, warm recommendations below 50%, and clear mastery goals.</span>
              </li>
            </ul>
          </div>

          <div className="about-panel about-panel-mascot">
            <div className="about-mascot-stage">
              <FoxMascot mood="trophy" size={142} />
            </div>
            <h3>Why Smart Rules + AI Matter</h3>
            <p>
              Most quiz apps show a score and move on. LearnIT pairs human-approved
              AI questions with real topic tracking — giving learners a calm
              10-hour review pause under 50%, instant retries from 50–79%, and a
              true trophy moment when they master every concept.
            </p>
          </div>
        </div>
      </section>

      {/* Roles Section */}
      <section className="section section-subtle">
        <div className="container">
          <div className="section-header">
            <span className="section-label">Platform Roles</span>
            <h2>Pick the workspace made for you</h2>
            <p>
              Three focused portals powered by the same live courses, messages,
              live sessions, and real MongoDB analytics.
            </p>
          </div>
          <div className="grid-3">
            {roles.map((role) => {
              const isCurrentRole = currentUser?.role === role.key;
              return (
                <article key={role.title} className="card role-card role-card-mascot">
                  <div className="role-mascot-bubble">
                    {role.mascotType === 'cat' ? (
                      <CatMascot mood={role.mascotMood} size={102} />
                    ) : (
                      <FoxMascot mood={role.mascotMood} size={98} />
                    )}
                  </div>
                  <div className="card-body">
                    <h3>{role.title}</h3>
                    <p>{role.description}</p>
                  </div>
                  {currentUser ? (
                    isCurrentRole ? (
                      <Link
                        to={dashboardPath}
                        className="btn btn-primary btn-full"
                      >
                        Open {role.title} Dashboard
                      </Link>
                    ) : (
                      <Link
                        to={dashboardPath}
                        className="btn btn-secondary btn-full"
                      >
                        Signed in as {currentUser.role}
                      </Link>
                    )
                  ) : (
                    <Link to={role.path} className="btn btn-outline btn-full">
                      {role.buttonText}
                    </Link>
                  )}
                </article>
              );
            })}
          </div>
        </div>
      </section>

      {/* Call-to-Action Section */}
      <section className="cta-section">
        <div className="container">
          <div className="cta-box cta-box-mascots">
            <div className="cta-side-mascot left">
              <CatMascot mood="star" size={118} />
            </div>
            <div className="cta-center-content">
              <h2>Ready to make learning smarter?</h2>
              <p>
                {currentUser
                  ? 'Jump straight back into your dashboard to continue your journey.'
                  : 'Choose your role and explore your cozy LearnIT workspace today.'}
              </p>
              <Link to={dashboardPath} className="btn btn-white">
                {currentUser ? 'Go to Dashboard' : 'Get Started'}
              </Link>
            </div>
            <div className="cta-side-mascot right">
              <FoxMascot mood="trophy" size={118} />
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

export default Home;
