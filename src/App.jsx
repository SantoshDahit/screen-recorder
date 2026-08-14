import { useState } from "react";
import ScreenRecorder from "../recorder";

const specs = [
  {
    title: "Private by design",
    desc: "The file is produced in this tab with the MediaRecorder API. Nothing is uploaded, ever — there is no server to upload it to.",
  },
  {
    title: "Screen, camera, or both",
    desc: "Capture your screen with a webcam overlay in any corner, or record either one on its own.",
  },
  {
    title: "Vertical, square, up to 4K",
    desc: "720p, 1080p or 4K in 16:9, vertical 9:16 for Reels and Shorts, or square 1:1. The screen is fitted onto a blurred backdrop, so nothing gets cropped away.",
  },
  {
    title: "MP4 and WebM",
    desc: "Saves as MP4 where the browser encodes it, WebM otherwise. Both open in any editor.",
  },
  {
    title: "Region capture",
    desc: "Record the whole screen, or drag out a rectangle and record only that.",
  },
  {
    title: "Nothing to install",
    desc: "No extension, no desktop app, no account, no watermark, no time limit.",
  },
];

const steps = [
  { n: "01", title: "Pick a mode", desc: "Screen with a camera overlay, screen only, or camera only." },
  { n: "02", title: "Set the output", desc: "Aspect ratio, quality, and mic — the stage previews the frame as you change it." },
  { n: "03", title: "Record", desc: "The browser asks which screen or window to share. Pick one and a 3-second countdown starts." },
  { n: "04", title: "Download", desc: "Stop, watch it back, and save the file straight to your machine." },
];

const camGlyph = (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
    <rect x="2.5" y="6" width="13" height="12" rx="2.5" />
    <path d="M15.5 10.5l6-3.5v10l-6-3.5" />
  </svg>
);

export default function App() {
  const [legalModal, setLegalModal] = useState(null); // "terms" | "privacy" | null

  const scrollTo = (id) => () =>
    document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "start" });

  return (
    <div className="page">
      <div className="grain" aria-hidden="true" />

      {/* ---------------------------------------------------------- nav --- */}
      <header className="nav">
        <div className="container nav-inner">
          <div className="wordmark">
            <span className="dot" aria-hidden="true" />
            CodeCast
          </div>
          <nav className="nav-links">
            <button className="btn btn-quiet hide-sm" onClick={scrollTo("how")}>
              How it works
            </button>
            <button className="btn btn-quiet hide-sm" onClick={() => setLegalModal("privacy")}>
              Privacy
            </button>
            <button className="btn btn-ghost" onClick={scrollTo("recorder")}>
              Open recorder
            </button>
          </nav>
        </div>
      </header>

      {/* --------------------------------------------------------- hero --- */}
      <section className="container hero">
        <p className="eyebrow">
          <span className="dot sm" aria-hidden="true" />
          Free · Runs in your browser · Nothing uploads
        </p>
        <h1>
          A screen recorder that stays <span className="dim">out of your way.</span>
        </h1>
        <p className="lede">
          Record your screen — with your camera, your mic, or neither. Everything happens in
          this tab and the file lands on your machine. No account, no watermark, no time limit.
        </p>
        <div className="hero-actions">
          <button className="btn btn-solid btn-lg" onClick={scrollTo("recorder")}>
            Start recording
          </button>
          <button className="arrow" onClick={scrollTo("how")}>
            See how it works ↓
          </button>
        </div>
        <p className="fine">
          Chrome, Edge and Brave get every feature. Firefox and Safari support most of them.
        </p>

        {/* Product mock — stands in for a screenshot, built from CSS only */}
        <div className="mock" aria-hidden="true">
          <div className="mock-bar">
            <span className="mock-dots">
              <i />
              <i />
              <i />
            </span>
            <span className="mono mock-title">screen + camera · 1080p · 16:9 · mic on</span>
            <span className="rec-pill">
              <span className="dot sm blink" />
              REC 00:12:47
            </span>
          </div>
          <div className="mock-stage">
            <div className="mock-side">
              {["70%", "92%", "58%", "84%", "66%", "40%", "76%", "62%", "88%"].map((w, i) => (
                <div key={i} className="mock-line" style={{ width: w }} />
              ))}
            </div>
            <div className="mock-main">
              {["42%", "68%", "54%", "76%", "34%", "61%", "48%", "72%", "38%", "66%", "52%", "74%"].map((w, i) => (
                <div
                  key={i}
                  className={`mock-line${i === 2 ? " accent" : ""}`}
                  style={{ width: w }}
                />
              ))}
            </div>
            <div className="mock-bubble">{camGlyph}</div>
          </div>
        </div>
      </section>

      {/* ----------------------------------------------------- what it does */}
      <section className="container section">
        <div className="section-head">
          <p className="section-label">01 — What it does</p>
          <h2>Everything you need, nothing you don&rsquo;t.</h2>
        </div>
        <div className="specs">
          {specs.map((s, i) => (
            <div key={s.title} className="spec-row">
              <span className="spec-n">{String(i + 1).padStart(2, "0")}</span>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* ------------------------------------------------------ the console */}
      <section className="container section">
        <div className="section-head">
          <p className="section-label">02 — The recorder</p>
          <h2>Ready when you are.</h2>
          <p className="section-sub">
            Set the output, then hit record. The browser will ask what to share.
          </p>
        </div>
        <ScreenRecorder />
        <p className="fine center">
          By recording, you confirm you have the right to capture what is on your screen.{" "}
          <button className="link" onClick={() => setLegalModal("terms")}>
            Terms of Use
          </button>
        </p>
      </section>

      {/* ------------------------------------------------------ how it works */}
      <section id="how" className="container section">
        <div className="section-head">
          <p className="section-label">03 — How it works</p>
          <h2>Four steps, about ten seconds.</h2>
        </div>
        <div className="steps">
          {steps.map((s) => (
            <div key={s.n} className="step">
              <span className="step-n">{s.n}</span>
              <h3>{s.title}</h3>
              <p>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* -------------------------------------------------------- footer --- */}
      <footer className="container footer">
        <div className="rule" role="presentation" />
        <div className="footer-row">
          <div className="wordmark">
            <span className="dot" aria-hidden="true" />
            CodeCast
          </div>
          <div className="footer-links">
            <button className="link" onClick={() => setLegalModal("terms")}>
              Terms of Use
            </button>
            <button className="link" onClick={() => setLegalModal("privacy")}>
              Privacy Policy
            </button>
          </div>
        </div>
        <p className="fine">
          Free screen recorder. No account, no install, no tracking — your recordings never
          leave your device.
        </p>
      </footer>

      {/* --------------------------------------------------------- modal --- */}
      {legalModal && (
        <div className="modal-backdrop" onClick={() => setLegalModal(null)}>
          <div
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-label={legalModal === "terms" ? "Terms of Use" : "Privacy Policy"}
            onClick={(e) => e.stopPropagation()}
          >
            <div className="modal-head">
              <h2>{legalModal === "terms" ? "Terms of Use" : "Privacy Policy"}</h2>
              <button className="modal-close" onClick={() => setLegalModal(null)} aria-label="Close">
                ×
              </button>
            </div>

            {legalModal === "terms" ? (
              <div className="modal-body">
                <p className="modal-stamp">Last updated: February 2026</p>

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
                <p className="modal-stamp">Last updated: February 2026</p>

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
    </div>
  );
}
