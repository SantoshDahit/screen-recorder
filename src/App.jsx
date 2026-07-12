import { useState } from "react";
import ScreenRecorder from "../recorder";

const features = [
  {
    title: "Private by design",
    desc: "The video is produced in your browser with the MediaRecorder API. Nothing is uploaded, ever — there is no server to upload to.",
  },
  {
    title: "Screen, camera, or both",
    desc: "Capture your screen with a webcam overlay in the corner, or record either one on its own.",
  },
  {
    title: "Vertical, square, up to 4K",
    desc: "Record at 720p, 1080p or 4K — in 16:9, vertical 9:16 for TikTok, Reels and Shorts, or square 1:1. The screen sits on a blurred backdrop, nothing gets cut off.",
  },
  {
    title: "MP4 and WebM",
    desc: "Downloads as MP4 where the browser supports it, WebM otherwise. Both open in any editor.",
  },
  {
    title: "Region capture",
    desc: "Record the whole screen, or drag out a region and record just that part.",
  },
  {
    title: "Nothing to install",
    desc: "No extension, no desktop app, no account. Works in Chrome, Edge and Brave today.",
  },
];

const steps = [
  { n: "01", title: "Choose a mode", desc: "Screen with camera overlay, screen only, or camera only." },
  { n: "02", title: "Pick a quality", desc: "720p, 1080p, or 4K. Turn the mic on if you want narration." },
  { n: "03", title: "Hit record", desc: "The browser asks which screen or window to share. Pick one, done." },
  { n: "04", title: "Download", desc: "Stop, preview, and save the file straight to your machine." },
];

