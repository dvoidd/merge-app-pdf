import React, { useRef, useState } from 'react';
import type { Page } from '../App';
import FileDropzone from '../components/FileDropzone';
import {
  buildPdfFromPages,
  imagesToPDF,
  mergePDFs,
  renderPdfThumbnails,
} from '../utils/pdfUtils';
import { formatFileSize } from '../utils/format';
import { saveAs } from 'file-saver';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Download,
  File as FileIcon,
  GripVertical,
  Layers,
  Loader2,
  RefreshCw,
  RotateCcw,
  Trash2,
  X,
} from 'lucide-react';

interface ReorderReplacePDFProps {
  onNavigate: (page: Page) => void;
}

interface EditablePage {
  id: string;
  sourceBytes: Uint8Array;
  sourcePageIndex: number;
  thumbnailUrl: string;
  originLabel: string;
  replaced?: boolean;
}

const ReorderReplacePDF: React.FC<ReorderReplacePDFProps> = () => {
  // Step 1 state: files to merge first
  const [files, setFiles] = useState<File[]>([]);
  const [isMerging, setIsMerging] = useState(false);

  // Step 2 state: merged pages ready for drag-and-drop reorder & replace
  const [pages, setPages] = useState<EditablePage[]>([]);
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [isExporting, setIsExporting] = useState(false);
  const [outputName, setOutputName] = useState('reordered_document');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const replaceTargetIndexRef = useRef<number | null>(null);
  const replaceInputRef = useRef<HTMLInputElement>(null);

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

  const removeSourceFile = (index: number) => {
    setFiles((prev) => prev.filter((_, i) => i !== index));
  };

  const handleMergeFirst = async () => {
    if (files.length === 0) return;
    setIsMerging(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const mergedBytes = await mergePDFs(files);
      const thumbs = await renderPdfThumbnails(mergedBytes);

      const loadedPages: EditablePage[] = thumbs.map((t, idx) => ({
        id: `page-${Date.now()}-${idx}`,
        sourceBytes: mergedBytes,
        sourcePageIndex: t.pageIndex,
        thumbnailUrl: t.thumbnailUrl,
        originLabel: `Merged p.${t.pageIndex + 1}`,
      }));

      setPages(loadedPages);
      setSuccessMsg(
        `Merged ${files.length} file(s) into ${loadedPages.length} pages. Drag & drop any page to reorder or replace its content.`
      );
    } catch (error) {
      console.error('Error merging/rendering PDF:', error);
      setErrorMsg('Failed to merge or render PDF pages. Make sure none of the files are corrupted or encrypted.');
    } finally {
      setIsMerging(false);
    }
  };

  const movePage = (index: number, direction: 'left' | 'right') => {
    const target = direction === 'left' ? index - 1 : index + 1;
    if (target < 0 || target >= pages.length) return;
    setPages((prev) => {
      const next = [...prev];
      [next[index], next[target]] = [next[target], next[index]];
      return next;
    });
    setSuccessMsg(null);
  };

  const handleDropReorder = (dropIndex: number) => {
    if (dragIndex === null || dragIndex === dropIndex) {
      setDragIndex(null);
      return;
    }
    setPages((prev) => {
      const next = [...prev];
      const [moved] = next.splice(dragIndex, 1);
      next.splice(dropIndex, 0, moved);
      return next;
    });
    setDragIndex(null);
    setSuccessMsg(null);
  };

  const deletePage = (index: number) => {
    if (pages.length <= 1) return;
    setPages((prev) => prev.filter((_, i) => i !== index));
    setSuccessMsg(null);
  };

  const triggerReplacePage = (index: number) => {
    replaceTargetIndexRef.current = index;
    replaceInputRef.current?.click();
  };

  const handleReplaceFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const targetIndex = replaceTargetIndexRef.current;
    const selected = e.target.files?.[0];
    if (replaceInputRef.current) replaceInputRef.current.value = '';
    if (targetIndex === null || !selected) return;

    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      let replacementBytes: Uint8Array;
      if (selected.type === 'application/pdf' || selected.name.toLowerCase().endsWith('.pdf')) {
        replacementBytes = new Uint8Array(await selected.arrayBuffer());
      } else if (selected.type === 'image/jpeg' || selected.type === 'image/png') {
        replacementBytes = await imagesToPDF([selected]);
      } else {
        setErrorMsg('Replacement must be a PDF, JPG, or PNG file.');
        return;
      }

      const thumbs = await renderPdfThumbnails(replacementBytes);
      if (thumbs.length === 0) {
        setErrorMsg('Could not read any page from the replacement file.');
        return;
      }

      setPages((prev) =>
        prev.map((p, idx) =>
          idx === targetIndex
            ? {
                ...p,
                sourceBytes: replacementBytes,
                sourcePageIndex: 0,
                thumbnailUrl: thumbs[0].thumbnailUrl,
                originLabel: selected.name,
                replaced: true,
              }
            : p
        )
      );
      setSuccessMsg(`Page ${targetIndex + 1} replaced with "${selected.name}".`);
    } catch (error) {
      console.error('Error replacing page:', error);
      setErrorMsg('Failed to replace page content. Please try another PDF or JPG/PNG image.');
    }
  };

  const handleExport = async () => {
    if (pages.length === 0) return;
    setIsExporting(true);
    setErrorMsg(null);
    setSuccessMsg(null);
    try {
      const finalBytes = await buildPdfFromPages(
        pages.map((p) => ({
          sourceBytes: p.sourceBytes,
          sourcePageIndex: p.sourcePageIndex,
        }))
      );
      const blob = new Blob([finalBytes as BlobPart], { type: 'application/pdf' });
      const cleanName = (outputName.trim() || 'reordered_document').replace(/\.pdf$/i, '');
      saveAs(blob, `${cleanName}.pdf`);
      setSuccessMsg(`Exported ${pages.length} page(s) to ${cleanName}.pdf.`);
    } catch (error) {
      console.error('Error exporting PDF:', error);
      setErrorMsg('Failed to build final PDF.');
    } finally {
      setIsExporting(false);
    }
  };

  const resetAll = () => {
    setPages([]);
    setFiles([]);
    setErrorMsg(null);
    setSuccessMsg(null);
  };

  const isMergedStep = pages.length > 0;

  return (
    <div className="animate-fade-in page-wrapper" style={{ maxWidth: '980px' }}>
      <div className="page-header">
        <h1>Replace &amp; Reorder PDF</h1>
        <p>Merge your PDFs first, then drag &amp; drop to reorder or replace individual page contents.</p>
      </div>

      {/* Step indicator */}
      <div
        style={{
          display: 'flex',
          justifyContent: 'center',
          gap: '0.75rem',
          flexWrap: 'wrap',
          marginBottom: '1.5rem',
        }}
      >
        <span className={`nav-pill ${!isMergedStep ? 'active' : ''}`} style={{ cursor: 'default' }}>
          1. Upload &amp; Merge PDFs
        </span>
        <span className={`nav-pill ${isMergedStep ? 'active' : ''}`} style={{ cursor: 'default' }}>
          2. Drag &amp; Drop Reorder / Replace Pages
        </span>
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

      {!isMergedStep ? (
        <>
          <div className="glass-panel" style={{ marginBottom: '1.5rem' }}>
            <FileDropzone
              onFilesSelected={handleFilesSelected}
              accept="application/pdf,.pdf"
              label="Drag & drop PDF files here, or click to select"
              hint="Files must be merged first before rearranging or replacing pages"
            />
          </div>

          {files.length > 0 && (
            <div className="glass-panel">
              <div className="panel-toolbar">
                <h3>Files to Merge ({files.length})</h3>
                <button className="btn-ghost-danger" onClick={() => setFiles([])}>
                  <Trash2 size={14} />
                  Clear all
                </button>
              </div>

              <div style={{ display: 'flex', flexDirection: 'column', gap: '0.5rem', marginBottom: '1.5rem' }}>
                {files.map((file, idx) => (
                  <div key={`${file.name}-${file.size}-${idx}`} className="file-row">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', minWidth: 0 }}>
                      <span className="order-badge">{idx + 1}</span>
                      <FileIcon size={18} color="var(--primary-color)" style={{ flexShrink: 0 }} />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 500 }}>
                          {file.name}
                        </div>
                        <div style={{ fontSize: '0.78rem', color: 'var(--text-secondary)' }}>
                          {formatFileSize(file.size)}
                        </div>
                      </div>
                    </div>
                    <button
                      onClick={() => removeSourceFile(idx)}
                      className="btn-icon danger"
                      aria-label={`Remove ${file.name}`}
                    >
                      <X size={15} />
                    </button>
                  </div>
                ))}
              </div>

              <div className="panel-footer" style={{ justifyContent: 'flex-end' }}>
                <button className="btn-primary" onClick={handleMergeFirst} disabled={isMerging}>
                  {isMerging ? <Loader2 size={18} className="spin" /> : <Layers size={18} />}
                  {isMerging
                    ? 'Merging & Rendering Pages...'
                    : files.length > 1
                      ? `Merge ${files.length} PDFs & Arrange Pages`
                      : 'Load PDF Pages'}
                </button>
              </div>
            </div>
          )}
        </>
      ) : (
        <div className="glass-panel">
          <div className="panel-toolbar">
            <div>
              <h3>Merged Pages ({pages.length})</h3>
              <p style={{ fontSize: '0.84rem', color: 'var(--text-secondary)', marginTop: '0.2rem' }}>
                Drag any page card onto another to reorder, or click Replace to swap its content.
              </p>
            </div>
            <button className="btn-secondary" onClick={resetAll}>
              <RotateCcw size={15} />
              Start Over
            </button>
          </div>

          <input
            ref={replaceInputRef}
            type="file"
            accept="application/pdf,.pdf,image/jpeg,image/png"
            onChange={handleReplaceFileChange}
            style={{ display: 'none' }}
          />

          <div
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fill, minmax(175px, 1fr))',
              gap: '1.15rem',
              marginBottom: '1.5rem',
            }}
          >
            {pages.map((page, index) => (
              <div
                key={page.id}
                draggable
                onDragStart={() => setDragIndex(index)}
                onDragOver={(e) => e.preventDefault()}
                onDrop={() => handleDropReorder(index)}
                onDragEnd={() => setDragIndex(null)}
                style={{
                  background: 'rgba(255, 255, 255, 0.03)',
                  borderRadius: '14px',
                  padding: '0.75rem',
                  border:
                    dragIndex === index
                      ? '2px dashed var(--primary-color)'
                      : page.replaced
                        ? '1px solid rgba(16, 185, 129, 0.45)'
                        : '1px solid var(--border-color)',
                  opacity: dragIndex === index ? 0.55 : 1,
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '0.6rem',
                  cursor: 'grab',
                  transition: 'transform 0.15s, border-color 0.2s',
                }}
              >
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.35rem' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <GripVertical size={14} color="var(--text-secondary)" />
                    <span className="order-badge">#{index + 1}</span>
                  </div>
                  {page.replaced && (
                    <span
                      style={{
                        fontSize: '0.7rem',
                        fontWeight: 600,
                        color: '#6ee7b7',
                        background: 'rgba(16, 185, 129, 0.15)',
                        padding: '0.15rem 0.45rem',
                        borderRadius: '999px',
                      }}
                    >
                      Replaced
                    </span>
                  )}
                </div>

                <div
                  style={{
                    width: '100%',
                    aspectRatio: '3 / 4',
                    background: '#fff',
                    borderRadius: '8px',
                    overflow: 'hidden',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <img
                    src={page.thumbnailUrl}
                    alt={`Page ${index + 1}`}
                    draggable={false}
                    style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                  />
                </div>

                <div
                  style={{
                    fontSize: '0.75rem',
                    color: 'var(--text-secondary)',
                    whiteSpace: 'nowrap',
                    overflow: 'hidden',
                    textOverflow: 'ellipsis',
                  }}
                  title={page.originLabel}
                >
                  {page.originLabel}
                </div>

                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: '0.3rem' }}>
                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                    <button
                      className="btn-icon"
                      style={{ width: '1.85rem', height: '1.85rem' }}
                      onClick={() => movePage(index, 'left')}
                      disabled={index === 0}
                      aria-label={`Move page ${index + 1} earlier`}
                      title="Move left"
                    >
                      <ArrowLeft size={13} />
                    </button>
                    <button
                      className="btn-icon"
                      style={{ width: '1.85rem', height: '1.85rem' }}
                      onClick={() => movePage(index, 'right')}
                      disabled={index === pages.length - 1}
                      aria-label={`Move page ${index + 1} later`}
                      title="Move right"
                    >
                      <ArrowRight size={13} />
                    </button>
                  </div>

                  <div style={{ display: 'flex', gap: '0.25rem' }}>
                    <button
                      className="btn-icon"
                      style={{ width: '1.85rem', height: '1.85rem', color: '#93c5fd' }}
                      onClick={() => triggerReplacePage(index)}
                      aria-label={`Replace page ${index + 1}`}
                      title="Replace page content (PDF/Image)"
                    >
                      <RefreshCw size={13} />
                    </button>
                    <button
                      className="btn-icon danger"
                      style={{ width: '1.85rem', height: '1.85rem' }}
                      onClick={() => deletePage(index)}
                      disabled={pages.length <= 1}
                      aria-label={`Delete page ${index + 1}`}
                      title="Delete page"
                    >
                      <Trash2 size={13} />
                    </button>
                  </div>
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
                placeholder="reordered_document"
                aria-label="Output PDF filename"
              />
            </label>

            <button className="btn-primary" onClick={handleExport} disabled={isExporting}>
              {isExporting ? <Loader2 size={18} className="spin" /> : <Download size={18} />}
              {isExporting ? 'Building PDF...' : `Download Final PDF (${pages.length} pages)`}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};

export default ReorderReplacePDF;
