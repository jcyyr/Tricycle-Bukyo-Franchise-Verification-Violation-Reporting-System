import { useEffect, useState } from "react";
import QRCode from "qrcode";
import { Download, Printer, RefreshCw, X } from "lucide-react";
import { api, PUBLIC_URL, verifyLink } from "../../api";
import "./QrCodeModal.css";

// Draws the QR with the case number in a box under it, like the
// sticker on the MTOP document, and returns it as a PNG image.
async function makeSticker(link, caption) {
  const qr = document.createElement("canvas");
  await QRCode.toCanvas(qr, link, { width: 400, margin: 1, errorCorrectionLevel: "M" });

  const pad = 16;
  const boxH = 64;
  const canvas = document.createElement("canvas");
  canvas.width = qr.width + pad * 2;
  canvas.height = qr.height + boxH + pad * 3;
  const ctx = canvas.getContext("2d");

  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(qr, pad, pad);

  const boxY = qr.height + pad * 2;
  ctx.strokeStyle = "#000";
  ctx.lineWidth = 3;
  ctx.strokeRect(pad, boxY, qr.width, boxH);
  ctx.fillStyle = "#000";
  ctx.font = "bold 30px Arial, sans-serif";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(caption, canvas.width / 2, boxY + boxH / 2);

  return canvas.toDataURL("image/png");
}

export default function QrCodeModal({ record, onClose, onChanged }) {
  const [token, setToken] = useState(null);
  const [image, setImage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  const caption = record.case_no || record.sticker_no || `ID ${record.id}`;

  // Get (or create) the record's QR code when the panel opens
  useEffect(() => {
    let ignore = false;
    api(`/api/franchises/${record.id}/qr`, { method: "POST", body: "{}" })
      .then((data) => {
        if (!ignore) setToken(data.qr_token);
      })
      .catch((err) => {
        if (!ignore) setError(err.message);
      });
    return () => {
      ignore = true;
    };
  }, [record.id]);

  // Draw the sticker image whenever the code changes
  useEffect(() => {
    if (!token) return;
    let ignore = false;
    makeSticker(verifyLink(token), caption).then((png) => {
      if (!ignore) setImage(png);
    });
    return () => {
      ignore = true;
    };
  }, [token, caption]);

  const regenerate = async () => {
    if (
      !window.confirm(
        "Make a new QR code? The old printed QR will stop working. Only do this if the sticker was lost or stolen.",
      )
    ) {
      return;
    }
    setBusy(true);
    try {
      const data = await api(`/api/franchises/${record.id}/qr`, {
        method: "POST",
        body: JSON.stringify({ regenerate: true }),
      });
      setToken(data.qr_token);
      onChanged?.();
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  };

  const fileName = `${caption}_${record.operator_name}`.replace(/[^\w-]+/g, "_");

  const print = () => {
    const win = window.open("", "_blank", "width=420,height=560");
    if (!win) {
      setError("Allow pop-ups for this site to print the QR code.");
      return;
    }
    win.document.write(
      `<!doctype html><title>${fileName}</title>
       <style>body{margin:0;display:flex;justify-content:center;padding:24px}
       img{width:2in}</style>
       <img src="${image}" onload="window.print();window.close()">`,
    );
    win.document.close();
  };

  return (
    <div className="qr-overlay" onClick={onClose}>
      <div className="qr-modal" onClick={(e) => e.stopPropagation()}>
        <div className="qr-head">
          <h2>Franchise QR Code</h2>
          <button className="qr-close" onClick={onClose} title="Close">
            <X size={20} />
          </button>
        </div>

        <p className="qr-name">{record.operator_name}</p>
        <p className="qr-sub">
          {[record.plate_no, record.zone].filter(Boolean).join(" · ") || "-"}
        </p>

        <div className="qr-image">
          {error ? (
            <p className="qr-error">{error}</p>
          ) : image ? (
            <img src={image} alt={`QR code for ${record.operator_name}`} />
          ) : (
            <p className="qr-sub">Generating...</p>
          )}
        </div>

        {token && (
          <p className="qr-link">
            Scanning opens:{" "}
            <a href={verifyLink(token)} target="_blank" rel="noreferrer">
              {verifyLink(token)}
            </a>
          </p>
        )}
        {PUBLIC_URL.includes("localhost") && (
          <p className="qr-warn">
            This QR points to "localhost", so phones can't open it. Set
            VITE_PUBLIC_URL in web/.env before printing real stickers.
          </p>
        )}

        <div className="qr-actions">
          <a
            className={`qr-btn qr-btn-primary ${image ? "" : "qr-disabled"}`}
            href={image || undefined}
            download={`${fileName}_QR.png`}
          >
            <Download size={18} />
            Download PNG
          </a>
          <button className="qr-btn" onClick={print} disabled={!image}>
            <Printer size={18} />
            Print
          </button>
          <button className="qr-btn qr-btn-danger" onClick={regenerate} disabled={!token || busy}>
            <RefreshCw size={18} />
            {busy ? "Working..." : "Replace QR"}
          </button>
        </div>
      </div>
    </div>
  );
}
