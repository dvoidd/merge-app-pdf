import React, { useEffect, useState } from 'react';
import type { Page } from '../App';
import FileDropzone from '../components/FileDropzone';
import { imagesToPDF } from '../utils/pdfUtils';
import { formatFileSize } from '../utils/format';
import { saveAs } from 'file-saver';
import { X, Loader2, ArrowLeft, ArrowRight, Trash2, CheckCircle2 } from 'lucide-react';

interface ImageToPDFProps {
  onNavigate: (page: Page) => void;
}

interface ImageItem {
  id: string;
  file: File;
  previewUrl: string;
}

const ImageToPDF: React.FC<ImageToPDFProps> = () => {
  const [items, setItems] = useState<ImageItem[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputName, setOutputName] = useState('images_converted');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    return () => {
      items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    };
  }, [items]);

  const handleFilesSelected = (newFiles: File[]) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const images = newFiles
      .filter((f) => f.type.startsWith('image/'))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    if (images.length === 0) {
      setErrorMsg('Please select valid image files (JPG or PNG).');
      return;
    }

    const added: ImageItem[] = images.map((file, idx) => ({
      id: `${file.name}-${file.size}-${Date.now()}-${idx}`,
      file,
      previewUrl: URL.createObjectURL(file),
    }));
    setItems((prev) => [...prev, ...added]);
  };

  const removeFile = (index: number) => {
    setItems((prev) => {
      const target = prev[index];
      if (target) URL.revokeObjectURL(target.previewUrl);
      return prev.filter((_, i) => i !== index);
    });
    setSuccessMsg(null);
  };

  const clearAll = () => {
    items.forEach((item) => URL.revokeObjectURL(item.previewUrl));
    setItems([]);
    setSuccessMsg(null);
  };

  const moveFile = (index: number, direction: 'left' | 'right') => {
    const target = direction === 'left' ? index - 1 : index + 1;
    if (target < 0 || target >= items.length) return;
    setItems((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleConvert = async () => {
    if (items.length === 0) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const pdfBytes = await imagesToPDF(items.map((item) => item.file));
      const blob = new Blob([pdfBytes as BlobPart], { type: 'application/pdf' });
      const cleanName = (outputName.trim() || 'images_converted').replace(/\.pdf$/i, '');
      saveAs(blob, `${cleanName}.pdf`);
      setSuccessMsg(`Converted ${items.length} image(s) into ${cleanName}.pdf.`);
    } catch (error) {
      console.error('Error converting images to PDF:', error);
      setErrorMsg('Failed to convert images to PDF. Make sure they are standard JPEG or PNG formats.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="animate-fade-in page-wrapper">
      <div className="page-header">
        <h1>Image to PDF</h1>
        <p>Convert your images into a polished PDF document with page ordering.</p>
      </div>

      {errorMsg && (
        <div className="alert alert-error" role="alert">
          <span>{errorMsg}</span>
          <button onClick={() => setErrorMsg(null)} aria-label="Dismiss error">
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
        <FileDropzone
          onFilesSelected={handleFilesSelected}
          accept="image/jpeg,image/png,image/*"
          label="Drag & drop images (JPG, PNG) here, or click to select"
          hint="Each image becomes one PDF page in order"
        />
      </div>

      {items.length > 0 && (
        <div className="glass-panel">
          <div className="panel-toolbar">
            <h3>Selected Images ({items.length})</h3>
            <button className="btn-ghost-danger" onClick={clearAll}>
              <Trash2 size={14} />
              Clear all
            </button>
          </div>

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(150px, 1fr))',
              gap: '1rem',
              marginBottom: '1.5rem',
            }}
          >
            {items.map((item, index) => (
              <div
                key={item.id}
                style={{
                  position: 'relative',
                  background: 'rgba(255, 255, 255, 0.03)',
                  borderRadius: '12px',
                  padding: '0.6rem',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.5rem',
                  border: '1px solid var(--border-color)',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                  <span className="order-badge">{index + 1}</span>
                  <button
                    onClick={() => removeFile(index)}
                    className="btn-icon danger"
                    style={{ width: '1.75rem', height: '1.75rem' }}
                    aria-label={`Remove ${item.file.name}`}
                    title="Remove"
                  >
                    <X size={13} />
                  </button>
                </div>

                <div
                  style={{
                    width: '100%',
                    aspectRatio: '3 / 4',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    background: 'rgba(0, 0, 0, 0.35)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={item.previewUrl}
                    alt={item.file.name}
                    style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                  />
                </div>

                <div style={{ minWidth: 0 }}>
                  <div
                    style={{
                      fontSize: '0.78rem',
                      fontWeight: 500,
                      whiteSpace: 'nowrap',
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                    }}
                    title={item.file.name}
                  >
                    {item.file.name}
                  </div>
                  <div style={{ fontSize: '0.72rem', color: 'var(--text-secondary)' }}>
                    {formatFileSize(item.file.size)}
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: '0.4rem' }}>
                  <button
                    className="btn-icon"
                    style={{ width: '1.85rem', height: '1.85rem' }}
                    onClick={() => moveFile(index, 'left')}
                    disabled={index === 0}
                    aria-label={`Move ${item.file.name} earlier`}
                    title="Move left"
                  >
                    <ArrowLeft size={14} />
                  </button>
                  <button
                    className="btn-icon"
                    style={{ width: '1.85rem', height: '1.85rem' }}
                    onClick={() => moveFile(index, 'right')}
                    disabled={index === items.length - 1}
                    aria-label={`Move ${item.file.name} later`}
                    title="Move right"
                  >
                    <ArrowRight size={14} />
                  </button>
                </div>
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
                placeholder="images_converted"
                aria-label="Output PDF filename"
              />
            </label>

            <button className="btn-primary" onClick={handleConvert} disabled={items.length === 0 || isProcessing}>
              {isProcessing && <Loader2 size={18} className="spin" />}
              {isProcessing ? 'Converting...' : `Convert ${items.length} Image(s) to PDF`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ImageToPDF;
