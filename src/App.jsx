import { useState } from "react";
import ScreenRecorder from "../recorder";

const features = [
  {
    icon: "🔒",
    title: "100% Private",
    desc: "Everything runs in your browser. Your recordings never leave your device. No servers, no uploads, no tracking.",
  },
  {
    icon: "🚫",
    title: "No Account Needed",
    desc: "Start recording instantly. No sign-up, no email, no credit card. Just open and record.",
  },
  {
    icon: "🎥",
    title: "Screen + Camera",
    desc: "Record your screen with a webcam overlay, screen only, or camera only. Choose what works for you.",
  },
  {
    icon: "🎬",
    title: "MP4 & WebM Export",
    desc: "Download in MP4 (when supported) or WebM. Compatible with all major platforms and editors.",
  },
  {
    icon: "📐",
    title: "HD & 4K Quality",
    desc: "Record in 720p, 1080p, or 4K. Crystal clear recordings for tutorials, demos, and presentations.",
  },
  {
    icon: "✂️",
    title: "Custom Area Capture",
    desc: "Record your full screen or select a specific region. Perfect for focused tutorials and app demos.",
  },
  {
    icon: "⚡",
    title: "Zero Install",
    desc: "No desktop app, no browser extension, no downloads. Works directly in Chrome, Edge, and Brave.",
  },
];

