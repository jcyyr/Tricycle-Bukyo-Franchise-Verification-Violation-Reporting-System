import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import {
  ShieldCheck,
  ShieldAlert,
  ShieldX,
  TriangleAlert,
  ScanLine,
} from "lucide-react";
import { api, formatDateTime } from "../../api";
import "./DriverFile.css";

// What the officer sees at the top, based on the franchise status
const banners = {
  Registered: { tone: "ok", icon: ShieldCheck, title: "VALID FRANCHISE", text: "This unit is registered and allowed to operate." },
  Expired: { tone: "warn", icon: ShieldAlert, title: "EXPIRED FRANCHISE", text: "The franchise has passed its expiration date." },
  Dropped: { tone: "bad", icon: ShieldX, title: "DROPPED FRANCHISE", text: "This franchise was dropped. The unit may not operate." },
  Archived: { tone: "bad", icon: ShieldX, title: "NOT ACTIVE", text: "This record is archived. The unit may not operate." },
};

const rows = [
  ["case_no", "Case No."],
  ["sticker_no", "Sticker No."],
  ["new_mtop", "MTOP No."],
  ["body_number", "Body No."],
  ["mtc_number", "MTC No."],
  ["plate_no", "Plate No."],
  ["make", "Make"],
  ["motor_no", "Motor No."],
  ["chassis_no", "Chassis No."],
  ["zone", "Service Zone"],
  ["franchise_date", "Franchise Date"],
  ["expiration_date", "Expiration"],
];

export default function DriverFile() {
  // Opened from a QR (/tops/verify/<token>) or a manual search (/tops/verify/id/<id>)
  const { token, id } = useParams();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  useEffect(() => {
    let ignore = false;
    const path = id
      ? `/api/verify/id/${encodeURIComponent(id)}`
      : `/api/verify/${encodeURIComponent(token)}`;
    api(path)
      .then((result) => {
        if (!ignore) setData(result);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [token, id]);

  if (error) {
    return (
      <div className="df-page">
        <div className="df-banner df-bad">
          <ShieldX size={36} />
          <div>
            <p className="df-banner-title">NOT VERIFIED</p>
            <p className="df-banner-text">{error}</p>
          </div>
        </div>
        <Link to="/tops/report" className="df-btn df-btn-danger">
          <TriangleAlert size={18} />
          Report Violation
        </Link>
        <Link to="/tops/verify" className="df-btn">
          <ScanLine size={18} />
          Verify Another Unit
        </Link>
      </div>
    );
  }

  if (!data) {
    return <p className="df-loading">Checking franchise...</p>;
  }

  const { franchise: f, violations } = data;
  const banner = banners[f.status] || banners.Archived;
  const Icon = banner.icon;
  const open = violations.filter((v) => v.status !== "Assessed").length;

  return (
    <div className="df-page">
      <div className={`df-banner df-${banner.tone}`}>
        <Icon size={36} />
        <div>
          <p className="df-banner-title">{banner.title}</p>
          <p className="df-banner-text">{banner.text}</p>
        </div>
      </div>

      <div className="df-card">
        <p className="df-label">OPERATOR</p>
        <p className="df-name">{f.operator_name}</p>
        {f.remarks && <p className="df-remarks">{f.remarks}</p>}

        <dl className="df-details">
          {rows.map(([key, text]) => (
            <div key={key} className="df-row">
              <dt>{text}</dt>
              <dd>{f[key] || "-"}</dd>
            </div>
          ))}
        </dl>
      </div>

      <div className="df-card">
        <p className="df-label">
          VIOLATION HISTORY
          {open > 0 && <span className="df-pill">{open} not yet assessed</span>}
        </p>
        {violations.length === 0 ? (
          <p className="df-muted">No recorded violations.</p>
        ) : (
          <ul className="df-violations">
            {violations.map((v) => (
              <li key={v.id}>
                <div>
                  <b>{v.violation}</b>
                  <p className="df-muted">
                    {formatDateTime(v.occurred_at)}
                    {v.location_text && ` · ${v.location_text}`}
                  </p>
                </div>
                <span className="df-status">{v.status}</span>
              </li>
            ))}
          </ul>
        )}
      </div>

      <Link to={`/tops/report?franchise=${f.id}`} className="df-btn df-btn-danger">
        <TriangleAlert size={18} />
        Report Violation for This Unit
      </Link>
      <Link to="/tops/verify" className="df-btn">
        <ScanLine size={18} />
        Verify Another Unit
      </Link>
    </div>
  );
}
