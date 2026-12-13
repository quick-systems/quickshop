"use client";

// Catches errors in the root layout itself, so it must render its own document.
export default function GlobalError({ reset }) {
  return (
    <html lang="en">
      <body style={{ margin: 0, background: "#000", color: "#fff", fontFamily: "system-ui, sans-serif" }}>
        <main
          style={{
            minHeight: "100vh",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            textAlign: "center",
            padding: "4rem 1rem",
            boxSizing: "border-box",
          }}
        >
          <div
            style={{
              width: "100%",
              maxWidth: "28rem",
              boxSizing: "border-box",
              padding: "2rem",
              borderRadius: "1rem",
              border: "1px solid rgba(255,255,255,0.1)",
              background: "#0d0d0f",
            }}
          >
            <p style={{ margin: 0, fontFamily: "ui-monospace, monospace", fontSize: "0.75rem", letterSpacing: "0.3em", color: "#a855f7" }}>
              SOMETHING BROKE
            </p>
            <h1 style={{ margin: "0.75rem 0 0", fontSize: "1.5rem", fontWeight: 900 }}>Something went wrong</h1>
            <p style={{ margin: "0.5rem 0 0", fontSize: "0.875rem", fontWeight: 500, color: "rgba(255,255,255,0.5)" }}>
              Please try again in a moment.
            </p>
            <button
              type="button"
              onClick={() => reset()}
              style={{
                marginTop: "2rem",
                cursor: "pointer",
                borderRadius: "0.75rem",
                border: "none",
                background: "#611aa8",
                color: "#fff",
                fontSize: "0.875rem",
                fontWeight: 700,
                padding: "0.625rem 1rem",
              }}
            >
              Try again
            </button>
          </div>
        </main>
      </body>
    </html>
  );
}
