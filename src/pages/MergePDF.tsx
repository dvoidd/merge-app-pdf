import React, { useState } from 'react';
import type { Page } from '../App';
import FileDropzone from '../components/FileDropzone';
import { mergePDFs } from '../utils/pdfUtils';
import { formatFileSize } from '../utils/format';
import { saveAs } from 'file-saver';
import { File as FileIcon, X, Loader2, ArrowUp, ArrowDown, GripVertical, Trash2, CheckCircle2 } from 'lucide-react';

interface MergePDFProps {
  onNavigate: (page: Page) => void;
}

const MergePDF: React.FC<MergePDFProps> = () => {
  const [files, setFiles] = useState<File[]>([]);
  const [isProcessing, setIsProcessing] = useState(false);
  const [outputName, setOutputName] = useState('merged_document');
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const handleFilesSelected = (newFiles: File[]) => {
    setErrorMsg(null);
    setSuccessMsg(null);
    const pdfs = newFiles
      .filter((f) => f.type === 'application/pdf' || f.name.toLowerCase().endsWith('.pdf'))
      .sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true }));

    if (pdfs.length === 0) {
      setErrorMsg('Please select valid PDF files.');
      return;
    }
    setFiles((prev) => [...prev, ...pdfs]);
  };

  const removeFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
    setSuccessMsg(null);
  };

  const moveFile = (index: number, direction: 'up' | 'down') => {
    const target = direction === 'up' ? index - 1 : index + 1;
    if (target < 0 || target >= files.length) return;
    setFiles((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
  };

  const handleDropReorder = (dropIndex: number) => {
    if (dragIndex === null || dragIndex === dropIndex) {
      setDragIndex(null);
      return;
    }
    setFiles((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(dropIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
  };

  const handleMerge = async () => {
    if (files.length < 2) return;
    setIsProcessing(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const mergedPdfBytes = await mergePDFs(files);
      const blob = new Blob([mergedPdfBytes as BlobPart], { type: 'application/pdf' });
      const cleanName = (outputName.trim() || 'merged_document').replace(/\.pdf$/i, '');
      saveAs(blob, `${cleanName}.pdf`);
      setSuccessMsg(`Merged ${files.length} PDFs into ${cleanName}.pdf.`);
    } catch (error) {
      console.error('Error merging PDFs:', error);
      setErrorMsg('Failed to merge PDFs. Make sure none of the files are corrupted or encrypted.');
    } finally {
      setIsProcessing(false);
    }
  };

  return (
    <div className="animate-fade-in page-wrapper">
      <div className="page-header">
        <h1>Merge PDF</h1>
        <p>Combine multiple PDF files into one. Drag rows or use arrows to reorder.</p>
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
          accept="application/pdf,.pdf"
          label="Drag & drop PDF files here, or click to select"
          hint="Select 2 or more PDF files to combine"
        />
      </div>

      {files.length > 0 && (
        <div className="glass-panel">
          <div className="panel-toolbar">
            <div>
              <h3>Selected Files ({files.length})</h3>
              {files.length < 2 && (
                <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                  Add at least 1 more PDF to enable merging.
                </p>
              )}
            </div>
            <button
              className="btn-ghost-danger"
              onClick={() => {
                setFiles([]);
                setSuccessMsg(null);
              }}
            >
              <Trash2 size={14} />
              Clear all
            </button>
          </div>

          <div style={{ display: 'flex', flexDirection: 'column', gap: '0.55rem', marginBottom: '1.5rem' }}>
            {files.map((file, index) => (
              <div
                key={`${file.name}-${file.size}-${index}`}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropReorder(index)}
                onDragEnd={() => setDragIndex(null)}
                className={`file-row ${dragIndex === index ? 'dragging' : ''}`}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                  <GripVertical size={16} color="var(--text-secondary)" style={{ cursor: 'grab', flexShrink: 0 }} />
                  <span className="order-badge">{index + 1}</span>
                  <FileIcon size={20} color="var(--primary-color)" style={{ flexShrink: 0 }} />
                  <div style={{ minWidth: 0 }}>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 500 }}>
                      {file.name}
                    </div>
                    <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                      {formatFileSize(file.size)}
                    </div>
                  </div>
                </div>

                <div style={{ display: 'flex', alignItems: 'center', gap: '0.4rem', flexShrink: 0 }}>
                  <button
                    className="btn-icon"
                    onClick={() => moveFile(index, 'up')}
                    disabled={index === 0}
                    aria-label={`Move ${file.name} up`}
                    title="Move up"
                  >
                    <ArrowUp size={15} />
                  </button>
                  <button
                    className="btn-icon"
                    onClick={() => moveFile(index, 'down')}
                    disabled={index === files.length - 1}
                    aria-label={`Move ${file.name} down`}
                    title="Move down"
                  >
                    <ArrowDown size={15} />
                  </button>
                  <button
                    onClick={() => removeFile(index)}
                    className="btn-icon danger"
                    aria-label={`Remove ${file.name}`}
                    title="Remove"
                  >
                    <X size={15} />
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
                placeholder="merged_document"
                aria-label="Output PDF filename"
              />
            </label>

            <button className="btn-primary" onClick={handleMerge} disabled={files.length < 2 || isProcessing}>
              {isProcessing && <Loader2 size={18} className="spin" />}
              {isProcessing ? 'Merging...' : `Merge ${files.length} PDFs`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default MergePDF;