export default function App() {
  const [legalModal, setLegalModal] = useState(null); // "terms" | "privacy" | null

  const scrollToRecorder = () => {
    document.getElementById("recorder")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <div style={{
      minHeight: "100vh",
      background: "linear-gradient(145deg, #0a0a0f 0%, #111128 40%, #0d1117 100%)",
      fontFamily: "'Inter', 'SF Pro Display', -apple-system, BlinkMacSystemFont, sans-serif",
      color: "#e0e0e8",
    }}>
      {/* Nav */}
      <nav style={{
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        padding: "20px 40px",
        maxWidth: 1200,
        margin: "0 auto",
      }}>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          <div style={{
            width: 36, height: 36, borderRadius: 10,
            background: "linear-gradient(135deg, #ff4757, #ff6b81)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 16, boxShadow: "0 4px 16px rgba(255,71,87,0.3)",
          }}>⏺</div>
          <span style={{
            fontSize: 20, fontWeight: 800, letterSpacing: "-0.5px",
            fontFamily: "'JetBrains Mono', monospace",
            background: "linear-gradient(135deg, #f8f8ff, #a0a0c0)",
            WebkitBackgroundClip: "text", WebkitTextFillColor: "transparent",
          }}>CodeCast</span>
        </div>
        <button onClick={scrollToRecorder} style={{
          padding: "10px 24px", borderRadius: 10, border: "none",
          background: "linear-gradient(135deg, #ff4757, #ff6b81)",
          color: "#fff", fontWeight: 700, fontSize: 14,
          cursor: "pointer", fontFamily: "inherit",
          boxShadow: "0 4px 16px rgba(255,71,87,0.3)",
          transition: "transform 0.15s",
        }}
          onMouseEnter={(e) => (e.target.style.transform = "scale(1.05)")}
          onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
        >
          Start Recording
        </button>
      </nav>

      {/* Hero */}
      <section style={{
        textAlign: "center",
        padding: "80px 20px 60px",
        maxWidth: 800,
        margin: "0 auto",
      }}>
        <div style={{
          display: "inline-block",
          padding: "6px 16px",
          borderRadius: 20,
          background: "rgba(46,213,115,0.1)",
          border: "1px solid rgba(46,213,115,0.2)",
          color: "#2ed573",
          fontSize: 13,
          fontWeight: 600,
          marginBottom: 24,
        }}>
          Free Forever &middot; No Account Required
        </div>
        <h1 style={{
          fontSize: "clamp(36px, 6vw, 64px)",
          fontWeight: 900,
          lineHeight: 1.1,
          margin: "0 0 20px",
          letterSpacing: "-1.5px",
          background: "linear-gradient(135deg, #ffffff 0%, #c0c0e0 100%)",
          WebkitBackgroundClip: "text",
          WebkitTextFillColor: "transparent",
        }}>
          Record Your Screen.<br />No Sign Up. No Install.
        </h1>
        <p style={{
          fontSize: "clamp(16px, 2.5vw, 20px)",
          color: "#8888aa",
          lineHeight: 1.6,
          margin: "0 auto 40px",
          maxWidth: 560,
        }}>
          The fastest way to record your screen with webcam overlay.
          100% browser-based, completely private. Your recordings stay on your device.
        </p>
        <div style={{ display: "flex", gap: 16, justifyContent: "center", flexWrap: "wrap" }}>
          <button onClick={scrollToRecorder} style={{
            padding: "16px 40px", borderRadius: 14, border: "none",
            background: "linear-gradient(135deg, #ff4757, #ff6b81)",
            color: "#fff", fontWeight: 800, fontSize: 18,
            cursor: "pointer", fontFamily: "inherit",
            boxShadow: "0 8px 30px rgba(255,71,87,0.35)",
            transition: "all 0.2s", letterSpacing: "0.3px",
          }}
            onMouseEnter={(e) => (e.target.style.transform = "scale(1.04)")}
            onMouseLeave={(e) => (e.target.style.transform = "scale(1)")}
          >
            Start Recording — It's Free
          </button>
        </div>

        {/* Trust badges */}
        <div style={{
          display: "flex", justifyContent: "center", gap: 32, marginTop: 40,
          flexWrap: "wrap",
        }}>
          {["No watermark", "No time limit", "No account", "No install"].map((t) => (
            <div key={t} style={{ display: "flex", alignItems: "center", gap: 6, color: "#6a6a8a", fontSize: 13 }}>
              <span style={{ color: "#2ed573" }}>✓</span> {t}
            </div>
          ))}
        </div>
      </section>

      {/* Features Grid */}
      <section style={{
        padding: "40px 20px 80px",
        maxWidth: 1000,
        margin: "0 auto",
      }}>
        <h2 style={{
          textAlign: "center", fontSize: 28, fontWeight: 800,
          marginBottom: 48, letterSpacing: "-0.5px",
          color: "#d0d0e8",
        }}>
          Everything you need. Nothing you don't.
        </h2>
        <div style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 20,
        }}>
          {features.map((f) => (
            <div key={f.title} style={{
              background: "rgba(20,20,40,0.5)",
              border: "1px solid rgba(255,255,255,0.06)",
              borderRadius: 16, padding: 24,
              transition: "border-color 0.2s",
            }}
              onMouseEnter={(e) => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.15)")}
              onMouseLeave={(e) => (e.currentTarget.style.borderColor = "rgba(255,255,255,0.06)")}
            >
              <div style={{ fontSize: 28, marginBottom: 12 }}>{f.icon}</div>
              <h3 style={{ fontSize: 16, fontWeight: 700, margin: "0 0 8px", color: "#e0e0f0" }}>{f.title}</h3>
              <p style={{ fontSize: 13, color: "#7a7a9a", lineHeight: 1.6, margin: 0 }}>{f.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Recorder Section */}
      <section style={{
        padding: "60px 20px 80px",
        maxWidth: 800,
        margin: "0 auto",
      }}>
        <h2 style={{
          textAlign: "center", fontSize: 28, fontWeight: 800,
          marginBottom: 12, letterSpacing: "-0.5px", color: "#d0d0e8",
        }}>
          Ready to record?
        </h2>
        <p style={{
          textAlign: "center", fontSize: 14, color: "#6a6a8a",
          marginBottom: 40,
        }}>
          Configure your settings below and hit record. It's that simple.
        </p>
        <ScreenRecorder />
        <p style={{
          textAlign: "center", fontSize: 11, color: "#4a4a6a", marginTop: 24, lineHeight: 1.6,
        }}>
          By recording, you confirm that you have the right to capture the content on your screen.{" "}
          <button
            onClick={() => setLegalModal("terms")}
            style={{
              background: "none", border: "none", color: "#5a5a8a",
              cursor: "pointer", fontFamily: "inherit", fontSize: 11,
              textDecoration: "underline", textUnderlineOffset: 2, padding: 0,
            }}
          >
            Terms of Use
          </button>
        </p>
      </section>

      {/* How It Works */}
      <section style={{
        padding: "60px 20px 80px",
        maxWidth: 800,
        margin: "0 auto",
      }}>
        <h2 style={{
          textAlign: "center", fontSize: 28, fontWeight: 800,
          marginBottom: 48, letterSpacing: "-0.5px", color: "#d0d0e8",
        }}>
          How it works
        </h2>
        <div style={{ display: "flex", gap: 24, flexWrap: "wrap", justifyContent: "center" }}>
          {[
            { step: "1", title: "Choose mode", desc: "Screen + camera, screen only, or camera only" },
            { step: "2", title: "Pick quality", desc: "720p, 1080p, or 4K resolution" },
            { step: "3", title: "Hit record", desc: "Select your screen and start capturing" },
            { step: "4", title: "Download", desc: "Preview and download your recording" },
          ].map((s) => (
            <div key={s.step} style={{
              flex: "1 1 200px", textAlign: "center", padding: 20,
            }}>
              <div style={{
                width: 48, height: 48, borderRadius: "50%",
                background: "linear-gradient(135deg, #ff4757, #ff6b81)",
                display: "flex", alignItems: "center", justifyContent: "center",
                fontSize: 20, fontWeight: 800, color: "#fff",
                margin: "0 auto 16px",
                boxShadow: "0 4px 16px rgba(255,71,87,0.3)",
              }}>{s.step}</div>
              <h3 style={{ fontSize: 15, fontWeight: 700, margin: "0 0 6px", color: "#e0e0f0" }}>{s.title}</h3>
              <p style={{ fontSize: 13, color: "#6a6a8a", margin: 0 }}>{s.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Footer */}
      <footer style={{
        borderTop: "1px solid rgba(255,255,255,0.06)",
        padding: "32px 20px",
        textAlign: "center",
      }}>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 8, marginBottom: 8 }}>
          <div style={{
            width: 24, height: 24, borderRadius: 6,
            background: "linear-gradient(135deg, #ff4757, #ff6b81)",
            display: "flex", alignItems: "center", justifyContent: "center",
            fontSize: 10,
          }}>⏺</div>
          <span style={{
            fontSize: 14, fontWeight: 700,
            fontFamily: "'JetBrains Mono', monospace",
            color: "#8888aa",
          }}>CodeCast</span>
        </div>
        <p style={{ fontSize: 12, color: "#4a4a6a", margin: "0 0 12px" }}>
          Free screen recorder. No account. No install. 100% private.
        </p>
        <div style={{ display: "flex", justifyContent: "center", gap: 20, fontSize: 12 }}>
          <button
            onClick={() => setLegalModal("terms")}
            style={{
              background: "none", border: "none", color: "#5a5a7a",
              cursor: "pointer", fontFamily: "inherit", fontSize: 12,
              textDecoration: "underline", textUnderlineOffset: 3,
            }}
          >
            Terms of Use
          </button>
          <button
            onClick={() => setLegalModal("privacy")}
            style={{
              background: "none", border: "none", color: "#5a5a7a",
              cursor: "pointer", fontFamily: "inherit", fontSize: 12,
              textDecoration: "underline", textUnderlineOffset: 3,
            }}
          >
            Privacy Policy
          </button>
        </div>
        <p style={{ fontSize: 11, color: "#3a3a5a", marginTop: 12 }}>
          By using CodeCast, you agree to our Terms of Use.
        </p>
      </footer>

      {/* Legal Modal */}
      {legalModal && (
        <div
          onClick={() => setLegalModal(null)}
          style={{
            position: "fixed", inset: 0, zIndex: 10001,
            background: "rgba(0,0,0,0.8)", backdropFilter: "blur(8px)",
            display: "flex", alignItems: "center", justifyContent: "center",
            padding: 20,
          }}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            style={{
              background: "#13132a", border: "1px solid rgba(255,255,255,0.1)",
              borderRadius: 20, padding: "32px 36px", maxWidth: 640,
              width: "100%", maxHeight: "80vh", overflowY: "auto",
              color: "#c0c0d8", fontSize: 13, lineHeight: 1.8,
            }}
          >
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: 24 }}>
              <h2 style={{ fontSize: 22, fontWeight: 800, color: "#e0e0f0", margin: 0 }}>
                {legalModal === "terms" ? "Terms of Use" : "Privacy Policy"}
              </h2>
              <button
                onClick={() => setLegalModal(null)}
                style={{
                  background: "rgba(255,255,255,0.08)", border: "none",
                  color: "#8888aa", width: 32, height: 32, borderRadius: 8,
                  cursor: "pointer", fontSize: 16, fontWeight: 700,
                }}
              >
                X
              </button>
            </div>

            {legalModal === "terms" ? (
              <div>
                <p style={{ color: "#6a6a8a", marginBottom: 16 }}>Last updated: February 2026</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>1. Acceptance of Terms</h3>
                <p>By accessing and using CodeCast ("the Service"), you agree to be bound by these Terms of Use. If you do not agree to these terms, do not use the Service.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>2. Permitted Use</h3>
                <p>CodeCast is a screen recording tool intended for lawful purposes, including but not limited to creating tutorials, presentations, demos, video calls, and personal recordings. You may only record content that you own, have created, or have explicit permission to record.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>3. Prohibited Use</h3>
                <p>You agree NOT to use CodeCast to:</p>
                <ul style={{ paddingLeft: 20, margin: "8px 0" }}>
                  <li>Record copyrighted content without authorization (including but not limited to movies, TV shows, live streams, and music from streaming platforms)</li>
                  <li>Circumvent or bypass any digital rights management (DRM) or content protection mechanisms</li>
                  <li>Create unauthorized copies or reproductions of protected content</li>
                  <li>Record private conversations or meetings without consent from all participants</li>
                  <li>Engage in any activity that violates applicable local, national, or international laws</li>
                </ul>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>4. User Responsibility</h3>
                <p>You are solely responsible for ensuring that your use of CodeCast complies with all applicable laws, including copyright law, privacy law, and the terms of service of any third-party platforms you interact with. CodeCast does not monitor, control, or take responsibility for how users utilize the recording functionality.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>5. No Data Collection</h3>
                <p>CodeCast operates entirely in your browser. No recordings, personal data, or usage information are transmitted to any server. All processing happens locally on your device.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>6. Disclaimer of Warranties</h3>
                <p>CodeCast is provided "as is" without warranties of any kind, express or implied. We do not guarantee uninterrupted or error-free operation, compatibility with all browsers or systems, or fitness for any particular purpose.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>7. Limitation of Liability</h3>
                <p>In no event shall CodeCast or its developers be liable for any direct, indirect, incidental, consequential, or punitive damages arising from your use of the Service, including any legal consequences resulting from unauthorized recording of copyrighted or protected content.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>8. Indemnification</h3>
                <p>You agree to indemnify and hold harmless CodeCast and its developers from any claims, damages, losses, or expenses (including legal fees) arising from your use of the Service or violation of these Terms.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>9. Changes to Terms</h3>
                <p>We reserve the right to modify these Terms at any time. Continued use of the Service after changes constitutes acceptance of the new Terms.</p>
              </div>
            ) : (
              <div>
                <p style={{ color: "#6a6a8a", marginBottom: 16 }}>Last updated: February 2026</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>1. Overview</h3>
                <p>CodeCast is committed to your privacy. This policy explains what data we collect (or rather, don't collect) when you use our screen recording tool.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>2. Data Collection</h3>
                <p><strong style={{ color: "#2ed573" }}>We collect no data.</strong> CodeCast runs entirely in your browser. Your recordings, webcam feed, microphone audio, and all settings remain on your device at all times. Nothing is uploaded to any server.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>3. Recordings</h3>
                <p>All recordings are processed locally using your browser's built-in APIs (MediaRecorder, Canvas, getUserMedia, getDisplayMedia). Recorded files are stored temporarily in browser memory and are only saved to your device when you click "Download." We have no access to your recordings.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>4. Cookies & Tracking</h3>
                <p>CodeCast does not use cookies, analytics, tracking pixels, or any form of user tracking. We do not use Google Analytics, Facebook Pixel, or any third-party tracking services.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>5. Third-Party Services</h3>
                <p>CodeCast loads Google Fonts for typography. This is the only external request made by the application. Google's privacy policy applies to that request.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>6. Browser Permissions</h3>
                <p>CodeCast requests access to your screen, camera, and microphone through standard browser permission prompts. These permissions are used solely for recording functionality and can be revoked at any time through your browser settings.</p>

                <h3 style={{ fontSize: 15, fontWeight: 700, color: "#e0e0f0", margin: "20px 0 8px" }}>7. Contact</h3>
                <p>If you have questions about this Privacy Policy, please reach out through our website.</p>
              </div>
            )}
          </div>
        </div>
      )}

      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Inter:wght@400;600;700;800;900&family=JetBrains+Mono:wght@400;600;700;800&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
      `}</style>
    </div>
  );
}
