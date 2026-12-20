"use client";

/** Last resort when even the root layout fails: plain HTML, no app styles needed. */
export default function GlobalError({ reset }: { error: Error; reset: () => void }) {
  return (
    <html lang="en">
      <body
        style={{
          fontFamily: "system-ui, sans-serif",
          background: "#FAF6F0",
          color: "#2B2622",
          display: "grid",
          placeItems: "center",
          minHeight: "100dvh",
          margin: 0,
          textAlign: "center",
          padding: 20,
        }}
      >
        <div>
          <h1 style={{ fontSize: 22 }}>Quetro couldn&apos;t load</h1>
          <p>Check your connection and try again.</p>
          <button
            onClick={reset}
            style={{
              background: "#E15611",
              color: "white",
              border: 0,
              borderRadius: 999,
              padding: "12px 24px",
              fontSize: 16,
              fontWeight: 600,
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
