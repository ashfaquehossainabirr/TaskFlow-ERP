import ThemeToggle from '../components/ThemeToggle';
import {
  IconLock,
  IconReceipt,
  IconBanknote,
  IconBriefcase,
  IconCheck,
  IconX,
  IconClipboardCheck,
} from '../components/icons/SidebarIcons';

const CONTAINS = [
  {
    icon: IconReceipt,
    title: 'Invoices & billing',
    text: 'Client names, billing addresses, line items, rates, taxes, discounts and payment status.',
  },
  {
    icon: IconBanknote,
    title: 'Payroll & payslips',
    text: 'Employee details, salary components, bonuses, deductions and payment records.',
  },
  {
    icon: IconBriefcase,
    title: 'Business records',
    text: 'Project, client and financial information that belongs to the issuing company.',
  },
];

const DOS = ['Keep it in a secure place', 'Share it only with authorised people', 'Delete your copy when it is no longer needed'];
const DONTS = ['Forward, post or upload it publicly', 'Copy, alter or reproduce its contents', 'Use the information for any other purpose'];

export default function Confidential() {
  return (
    <div className="cf-page">
      <header className="cf-top">
        <div className="cf-brand">
          <div className="cf-logo">T</div>
          <span className="cf-wordmark">
            TaskFlow
            <span className="cf-wordmark-sup">ERP</span>
          </span>
        </div>
        <ThemeToggle compact />
      </header>

      <main className="cf-main">
        <section className="cf-hero">
          <div className="cf-hero-glow" />
          <div className="cf-hero-icon">
            <IconLock size={28} />
          </div>
          <p className="cf-eyebrow mono">Confidential document</p>
          <h1 className="cf-title">This document is confidential.</h1>
          <p className="cf-lead">And, this document is generated from the Taskflow Dashboard.</p>
          <p className="cf-sub">
            You are seeing this page because you scanned the QR code printed on a document issued from the TaskFlow ERP system.
            The document is intended only for its named recipient and for authorised use.
          </p>
          <span className="cf-chip mono">
            <IconClipboardCheck size={14} /> Issued by the TaskFlow Dashboard
          </span>
        </section>

        <section className="cf-section">
          <h2 className="cf-h2">What this document may contain</h2>
          <div className="cf-grid">
            {CONTAINS.map(({ icon: Icon, title, text }) => (
              <article key={title} className="cf-card">
                <span className="cf-card-icon">
                  <Icon size={20} />
                </span>
                <h3 className="cf-h3">{title}</h3>
                <p className="cf-p">{text}</p>
              </article>
            ))}
          </div>
        </section>

        <section className="cf-section">
          <h2 className="cf-h2">How to handle it</h2>
          <div className="cf-rules">
            <div className="cf-rule cf-rule-do">
              <h3 className="cf-rule-title">Please</h3>
              <ul className="cf-list">
                {DOS.map((item) => (
                  <li key={item}>
                    <span className="cf-bullet cf-bullet-do">
                      <IconCheck size={13} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
            <div className="cf-rule cf-rule-dont">
              <h3 className="cf-rule-title">Please do not</h3>
              <ul className="cf-list">
                {DONTS.map((item) => (
                  <li key={item}>
                    <span className="cf-bullet cf-bullet-dont">
                      <IconX size={13} />
                    </span>
                    {item}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </section>

        <section className="cf-notice">
          <h2 className="cf-h3" style={{ marginBottom: 6 }}>
            Received this by mistake?
          </h2>
          <p className="cf-p" style={{ margin: 0 }}>
            If this document was not meant for you, please stop reading, do not share it, let the sender know, and delete or destroy
            your copy.
          </p>
        </section>
      </main>

      <footer className="cf-footer mono">
        <span>Generated from the Taskflow Dashboard</span>
        <span>Confidential &middot; Authorised use only</span>
      </footer>

      <style>{css}</style>
    </div>
  );
}

const css = `
  .cf-page {
    min-height: 100vh;
    display: flex;
    flex-direction: column;
    color: var(--text-primary);
    background:
      radial-gradient(circle at 15% 0%, rgba(79,216,224,0.12), transparent 40%),
      radial-gradient(circle at 90% 100%, rgba(74,158,255,0.10), transparent 40%),
      var(--bg-void);
  }
  .cf-top {
    width: 100%;
    max-width: 1040px;
    margin: 0 auto;
    padding: 20px 24px;
    display: flex;
    align-items: center;
    justify-content: space-between;
  }
  .cf-brand { display: flex; align-items: center; gap: 10px; }
  .cf-logo {
    width: 32px; height: 32px; border-radius: 8px;
    background: linear-gradient(135deg, var(--accent-cyan), var(--status-progress));
    display: flex; align-items: center; justify-content: center;
    font-family: var(--font-mono); font-weight: 700; color: var(--text-on-accent);
  }
  .cf-wordmark { position: relative; display: inline-block; font-family: var(--font-display); font-weight: 700; font-size: 19px; }
  .cf-wordmark-sup {
    position: absolute; top: -2px; right: -22px;
    font-family: var(--font-mono); font-weight: 700; font-size: 9px;
    letter-spacing: 0.04em; color: var(--text-secondary); line-height: 1;
  }
  .cf-main {
    width: 100%; max-width: 1040px; margin: 0 auto; padding: 8px 24px 40px;
    display: flex; flex-direction: column; gap: 40px; flex: 1;
  }

  /* Hero */
  .cf-hero {
    position: relative; overflow: hidden; text-align: center;
    background: var(--bg-panel); border: 1px solid var(--border-hairline);
    border-radius: 20px; padding: clamp(28px, 6vw, 64px) clamp(20px, 5vw, 56px);
  }
  .cf-hero-glow {
    position: absolute; inset: 0; pointer-events: none;
    background: radial-gradient(circle at 50% 0%, rgba(79,216,224,0.14), transparent 55%);
  }
  .cf-hero > * { position: relative; }
  .cf-hero-icon {
    width: 64px; height: 64px; margin: 0 auto 20px; border-radius: 50%;
    display: flex; align-items: center; justify-content: center;
    color: var(--accent-cyan); background: var(--bg-inset); border: 1px solid var(--accent-cyan-dim);
  }
  .cf-eyebrow {
    color: var(--accent-cyan); font-size: 12.5px; letter-spacing: 0.08em;
    text-transform: uppercase; margin: 0 0 12px;
  }
  .cf-title {
    font-family: var(--font-display); font-weight: 700; letter-spacing: -0.01em;
    font-size: clamp(26px, 5vw, 44px); line-height: 1.15; margin: 0 0 14px;
  }
  .cf-lead {
    font-size: clamp(16px, 2.2vw, 19px); line-height: 1.5; color: var(--text-primary);
    margin: 0 auto 14px; max-width: 680px;
  }
  .cf-sub {
    font-size: clamp(14px, 1.8vw, 15.5px); line-height: 1.7; color: var(--text-secondary);
    margin: 0 auto 22px; max-width: 620px;
  }
  .cf-chip {
    display: inline-flex; align-items: center; gap: 6px; padding: 7px 14px; border-radius: 999px;
    font-size: 12px; color: var(--accent-cyan); border: 1px solid var(--accent-cyan-dim); background: var(--bg-inset);
  }

  /* Sections */
  .cf-section { display: flex; flex-direction: column; gap: 16px; }
  .cf-h2 { font-family: var(--font-display); font-size: clamp(19px, 2.6vw, 24px); font-weight: 700; margin: 0; }
  .cf-h3 { font-family: var(--font-display); font-size: 16.5px; font-weight: 700; margin: 0 0 6px; }
  .cf-p { font-size: 14.5px; line-height: 1.65; color: var(--text-secondary); margin: 0; }
  .cf-grid { display: grid; grid-template-columns: repeat(3, 1fr); gap: 16px; }
  .cf-card {
    background: var(--bg-panel); border: 1px solid var(--border-hairline-soft);
    border-radius: 14px; padding: 22px;
  }
  .cf-card-icon {
    width: 40px; height: 40px; border-radius: 10px; margin-bottom: 14px;
    display: flex; align-items: center; justify-content: center;
    color: var(--accent-cyan); background: var(--bg-inset); border: 1px solid var(--border-hairline-soft);
  }

  /* Rules */
  .cf-rules { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; }
  .cf-rule {
    background: var(--bg-panel); border: 1px solid var(--border-hairline-soft);
    border-radius: 14px; padding: 22px;
  }
  .cf-rule-do { border-top: 3px solid var(--status-delivered); }
  .cf-rule-dont { border-top: 3px solid var(--status-cancelled); }
  .cf-rule-title { font-family: var(--font-display); font-size: 16.5px; font-weight: 700; margin: 0 0 14px; }
  .cf-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 12px; }
  .cf-list li { display: flex; align-items: flex-start; gap: 10px; font-size: 14.5px; line-height: 1.5; color: var(--text-secondary); }
  .cf-bullet {
    flex: none; width: 22px; height: 22px; border-radius: 50%; margin-top: 1px;
    display: flex; align-items: center; justify-content: center;
  }
  .cf-bullet-do { color: var(--status-delivered); background: rgba(63,185,120,0.14); }
  .cf-bullet-dont { color: var(--status-cancelled); background: rgba(239,100,97,0.14); }

  /* Notice + footer */
  .cf-notice {
    background: var(--bg-inset); border: 1px dashed var(--border-hairline);
    border-radius: 14px; padding: 20px 22px;
  }
  .cf-footer {
    width: calc(100% - 48px); max-width: 992px; margin: 0 auto; padding: 20px 0 28px;
    display: flex; justify-content: space-between; gap: 8px 16px; flex-wrap: wrap;
    font-size: 11.5px; color: var(--text-muted); border-top: 1px solid var(--border-hairline-soft);
  }

  /* Tablet */
  @media (max-width: 900px) {
    .cf-grid { grid-template-columns: 1fr 1fr; }
    .cf-grid .cf-card:last-child { grid-column: 1 / -1; }
  }
  /* Mobile */
  @media (max-width: 600px) {
    .cf-top { padding: 14px 16px; }
    .cf-main { padding: 4px 16px 28px; gap: 28px; }
    .cf-grid, .cf-rules { grid-template-columns: 1fr; }
    .cf-grid .cf-card:last-child { grid-column: auto; }
    .cf-card, .cf-rule { padding: 18px; }
    .cf-footer { width: calc(100% - 32px); padding: 16px 0 24px; flex-direction: column; }
  }
`;
