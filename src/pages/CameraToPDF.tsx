import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Page } from '../App';
import {
  Camera,
  Download,
  Loader2,
  Trash2,
  SlidersHorizontal,
  X,
  VideoOff,
  ScanLine,
  Upload,
  CheckCircle2,
} from 'lucide-react';
import { imagesToPDF } from '../utils/pdfUtils';
import {
  applyDocumentFilter,
  cropAndNormalizeToA4,
  detectPaperBounds,
  type DocumentFilter,
  type NormalizedRect,
} from '../utils/documentScan';
import { saveAs } from 'file-saver';

interface CameraToPDFProps {
  onNavigate: (page: Page) => void;
}

interface CapturedImage {
  id: string;
  url: string;
  detectedA4: boolean;
}

const CameraToPDF: React.FC<CameraToPDFProps> = () => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [images, setImages] = useState<CapturedImage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<DocumentFilter>('cerahkan');
  const [autoCropA4, setAutoCropA4] = useState(true);
  const [detectedRect, setDetectedRect] = useState<NormalizedRect | null>(null);
  const [outputName, setOutputName] = useState('A4_Scan');
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const uploadInputRef = useRef<HTMLInputElement>(null);

  const startCamera = async () => {
    try {
      setError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });
      setStream(mediaStream);
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('Failed to access camera. Allow camera permission or upload a photo below.');
    }
  };

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
      setDetectedRect(null);
    }
  }, [stream]);

  useEffect(() => {
    if (stream && videoRef.current) {
      videoRef.current.srcObject = stream;
      videoRef.current.play().catch((e) => console.error('Error playing video:', e));
    }

    return () => {
      if (stream) {
        stream.getTracks().forEach((track) => track.stop());
      }
    };
  }, [stream]);

  // Periodically detect A4 paper bounds on live camera feed
  useEffect(() => {
    if (!stream) return;
    const timer = window.setInterval(() => {
      const video = videoRef.current;
      if (video && video.readyState >= 2 && video.videoWidth > 0) {
        setDetectedRect(detectPaperBounds(video));
      }
    }, 350);

    return () => window.clearInterval(timer);
  }, [stream]);

  const handleCapture = () => {
    const video = videoRef.current;
    if (!video || video.videoWidth === 0) return;

    setSuccessMsg(null);
    const bounds = autoCropA4 ? detectPaperBounds(video) : { x: 0, y: 0, width: 1, height: 1, confidence: 0 };
    const imageUrl = cropAndNormalizeToA4(video, bounds);
    if (!imageUrl) return;

    setImages((prev) => [
      ...prev,
      {
        id: Math.random().toString(36).slice(2, 11),
        url: imageUrl,
        detectedA4: bounds.confidence >= 0.45,
      },
    ]);
  };

  const handleUploadPhotos = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const selected = Array.from(e.target.files || []);
    if (uploadInputRef.current) uploadInputRef.current.value = '';
    if (selected.length === 0) return;

    setError(null);
    setSuccessMsg(null);

    for (const file of selected) {
      if (!file.type.startsWith('image/')) continue;
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = () => reject(new Error('Failed to read image'));
        reader.readAsDataURL(file);
      });

      const imgEl = await new Promise<HTMLImageElement>((resolve, reject) => {
        const img = new Image();
        img.onload = () => resolve(img);
        img.onerror = () => reject(new Error('Failed to decode image'));
        img.src = dataUrl;
      });

      const tempCanvas = document.createElement('canvas');
      tempCanvas.width = imgEl.width;
      tempCanvas.height = imgEl.height;
      const ctx = tempCanvas.getContext('2d');
      if (!ctx) continue;
      ctx.drawImage(imgEl, 0, 0);

      const bounds = autoCropA4
        ? detectPaperBounds(tempCanvas)
        : { x: 0, y: 0, width: 1, height: 1, confidence: 0 };
      const normalizedUrl = cropAndNormalizeToA4(tempCanvas, bounds);
      if (normalizedUrl) {
        setImages((prev) => [
          ...prev,
          {
            id: Math.random().toString(36).slice(2, 11),
            url: normalizedUrl,
            detectedA4: bounds.confidence >= 0.45,
          },
        ]);
      }
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
    setSuccessMsg(null);
  };

  const handleCreatePDF = async () => {
    if (images.length === 0) return;

    setIsProcessing(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const processedFiles = await Promise.all(
        images.map(async (img, index) => {
          const filteredDataUrl = await applyDocumentFilter(img.url, activeFilter);
          const res = await fetch(filteredDataUrl);
          const blob = await res.blob();
          return new File([blob], `a4-scan-${index + 1}.jpg`, { type: 'image/jpeg' });
        })
      );

      const pdfBytes = await imagesToPDF(processedFiles, { fitA4: true });
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      const cleanName = (outputName.trim() || 'A4_Scan').replace(/\.pdf$/i, '');
      saveAs(blob, `${cleanName}.pdf`);
      setSuccessMsg(`Exported ${images.length} A4 page(s) to ${cleanName}.pdf.`);
    } catch (err) {
      console.error('Error creating PDF:', err);
      setError('Failed to create A4 PDF. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  const paperDetected = (detectedRect?.confidence ?? 0) >= 0.45;

  const getPreviewCssFilter = () => {
    if (activeFilter === 'cerahkan') return 'brightness(118%) contrast(115%)';
    if (activeFilter === 'scan-bw') return 'grayscale(100%) contrast(165%) brightness(112%)';
    return 'none';
  };

  return (
    <div className="animate-fade-in page-wrapper">
      <div className="page-header">
        <h1>Camera to A4 PDF</h1>
        <p>Frame or auto-detect A4 paper, enhance readability, and export crisp A4 PDF pages.</p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      {successMsg && (
        <div className="alert alert-success" role="status">
          <span style={{ display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <CheckCircle2 size={16} />
            {successMsg}
          </span>
          <button onClick={() => setSuccessMsg(null)} aria-label="Dismiss message">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
        <div className="panel-toolbar" style={{ marginBottom: '1rem' }}>
          <label
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '0.5rem',
              fontSize: '0.88rem',
              color: 'var(--text-primary)',
              cursor: 'pointer',
            }}
          >
            <input
              type="checkbox"
              checked={autoCropA4}
              onChange={(e) => setAutoCropA4(e.target.checked)}
            />
            <ScanLine size={16} color="var(--primary-color)" />
            Auto-Detect &amp; Crop to A4
          </label>

          <button className="btn-secondary" onClick={() => uploadInputRef.current?.click()}>
            <Upload size={15} />
            Upload / Snap Photo
          </button>
          <input
            ref={uploadInputRef}
            type="file"
            accept="image/*"
            capture="environment"
            multiple
            onChange={handleUploadPhotos}
            style={{ display: 'none' }}
          />
        </div>

        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem' }}>
          {!stream ? (
            <button className="btn-primary" onClick={startCamera} style={{ padding: '0.9rem 1.8rem', fontSize: '1.05rem' }}>
              <Camera size={20} />
              Start Live A4 Scanner
            </button>
          ) : (
            <>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: '580px',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  background: '#000',
                  border: '1px solid var(--border-color)',
                }}
              >
                <video ref={videoRef} autoPlay playsInline style={{ width: '100%', display: 'block' }} />

                {/* Live A4 detection / framing overlay */}
                {detectedRect && (
                  <div
                    style={{
                      position: 'absolute',
                      left: `${detectedRect.x * 100}%`,
                      top: `${detectedRect.y * 100}%`,
                      width: `${detectedRect.width * 100}%`,
                      height: `${detectedRect.height * 100}%`,
                      border: paperDetected ? '2px solid #34d399' : '2px dashed rgba(255, 255, 255, 0.7)',
                      borderRadius: '8px',
                      boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.35)',
                      pointerEvents: 'none',
                      transition: 'all 0.25s ease',
                    }}
                  />
                )}

                <div
                  style={{
                    position: 'absolute',
                    top: '10px',
                    left: '10px',
                    padding: '0.3rem 0.7rem',
                    borderRadius: '999px',
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    background: paperDetected ? 'rgba(16, 185, 129, 0.88)' : 'rgba(15, 23, 42, 0.8)',
                    color: '#fff',
                    pointerEvents: 'none',
                  }}
                >
                  {paperDetected ? 'A4 Paper Detected' : 'Align A4 paper inside guide'}
                </div>
              </div>

              <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  className="btn-primary"
                  onClick={handleCapture}
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
                >
                  <Camera size={18} />
                  Capture A4 Page
                </button>
                <button className="btn-secondary" onClick={stopCamera}>
                  <VideoOff size={18} />
                  Stop Camera
                </button>
              </div>
            </>
          )}
        </div>
      </div>

      {images.length > 0 && (
        <div className="glass-panel">
          <div className="panel-toolbar">
            <h3>Scanned A4 Pages ({images.length})</h3>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <SlidersHorizontal size={15} />
                <select
                  className="select-control"
                  value={activeFilter}
                  onChange={(e) => setActiveFilter(e.target.value as DocumentFilter)}
                  aria-label="Document scan filter"
                >
                  <option value="cerahkan">Cerahkan (Color Scan)</option>
                  <option value="scan-bw">Scan Dokumen (B&amp;W)</option>
                  <option value="normal">Original</option>
                </select>
              </label>

              <button className="btn-ghost-danger" onClick={() => setImages([])}>
                <Trash2 size={14} />
                Clear all
              </button>
            </div>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(155px, 1fr))',
              gap: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            {images.map((img, index) => (
              <div
                key={img.id}
                style={{
                  position: 'relative',
                  aspectRatio: '210 / 297',
                  borderRadius: '10px',
                  overflow: 'hidden',
                  border: '1px solid var(--border-color)',
                  background: '#fff',
                }}
              >
                <img
                  src={img.url}
                  alt={`Scanned A4 page ${index + 1}`}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'contain',
                    filter: getPreviewCssFilter(),
                  }}
                />
                <span
                  className="order-badge"
                  style={{ position: 'absolute', top: '8px', left: '8px', background: 'rgba(11, 15, 25, 0.8)' }}
                >
                  A4 #{index + 1}
                </span>
                {img.detectedA4 && (
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      left: '8px',
                      fontSize: '0.68rem',
                      fontWeight: 600,
                      color: '#6ee7b7',
                      background: 'rgba(11, 15, 25, 0.82)',
                      padding: '0.15rem 0.45rem',
                      borderRadius: '999px',
                    }}
                  >
                    Auto-Cropped
                  </span>
                )}
                <button
                  onClick={() => removeImage(img.id)}
                  className="btn-icon danger"
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    width: '1.85rem',
                    height: '1.85rem',
                    background: 'rgba(11, 15, 25, 0.8)',
                  }}
                  aria-label={`Delete scanned page ${index + 1}`}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="panel-footer">
            <label style={{ display: 'flex', alignItems: 'center', gap: '0.6rem', fontSize: '0.88rem', color: 'var(--text-secondary)' }}>
              <span>Filename:</span>
              <input
                type="text"
                className="text-input"
                value={outputName}
                onChange={(e) => setOutputName(e.target.value)}
                placeholder="A4_Scan"
                aria-label="Output PDF filename"
              />
            </label>

            <button className="btn-primary" onClick={handleCreatePDF} disabled={isProcessing}>
              {isProcessing ? <Loader2 size={18} className="spin" /> : <Download size={18} />}
              {isProcessing ? 'Generating A4 PDF...' : `Export A4 PDF (${images.length})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraToPDF;
