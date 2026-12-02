import React, { useState } from 'react';
import type { Page } from '../App';
import FileDropzone from '../components/FileDropzone';
import { extractImagesFromPDF } from '../utils/pdfUtils';
import type { PDFImageExtract } from '../utils/pdfUtils';
import { formatFileSize } from '../utils/format';
import { saveAs } from 'file-saver';
import JSZip from 'jszip';
import { Download, Loader2, X, ZoomIn, FileText } from 'lucide-react';

interface PDFToImageProps {
  onNavigate: (page: Page) => void;
}

const PDFToImage: React.FC<PDFToImageProps> = () => {
  const [file, setFile] = useState<File | null>(null);
  const [images, setImages] = useState<PDFImageExtract[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [previewImg, setPreviewImg] = useState<PDFImageExtract | null>(null);

  const handleFilesSelected = async (newFiles: File[]) => {
    setErrorMsg(null);
    const pdfs = newFiles.filter(
      (f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf')
    );
    if (pdfs.length === 0) {
      setErrorMsg('Please select a valid PDF file.');
      return;
    }

    const selectedPdf = pdfs[0];
    setFile(selectedPdf);
    setImages([]);
    setIsProcessing(true);
    try {
      const extracted = await extractImagesFromPDF(selectedPdf);
      setImages(extracted);
    } catch (error) {
      console.error('Error extracting images:', error);
      setErrorMsg('Failed to extract pages from this PDF. Make sure it is not password-protected.');
    } finally {
      setIsProcessing(false);
    }
  };

  const downloadImage = (image: PDFImageExtract) => {
    saveAs(image.blob, `page_${image.pageNumber}.png`);
  };

  const downloadAll = async () => {
    if (images.length === 0) return;
    const zip = new JSZip();
    images.forEach((img) => {
      zip.file(`page_${img.pageNumber}.png`, img.blob);
    });
    const content = await zip.generateAsync({ type: 'blob' });
    saveAs(content, `${file?.name.replace(/\.pdf$/i, '') || 'pdf'}_images.zip`);
  };

  return (
    <div className="animate-fade-in page-wrapper" style={{ maxWidth: '940px' }}>
      <div className="page-header">
        <h1>PDF to Image</h1>
        <p>Extract every page from a PDF as high-resolution PNG images.</p>
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} aria-label="Dismiss error">
            <X size={16} />
          </button>
        </div>
      )}

      <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          accept="application/pdf,.pdf"
          multiple={false}
          label="Drag & drop a PDF file here, or click to select"
          hint="Click any extracted page to inspect it full-size"
        />

        {file && (
          <div
            style={{
              marginTop: '1rem',
              padding: '0.75rem 1rem',
              borderRadius: '12px',
              background: 'rgba(255, 255, 255, 0.04)',
              border: '1px solid var(--border-color)',
              display: 'flex',
              alignItems: 'center',
              gap: '0.65rem',
              fontSize: '0.9rem',
            }}
          >
            <FileText size={18} color="var(--primary-color)" />
            <span style={{ fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {file.name}
            </span>
            <span style={{ color: 'var(--text-secondary)', marginLeft: 'auto', flexShrink: 0 }}>
              {formatFileSize(file.size)}
            </span>
          </div>
        )}
      </div>

      {isProcessing && (
        <div className="glass-panel" style={{ textAlign: 'center', padding: '3rem' }}>
          <Loader2 size={42} className="spin" style={{ margin: '0 auto', color: 'var(--primary-color)' }} />
          <p style={{ marginTop: '1rem', color: 'var(--text-secondary)' }}>
            Rendering PDF pages in your browser, please wait...
          </p>
        </div>
      )}

      {images.length > 0 && !isProcessing && (
        <div className="glass-panel">
          <div className="panel-toolbar">
            <h3>Extracted Pages ({images.length})</h3>
            <button className="btn-primary" onClick={downloadAll}>
              <Download size={17} />
              Download All (ZIP)
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(195px, 1fr))',
              gap: '1.25rem',
            }}
          >
            {images.map((img) => (
              <div
                key={`page-${img.pageNumber}`}
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  borderRadius: '14px',
                  padding: '0.85rem',
                  border: '1px solid var(--border-color)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.75rem',
                }}
              >
                <button
                  type="button"
                  onClick={() => setPreviewImg(img)}
                  aria-label={`Preview page ${img.pageNumber}`}
                  style={{
                    width: '100%',
                    height: '240px',
                    background: '#fff',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    position: 'relative',
                  }}
                >
                  <img
                    src={img.dataUrl}
                    alt={`Page ${img.pageNumber}`}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                  <span
                    style={{
                      position: 'absolute',
                      bottom: '8px',
                      right: '8px',
                      background: 'rgba(15, 23, 42, 0.78)',
                      color: '#fff',
                      padding: '0.3rem',
                      borderRadius: '8px',
                      display: 'flex',
                    }}
                  >
                    <ZoomIn size={14} />
                  </span>
                </button>
                <div style={{ display: 'flex', width: '100%', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span style={{ color: 'var(--text-secondary)', fontSize: '0.88rem', fontWeight: 500 }}>
                    Page {img.pageNumber}
                  </span>
                  <button
                    onClick={() => downloadImage(img)}
                    className="btn-icon"
                    title="Download PNG"
                    aria-label={`Download page ${img.pageNumber}`}
                  >
                    <Download size={15} />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {previewImg && (
        <div className="modal-backdrop" onClick={() => setPreviewImg(null)}>
          <div className="modal-content" onClick={(e) => e.stopPropagation()}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3>Page {previewImg.pageNumber}</h3>
              <div style={{ display: 'flex', gap: '0.5rem' }}>
                <button className="btn-secondary" onClick={() => downloadImage(previewImg)}>
                  <Download size={15} />
                  Download PNG
                </button>
                <button className="btn-icon" onClick={() => setPreviewImg(null)} aria-label="Close preview">
                  <X size={16} />
                </button>
              </div>
            </div>
            <div
              style={{
                overflow: 'auto',
                background: '#fff',
                borderRadius: '10px',
                display: 'flex',
                justifyContent: 'center',
                padding: '0.5rem',
              }}
            >
              <img
                src={previewImg.dataUrl}
                alt={`Page ${previewImg.pageNumber} full preview`}
                style={{ maxWidth: '100%', maxHeight: '72vh', objectFit: 'contain' }}
              />
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default PDFToImage;
