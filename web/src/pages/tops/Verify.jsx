import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import QrScanner from "qr-scanner";
import {
  ScanLine,
  Search,
  X,
  TriangleAlert,
  ChevronRight,
  ShieldX,
} from "lucide-react";
import { api, formatDateTime } from "../../api";
import "./Verify.css";

// Pulls the secret code out of a scanned franchise QR link:
// "https://.../tops/verify/<32 letters/numbers>" -> "<32 letters/numbers>"
const tokenFromQr = (text) => {
  const match = String(text).match(/\/tops\/verify\/([a-f0-9]{32})/i);
  if (match) return match[1].toLowerCase();
  return /^[a-f0-9]{32}$/i.test(text) ? text.toLowerCase() : null;
};

const tone = {
  Registered: "ok",
  Expired: "warn",
  Dropped: "bad",
  Archived: "bad",
  "Not Found": "bad",
  "Invalid QR": "bad",
};

// Saves the check in the verification history. A failed save should not
// stop the officer from seeing the result, so errors are ignored here.
const logVerification = (body) =>
  api("/api/verify/log", { method: "POST", body: JSON.stringify(body) }).catch(
    () => null,
  );

export default function Verify() {
  const navigate = useNavigate();

  const [scanning, setScanning] = useState(false);
  const [scanError, setScanError] = useState("");

  const [query, setQuery] = useState("");
  const [results, setResults] = useState(null); // null = not searched yet
  const [searchedFor, setSearchedFor] = useState("");
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");

  const [recent, setRecent] = useState([]);

  useEffect(() => {
    api("/api/verify/recent")
      .then(setRecent)
      .catch(() => setRecent([]));
  }, []);

  // A QR was read by the camera
  const handleScan = async (text) => {
    setScanning(false);
    const token = tokenFromQr(text);

    if (!token) {
      await logVerification({ method: "QR Scan", query: text });
      setScanError(
        "This is not a Tagaytay franchise QR code. Check the unit using its plate, body or MTC number below.",
      );
      return;
    }

    await logVerification({ method: "QR Scan", token });
    navigate(`/tops/verify/${token}`);
  };

  const search = async (e) => {
    e.preventDefault();
    const q = query.trim();
    if (q.length < 2) {
      setSearchError("Type at least 2 characters.");
      return;
    }

    setSearching(true);
    setSearchError("");
    try {
      const rows = await api(`/api/verify/search?q=${encodeURIComponent(q)}`);
      setResults(rows);
      setSearchedFor(q);
      if (rows.length === 0) {
        logVerification({ method: "Manual Search", query: q });
      }
    } catch (err) {
      setSearchError(err.message);
    } finally {
      setSearching(false);
    }
  };

  const openResult = async (row) => {
    await logVerification({
      method: "Manual Search",
      franchise_id: row.id,
      query: searchedFor,
    });
    navigate(`/tops/verify/id/${row.id}`);
  };

  return (
    <div className="tv-page">
      <h1 className="tv-title">Verify Franchise</h1>

      {/* 1. SCAN */}
      {scanning ? (
        <ScannerView
          onResult={handleScan}
          onCancel={() => setScanning(false)}
          onError={(msg) => {
            setScanning(false);
            setScanError(msg);
          }}
        />
      ) : (
        <button
          className="tv-scan-btn"
          onClick={() => {
            setScanError("");
            setScanning(true);
          }}
        >
          <ScanLine size={28} />
          <span>
            <b>Scan QR Code</b>
            <small>Point the camera at the franchise sticker</small>
          </span>
        </button>
      )}

      {scanError && (
        <div className="tv-alert">
          <ShieldX size={20} />
          <p>{scanError}</p>
        </div>
      )}

      {/* 2. MANUAL SEARCH */}
      <form className="tv-card" onSubmit={search}>
        <label htmlFor="tv-q" className="tv-label">
          OR SEARCH BY PLATE, BODY OR MTC NUMBER
        </label>
        <div className="tv-search">
          <input
            id="tv-q"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="e.g. O919PN or 0138"
            autoCapitalize="characters"
            autoComplete="off"
            enterKeyHint="search"
          />
          <button type="submit" disabled={searching} title="Search">
            <Search size={20} />
          </button>
        </div>
        {searchError && <p className="tv-error">{searchError}</p>}

        {results && results.length === 0 && (
          <div className="tv-notfound">
            <p className="tv-notfound-title">
              <TriangleAlert size={18} /> No registered unit found
            </p>
            <p>
              Nothing matches "{searchedFor}". The unit may be unregistered
              (colorum). Check the number again before reporting.
            </p>
            <Link to="/tops/report" className="tv-report-btn">
              Report Violation
            </Link>
          </div>
        )}

        {results && results.length > 0 && (
          <ul className="tv-results">
            {results.map((r) => (
              <li key={r.id}>
                <button type="button" onClick={() => openResult(r)}>
                  <span>
                    <b>{r.operator_name}</b>
                    <small>
                      {[r.plate_no, r.body_number && `Body ${r.body_number}`, r.zone]
                        .filter(Boolean)
                        .join(" · ")}
                    </small>
                  </span>
                  <span className={`tv-badge tv-${tone[r.status] || "bad"}`}>
                    {r.status}
                  </span>
                  <ChevronRight size={18} />
                </button>
              </li>
            ))}
          </ul>
        )}
      </form>

      {/* 3. RECENT CHECKS */}
      <div className="tv-card">
        <p className="tv-label">RECENT VERIFICATIONS</p>
        {recent.length === 0 ? (
          <p className="tv-muted">No verifications yet.</p>
        ) : (
          <ul className="tv-recent">
            {recent.slice(0, 5).map((v) => (
              <li key={v.id}>
                <span>
                  <b>{v.operator_name || v.query_text || "Unknown unit"}</b>
                  <small>
                    {v.method} · {formatDateTime(v.created_at)}
                  </small>
                </span>
                <span className={`tv-badge tv-${tone[v.result] || "bad"}`}>
                  {v.result}
                </span>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}

// The live camera view. Chrome only allows the camera on https:// pages
// (or localhost), so it explains that instead of failing silently.
function ScannerView({ onResult, onCancel, onError }) {
  const videoRef = useRef(null);

  // Keep the latest callbacks without restarting the camera
  const handlers = useRef({ onResult, onError });
  useEffect(() => {
    handlers.current = { onResult, onError };
  });

  useEffect(() => {
    if (!window.isSecureContext) {
      handlers.current.onError(
        "The camera only works when the system is opened with https://. Use the phone's camera app to scan, or search by number below.",
      );
      return;
    }

    let done = false;
    const scanner = new QrScanner(
      videoRef.current,
      (result) => {
        if (done) return;
        done = true;
        handlers.current.onResult(result.data);
      },
      {
        preferredCamera: "environment",
        highlightScanRegion: true,
        highlightCodeOutline: true,
        returnDetailedScanResult: true,
      },
    );

    scanner.start().catch(() => {
      handlers.current.onError(
        "Could not open the camera. Allow camera access for this site in Chrome, or search by number below.",
      );
    });

    return () => {
      done = true;
      scanner.stop();
      scanner.destroy();
    };
  }, []);

  return (
    <div className="tv-scanner">
      <video ref={videoRef} muted playsInline />
      <p className="tv-scanner-hint">Hold steady over the QR sticker</p>
      <button className="tv-cancel" onClick={onCancel}>
        <X size={18} />
        Cancel
      </button>
    </div>
  );
}