export default function App() {
  const [legalModal, setLegalModal] = useState(null); // "terms" | "privacy" | null

  const scrollToRecorder = () => {
    document.getElementById("recorder")?.scrollIntoView({ behavior: "smooth" });
  };
  const scrollToHow = () => {
    document.getElementById("how")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div className="page">
      {/* Nav */}
      <header className="container nav">
        <div className="wordmark">
          <span className="rec-dot" aria-hidden="true" />
          CodeCast
        </div>
        <nav className="nav-links">
          <button className="text-link" onClick={scrollToHow}>How it works</button>
          <button className="text-link" onClick={() => setLegalModal("privacy")}>Privacy</button>
          <button className="btn btn-small" onClick={scrollToRecorder}>Record</button>
        </nav>
      </header>

      <div className="container rule" role="presentation" />

      {/* Hero */}
      <section className="container hero">
        <p className="eyebrow">Free · Runs in your browser · Nothing uploads</p>
        <h1>
          A screen recorder that
          <br />
          stays <em>out of your way.</em>
        </h1>
        <p className="lede">
          Record your screen — with your camera, your mic, or neither.
          Everything happens in this tab, and the file lands on your machine.
          No account, no watermark, no time limit.
        </p>
        <div className="hero-actions">
          <button className="btn btn-primary" onClick={scrollToRecorder}>
            Open the recorder
          </button>
          <button className="text-link arrow-link" onClick={scrollToHow}>
            See how it works ↓
          </button>
        </div>
        <p className="fine-print mono">Works in Chrome, Edge and Brave. Firefox and Safari support most features.</p>
      </section>

      <div className="container hero-strip mono" aria-hidden="true">
        <span>screen + camera / 1080p / mic on</span>
        <span className="live"><span className="rec-dot blink" /> REC 00:12:47</span>
      </div>

      {/* Features */}
      <section className="container section">
        <p className="section-label mono">01 — What it does</p>
        <h2>Everything you need, nothing you don&rsquo;t.</h2>
        <div className="feature-grid">
          {features.map((f, i) => (
            <div key={f.title} className="feature">
              <span className="feature-index mono">{String(i + 1).padStart(2, "0")}</span>
              <h3>{f.title}</h3>
              <p>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recorder */}
      <section className="container section">
        <p className="section-label mono">02 — The recorder</p>
        <h2>Ready when you are.</h2>
        <p className="section-sub">
          Set it up below and press record. The browser will ask what to share.
        </p>
        <ScreenRecorder />
        <p className="fine-print center">
          By recording, you confirm that you have the right to capture the content on your screen.{" "}
          <button className="inline-link" onClick={() => setLegalModal("terms")}>
            Terms of Use
          </button>
        </p>
      </section>

      {/* How it works */}
      <section id="how" className="container section">
        <p className="section-label mono">03 — How it works</p>
        <h2>Four steps, about ten seconds.</h2>
        <div className="steps">
          {steps.map((s) => (
            <div key={s.n} className="step">
              <span className="mono step-n">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer className="container footer">
        <div className="rule" role="presentation" />
        <div className="footer-row">
          <div className="wordmark small">
            <span className="rec-dot" aria-hidden="true" />
            CodeCast
          </div>
          <div className="footer-links">
            <button className="inline-link" onClick={() => setLegalModal("terms")}>Terms of Use</button>
            <button className="inline-link" onClick={() => setLegalModal("privacy")}>Privacy Policy</button>
          </div>
        </div>
        <p className="fine-print">
          Free screen recorder. No account, no install, no tracking — your recordings never leave your device.
        </p>
      </footer>

      {/* Legal Modal */}
      {legalModal && (
        <div className="modal-backdrop" onClick={() => setLegalModal(null)}>
          <div className="modal" onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2>{legalModal === "terms" ? "Terms of Use" : "Privacy Policy"}</h2>
              <button className="modal-close" onClick={() => setLegalModal(null)} aria-label="Close">
                ×
              </button>
            </div>

            {legalModal === "terms" ? (
              <div className="modal-body">
                <p className="muted">Last updated: February 2026</p>

                <h3>1. Acceptance of Terms</h3>
                <p>By accessing and using CodeCast ("the Service"), you agree to be bound by these Terms of Use. If you do not agree to these terms, do not use the Service.</p>

                <h3>2. Permitted Use</h3>
                <p>CodeCast is a screen recording tool intended for lawful purposes, including but not limited to creating tutorials, presentations, demos, video calls, and personal recordings. You may only record content that you own, have created, or have explicit permission to record.</p>

                <h3>3. Prohibited Use</h3>
                <p>You agree NOT to use CodeCast to:</p>
                <ul>
                  <li>Record copyrighted content without authorization (including but not limited to movies, TV shows, live streams, and music from streaming platforms)</li>
                  <li>Circumvent or bypass any digital rights management (DRM) or content protection mechanisms</li>
                  <li>Create unauthorized copies or reproductions of protected content</li>
                  <li>Record private conversations or meetings without consent from all participants</li>
                  <li>Engage in any activity that violates applicable local, national, or international laws</li>
                </ul>

                <h3>4. User Responsibility</h3>
                <p>You are solely responsible for ensuring that your use of CodeCast complies with all applicable laws, including copyright law, privacy law, and the terms of service of any third-party platforms you interact with. CodeCast does not monitor, control, or take responsibility for how users utilize the recording functionality.</p>

                <h3>5. No Data Collection</h3>
                <p>CodeCast operates entirely in your browser. No recordings, personal data, or usage information are transmitted to any server. All processing happens locally on your device.</p>

                <h3>6. Disclaimer of Warranties</h3>
                <p>CodeCast is provided "as is" without warranties of any kind, express or implied. We do not guarantee uninterrupted or error-free operation, compatibility with all browsers or systems, or fitness for any particular purpose.</p>

                <h3>7. Limitation of Liability</h3>
                <p>In no event shall CodeCast or its developers be liable for any direct, indirect, incidental, consequential, or punitive damages arising from your use of the Service, including any legal consequences resulting from unauthorized recording of copyrighted or protected content.</p>

                <h3>8. Indemnification</h3>
                <p>You agree to indemnify and hold harmless CodeCast and its developers from any claims, damages, losses, or expenses (including legal fees) arising from your use of the Service or violation of these Terms.</p>

                <h3>9. Changes to Terms</h3>
                <p>We reserve the right to modify these Terms at any time. Continued use of the Service after changes constitutes acceptance of the new Terms.</p>
              </div>
            ) : (
              <div className="modal-body">
                <p className="muted">Last updated: February 2026</p>

                <h3>1. Overview</h3>
                <p>CodeCast is committed to your privacy. This policy explains what data we collect (or rather, don't collect) when you use our screen recording tool.</p>

                <h3>2. Data Collection</h3>
                <p><strong>We collect no data.</strong> CodeCast runs entirely in your browser. Your recordings, webcam feed, microphone audio, and all settings remain on your device at all times. Nothing is uploaded to any server.</p>

                <h3>3. Recordings</h3>
                <p>All recordings are processed locally using your browser's built-in APIs (MediaRecorder, Canvas, getUserMedia, getDisplayMedia). Recorded files are stored temporarily in browser memory and are only saved to your device when you click "Download." We have no access to your recordings.</p>

                <h3>4. Cookies &amp; Tracking</h3>
                <p>CodeCast does not use cookies, analytics, tracking pixels, or any form of user tracking. We do not use Google Analytics, Facebook Pixel, or any third-party tracking services.</p>

                <h3>5. Third-Party Services</h3>
                <p>CodeCast loads Google Fonts for typography. This is the only external request made by the application. Google's privacy policy applies to that request.</p>

                <h3>6. Browser Permissions</h3>
                <p>CodeCast requests access to your screen, camera, and microphone through standard browser permission prompts. These permissions are used solely for recording functionality and can be revoked at any time through your browser settings.</p>

                <h3>7. Contact</h3>
                <p>If you have questions about this Privacy Policy, please reach out through our website.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Instrument+Serif:ital@0;1&family=Inter:wght@400;500;600&family=JetBrains+Mono:wght@400;500&display=swap');

        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }

        .page {
          min-height: 100vh;
          background: #F6F4EE;
          color: #1F1C17;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, sans-serif;
          font-size: 15px;
          line-height: 1.6;
          -webkit-font-smoothing: antialiased;
        }
        .mono { font-family: 'JetBrains Mono', monospace; }
        .container { max-width: 1020px; margin: 0 auto; padding: 0 28px; }
        .rule { border-top: 1px solid #E1DCD0; }

        h1, h2 {
          font-family: 'Instrument Serif', Georgia, serif;
          font-weight: 400;
          letter-spacing: -0.01em;
          color: #1F1C17;
        }
        h1 { font-size: clamp(44px, 7vw, 76px); line-height: 1.02; }
        h1 em { font-style: italic; }
        h2 { font-size: clamp(28px, 4vw, 40px); line-height: 1.1; margin-bottom: 14px; }

        /* Nav */
        .nav {
          display: flex; justify-content: space-between; align-items: center;
          padding-top: 22px; padding-bottom: 22px;
        }
        .wordmark {
          display: flex; align-items: center; gap: 9px;
          font-family: 'Instrument Serif', Georgia, serif;
          font-size: 23px; color: #1F1C17;
        }
        .wordmark.small { font-size: 18px; }
        .rec-dot {
          width: 9px; height: 9px; border-radius: 50%;
          background: #C93B2B; display: inline-block; flex: none;
        }
        .rec-dot.blink { animation: blink 1.4s steps(1) infinite; }
        @keyframes blink { 50% { opacity: 0.25; } }
        .nav-links { display: flex; align-items: center; gap: 26px; }

        /* Buttons & links */
        .btn {
          font-family: inherit; font-size: 14px; font-weight: 500;
          color: #F6F4EE; background: #1F1C17;
          border: 1px solid #1F1C17; border-radius: 6px;
          padding: 11px 22px; cursor: pointer;
          transition: background 0.15s, color 0.15s;
        }
        .btn:hover { background: #C93B2B; border-color: #C93B2B; }
        .btn-small { padding: 8px 16px; font-size: 13px; }
        .btn-primary { padding: 13px 28px; font-size: 15px; }
        .text-link, .inline-link {
          background: none; border: none; cursor: pointer;
          font-family: inherit; font-size: 14px; color: #1F1C17; padding: 0;
        }
        .text-link:hover { color: #C93B2B; }
        .inline-link {
          font-size: inherit; color: #6E675C;
          text-decoration: underline; text-underline-offset: 3px;
        }
        .inline-link:hover { color: #C93B2B; }
        .arrow-link { color: #6E675C; }
        .arrow-link:hover { color: #C93B2B; }

        /* Hero */
        .hero { padding-top: 86px; padding-bottom: 60px; max-width: 1020px; }
        .eyebrow {
          font-family: 'JetBrains Mono', monospace;
          font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase;
          color: #8C8474; margin-bottom: 26px;
        }
        .lede {
          font-size: 17px; color: #57503F; max-width: 540px;
          margin: 24px 0 34px;
        }
        .hero-actions { display: flex; align-items: center; gap: 24px; flex-wrap: wrap; }
        .fine-print { font-size: 12px; color: #9B9384; margin-top: 26px; }
        .fine-print.center { text-align: center; margin-top: 22px; }

        .hero-strip {
          display: flex; justify-content: space-between; align-items: center;
          border-top: 1px solid #E1DCD0; border-bottom: 1px solid #E1DCD0;
          padding-top: 12px; padding-bottom: 12px;
          font-size: 12px; color: #8C8474;
        }
        .hero-strip .live { display: flex; align-items: center; gap: 8px; color: #C93B2B; }

        /* Sections */
        .section { padding-top: 84px; padding-bottom: 20px; }
        .section-label {
          font-size: 12px; letter-spacing: 0.08em; text-transform: uppercase;
          color: #8C8474; margin-bottom: 14px;
        }
        .section-sub { color: #57503F; margin-bottom: 36px; max-width: 480px; }

        /* Features */
        .feature-grid {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr));
          gap: 0 48px; margin-top: 36px;
        }
        .feature { border-top: 1px solid #E1DCD0; padding: 20px 0 30px; }
        .feature-index {
          font-size: 12px; color: #B3AB9B; display: block; margin-bottom: 12px;
        }
        .feature h3 { font-size: 16px; font-weight: 600; margin-bottom: 6px; }
        .feature p { font-size: 14px; color: #6E675C; }

        /* Steps */
        .steps {
          display: grid; grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
          gap: 32px; margin-top: 40px;
        }
        .step { border-left: 1px solid #E1DCD0; padding-left: 18px; }
        .step-n { font-size: 12px; color: #C93B2B; display: block; margin-bottom: 10px; }
        .step h3 { font-size: 15px; font-weight: 600; margin-bottom: 5px; }
        .step p { font-size: 13.5px; color: #6E675C; }

        /* Footer */
        .footer { padding-top: 90px; padding-bottom: 40px; }
        .footer-row {
          display: flex; justify-content: space-between; align-items: center;
          flex-wrap: wrap; gap: 14px; padding: 22px 0 10px;
        }
        .footer-links { display: flex; gap: 22px; font-size: 13px; }
        .footer .fine-print { margin-top: 6px; }

        /* Modal */
        .modal-backdrop {
          position: fixed; inset: 0; z-index: 10001;
          background: rgba(31,28,23,0.45);
          display: flex; align-items: center; justify-content: center;
          padding: 20px;
        }
        .modal {
          background: #FBFAF6; border: 1px solid #E1DCD0; border-radius: 10px;
          padding: 34px 38px; max-width: 640px; width: 100%;
          max-height: 80vh; overflow-y: auto;
          box-shadow: 0 24px 60px rgba(31,28,23,0.18);
        }
        .modal-head {
          display: flex; justify-content: space-between; align-items: center;
          margin-bottom: 20px;
        }
        .modal-head h2 { margin: 0; font-size: 30px; }
        .modal-close {
          background: none; border: 1px solid #E1DCD0; color: #6E675C;
          width: 32px; height: 32px; border-radius: 6px;
          cursor: pointer; font-size: 18px; line-height: 1;
        }
        .modal-close:hover { color: #C93B2B; border-color: #C93B2B; }
        .modal-body { font-size: 14px; color: #4A4437; line-height: 1.75; }
        .modal-body h3 { font-size: 15px; font-weight: 600; color: #1F1C17; margin: 20px 0 6px; }
        .modal-body ul { padding-left: 20px; margin: 8px 0; }
        .modal-body .muted { color: #9B9384; margin-bottom: 6px; }
        .modal-body strong { color: #C93B2B; }

        @media (max-width: 640px) {
          .nav-links .text-link { display: none; }
          .hero { padding-top: 56px; }
        }
      `}</style>
    </div>
  );
}
