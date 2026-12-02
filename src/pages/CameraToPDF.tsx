import React, { useState, useRef, useEffect, useCallback } from 'react';
import type { Page } from '../App';
import { Camera, Download, Loader2, Trash2, SlidersHorizontal, X, VideoOff } from 'lucide-react';
import { imagesToPDF } from '../utils/pdfUtils';
import { saveAs } from 'file-saver';

interface CameraToPDFProps {
  onNavigate: (page: Page) => void;
}

interface CapturedImage {
  id: string;
  url: string;
}

type FilterType = 'normal' | 'cerahkan';

const CameraToPDF: React.FC<CameraToPDFProps> = () => {
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [images, setImages] = useState<CapturedImage[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [activeFilter, setActiveFilter] = useState<FilterType>('normal');
  const [error, setError] = useState<string | null>(null);

  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const startCamera = async () => {
    try {
      setError(null);
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      setStream(mediaStream);
    } catch (err) {
      console.error('Error accessing camera:', err);
      setError('Failed to access camera. Please make sure you have granted camera permission.');
    }
  };

  const stopCamera = useCallback(() => {
    if (stream) {
      stream.getTracks().forEach((track) => track.stop());
      setStream(null);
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

  const handleCapture = () => {
    if (videoRef.current && canvasRef.current) {
      const video = videoRef.current;
      const canvas = canvasRef.current;

      const MAX_WIDTH = 1200;
      let width = video.videoWidth;
      let height = video.videoHeight;

      if (width > MAX_WIDTH) {
        const ratio = MAX_WIDTH / width;
        width = MAX_WIDTH;
        height = height * ratio;
      }

      canvas.width = width;
      canvas.height = height;

      const context = canvas.getContext('2d');
      if (context) {
        context.drawImage(video, 0, 0, canvas.width, canvas.height);
        const imageUrl = canvas.toDataURL('image/jpeg', 0.6);

        const newImage: CapturedImage = {
          id: Math.random().toString(36).slice(2, 11),
          url: imageUrl,
        };

        setImages((prev) => [...prev, newImage]);
      }
    }
  };

  const removeImage = (id: string) => {
    setImages((prev) => prev.filter((img) => img.id !== id));
  };

  const processImageWithFilter = (dataUrl: string, filter: FilterType): Promise<string> => {
    return new Promise((resolve) => {
      if (filter === 'normal') {
        resolve(dataUrl);
        return;
      }

      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement('canvas');
        canvas.width = img.width;
        canvas.height = img.height;
        const ctx = canvas.getContext('2d');

        if (ctx) {
          if (filter === 'cerahkan') {
            ctx.filter = 'brightness(120%) contrast(110%)';
          }
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.6));
        } else {
          resolve(dataUrl);
        }
      };
      img.src = dataUrl;
    });
  };

  const handleCreatePDF = async () => {
    if (images.length === 0) return;

    setIsProcessing(true);
    setError(null);
    try {
      const processedFiles = await Promise.all(
        images.map(async (img, index) => {
          const filteredDataUrl = await processImageWithFilter(img.url, activeFilter);
          const res = await fetch(filteredDataUrl);
          const blob = await res.blob();
          return new File([blob], `capture-${index + 1}.jpg`, { type: 'image/jpeg' });
        })
      );

      const pdfBytes = await imagesToPDF(processedFiles);
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      saveAs(blob, `Camera_Capture_${Date.now()}.pdf`);
    } catch (err) {
      console.error('Error creating PDF:', err);
      setError('Failed to create PDF. Please try again.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="animate-fade-in page-wrapper">
      <div className="page-header">
        <h1>Camera to PDF</h1>
        <p>Take photos directly with your camera and convert them into a PDF.</p>
      </div>

      {error && (
        <div className="alert alert-error" role="alert">
          <span>{error}</span>
          <button onClick={() => setError(null)} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '1.25rem' }}>
          {!stream ? (
            <button className="btn-primary" onClick={startCamera} style={{ padding: '0.9rem 1.8rem', fontSize: '1.05rem' }}>
              <Camera size={20} />
              Start Camera
            </button>
          ) : (
            <>
              <div
                style={{
                  position: 'relative',
                  width: '100%',
                  maxWidth: '540px',
                  borderRadius: '14px',
                  overflow: 'hidden',
                  background: '#000',
                  border: '1px solid var(--border-color)',
                }}
              >
                <video ref={videoRef} autoPlay playsInline style={{ width: '100%', display: 'block' }} />
              </div>

              <canvas ref={canvasRef} style={{ display: 'none' }} />

              <div style={{ display: 'flex', gap: '0.85rem', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  className="btn-primary"
                  onClick={handleCapture}
                  style={{ background: 'linear-gradient(135deg, #10b981, #059669)' }}
                >
                  <Camera size={18} />
                  Capture Photo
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
            <h3>Captured Images ({images.length})</h3>

            <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flexWrap: 'wrap' }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: '0.45rem', fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                <SlidersHorizontal size={15} />
                <select
                  className="select-control"
                  value={activeFilter}
                  onChange={(e) => setActiveFilter(e.target.value as FilterType)}
                  aria-label="Image filter"
                >
                  <option value="normal">Original</option>
                  <option value="cerahkan">Cerahkan (Brighten)</option>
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
              gridTemplateColumns: 'repeat(auto-fill, minmax(145px, 1fr))',
              gap: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            {images.map((img, index) => (
              <div
                key={img.id}
                style={{
                  position: 'relative',
                  aspectRatio: '3 / 4',
                  borderRadius: '12px',
                  overflow: 'hidden',
                  border: '1px solid var(--border-color)',
                  background: '#000',
                }}
              >
                <img
                  src={img.url}
                  alt={`Captured page ${index + 1}`}
                  style={{
                    width: '100%',
                    height: '100%',
                    objectFit: 'cover',
                    filter: activeFilter === 'cerahkan' ? 'brightness(120%) contrast(110%)' : 'none',
                  }}
                />
                <span
                  className="order-badge"
                  style={{ position: 'absolute', top: '8px', left: '8px', background: 'rgba(11, 15, 25, 0.78)' }}
                >
                  {index + 1}
                </span>
                <button
                  onClick={() => removeImage(img.id)}
                  className="btn-icon danger"
                  style={{
                    position: 'absolute',
                    top: '8px',
                    right: '8px',
                    width: '1.85rem',
                    height: '1.85rem',
                    background: 'rgba(11, 15, 25, 0.78)',
                  }}
                  aria-label={`Delete captured photo ${index + 1}`}
                  title="Delete"
                >
                  <Trash2 size={14} />
                </button>
              </div>
            ))}
          </div>

          <div className="panel-footer" style={{ justifyContent: 'flex-end' }}>
            <button className="btn-primary" onClick={handleCreatePDF} disabled={isProcessing}>
              {isProcessing ? <Loader2 size={18} className="spin" /> : <Download size={18} />}
              {isProcessing ? 'Generating PDF...' : `Create PDF (${images.length})`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default CameraToPDF;
