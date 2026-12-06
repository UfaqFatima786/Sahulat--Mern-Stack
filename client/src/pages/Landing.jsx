import { Link } from 'react-router-dom';
import ParticlesBackground from '../components/ParticlesBackground';

const categories = [
  { icon: '⌂', title: 'Home services', detail: 'Repairs, cleaning and everyday home help.' },
  { icon: '✚', title: 'Health & wellness', detail: 'Care and wellness services at your doorstep.' },
  { icon: '✦', title: 'Tutoring', detail: 'Find local tutors for the subjects that matter.' },
];

const steps = [
  { number: '01', title: 'Choose a service', detail: 'Browse trusted help for your home, health or learning.' },
  { number: '02', title: 'Pick a time', detail: 'Choose an available one-hour slot that works for you.' },
  { number: '03', title: 'Follow every update', detail: 'Track your booking and get notified as it progresses.' },
];

export default function Landing({ theme }) {
  return (
    <div className="public-landing">
      <section className="home-hero landing-hero">
        <ParticlesBackground theme={theme} embedded />
        <div className="hero-copy landing-copy">
          <span className="hero-eyebrow"><span className="status-pulse" /> YOUR CITY, TAKEN CARE OF</span>
          <h1>Good help.<br /><span>Right at home.</span></h1>
          <p>Book trusted home, health and tutoring professionals in a few easy steps. Local care, made simple.</p>
          <div className="landing-actions">
            <Link to="/register" className="hero-cta">Create your account <span aria-hidden="true">→</span></Link>
            <Link to="/login" className="landing-login-link">Already with us? <b>Sign in</b></Link>
          </div>
          <div className="hero-proof">
            <span className="proof-avatars"><i>⌂</i><i>✚</i><i>✦</i></span>
            <span><b>Good people, close by.</b><small>Home · Health · Tutoring</small></span>
          </div>
        </div>
        <div className="hero-art landing-art" aria-hidden="true">
          <div className="hero-glow" />
          <div className="hero-ring ring-a" />
          <div className="hero-ring ring-b" />
          <div className="hero-center"><span>✳</span><b>SAHULAT</b><small>Here when you need us</small></div>
          <div className="hero-float float-top"><span className="float-icon icon-coral">⌂</span><span><b>Home services</b><small>Reliable help, nearby</small></span><i>✓</i></div>
          <div className="hero-float float-bottom"><span className="float-icon icon-orange">✚</span><span><b>Health & wellness</b><small>Care comes to you</small></span></div>
          <span className="art-spark art-spark-a">✦</span>
          <span className="art-spark art-spark-b">✳</span>
        </div>
        <div className="hero-footer">
          <span><b>01</b> verified professionals</span>
          <span><b>02</b> simple booking</span>
          <span><b>03</b> updates at every step</span>
        </div>
      </section>

      <section className="landing-section" data-reveal>
        <div className="landing-section-heading">
          <span className="section-kicker">LOCAL HELP, ALL IN ONE PLACE</span>
          <h2 className="section-title">What can we help with?</h2>
          <p>Find the right support for your everyday needs.</p>
        </div>
        <div className="landing-category-grid">
          {categories.map((category, index) => (
            <article key={category.title} className={`card landing-category-card category-mark-${index + 1}`}>
              <span className="category-mark">{category.icon}</span>
              <h3>{category.title}</h3>
              <p>{category.detail}</p>
              <Link to="/register">Explore services <span aria-hidden="true">→</span></Link>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-section landing-how" data-reveal>
        <div className="landing-section-heading">
          <span className="section-kicker">A FEW SIMPLE STEPS</span>
          <h2 className="section-title">Getting help feels easy.</h2>
        </div>
        <div className="landing-steps">
          {steps.map((step) => (
            <article key={step.number} className="landing-step">
              <span>{step.number}</span>
              <h3>{step.title}</h3>
              <p>{step.detail}</p>
            </article>
          ))}
        </div>
      </section>

      <section className="landing-bottom-cta" data-reveal>
        <div>
          <span className="section-kicker">READY WHEN YOU ARE</span>
          <h2>Make room for what matters.</h2>
          <p>Start with Sahulat and find trusted help in your neighbourhood.</p>
        </div>
        <div className="landing-actions">
          <Link to="/register" className="hero-cta">Get started <span aria-hidden="true">→</span></Link>
          <Link to="/login" className="landing-login-link">Sign in</Link>
        </div>
      </section>
    </div>
  );
}
