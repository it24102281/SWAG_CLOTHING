import React, { useRef } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { FiDownload, FiX } from "react-icons/fi";
import "./QRCodeModal.css";

function QRCodeModal({
  productId,
  productName,
  onClose,
  apiBaseURL = "http://localhost:5001",
}) {
  const qrRef = useRef();

  const scanUrl = `http://localhost:3000/scan/${productId}`;

  const downloadQRCode = () => {
    const canvas = qrRef.current.querySelector("canvas");
    const url = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.download = `qr-${productName || productId}.png`;
    link.href = url;
    link.click();
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(scanUrl);
    alert("Scan URL copied to clipboard!");
  };

  return (
    <div className="qr-modal-overlay" onClick={onClose}>
      <div className="qr-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="qr-modal-header">
          <h3>QR Code for {productName}</h3>
          <button className="qr-modal-close" onClick={onClose}>
            <FiX />
          </button>
        </div>

        {/* Content */}
        <div className="qr-modal-content">
          {/* QR Code Display */}
          <div className="qr-code-container" ref={qrRef}>
            <QRCodeCanvas
              value={scanUrl}
              size={256}
              level="H"
              includeMargin={true}
            />
          </div>

          {/* Product Info */}
          <div className="qr-product-info">
            <p className="qr-info-label">Product Name</p>
            <p className="qr-info-value">{productName}</p>
          </div>

          {/* Scan URL */}
          <div className="qr-info-section">
            <p className="qr-info-label">Scan URL</p>
            <div className="qr-url-display">
              <code>{scanUrl}</code>
              <button
                className="qr-copy-btn"
                onClick={copyToClipboard}
                title="Copy to clipboard"
              >
                📋
              </button>
            </div>
          </div>

          {/* Instructions */}
          <div className="qr-instructions">
            <h4>📱 How to Test Locally:</h4>
            <ol>
              <li>
                <strong>On Phone:</strong> Open camera app and scan the QR code
              </li>
              <li>
                <strong>Or Use Browser:</strong> Visit the Scan URL directly on
                your phone
              </li>
              <li>
                <strong>Or Desktop:</strong> Use an online QR decoder like{" "}
                <code>https://qrdecode.com</code>
              </li>
              <li>
                Make sure your phone is on the same WiFi network as your
                computer
              </li>
              <li>
                Replace <code>localhost</code> with your computer's IP address
                after deploying
              </li>
            </ol>
          </div>
        </div>

        {/* Footer */}
        <div className="qr-modal-footer">
          <button className="qr-btn-primary" onClick={downloadQRCode}>
            <FiDownload /> Download QR Code
          </button>
          <button className="qr-btn-secondary" onClick={onClose}>
            Close
          </button>
        </div>
      </div>
    </div>
  );
}

export default QRCodeModal;
