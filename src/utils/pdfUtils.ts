import { PDFDocument } from 'pdf-lib';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url';

// Use local worker via Vite URL import to avoid CDN and CORS issues
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorkerUrl;

export const mergePDFs = async (files: File[]): Promise<Uint8Array> => {
  const mergedPdf = await PDFDocument.create();

  for (const file of files) {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await PDFDocument.load(arrayBuffer);
    const copiedPages = await mergedPdf.copyPages(pdf, pdf.getPageIndices());
    copiedPages.forEach((page) => {
      mergedPdf.addPage(page);
    });
  }

  return await mergedPdf.save();
};

export interface ImagesToPDFOptions {
  fitA4?: boolean;
}

const A4_PT_WIDTH = 595.28;
const A4_PT_HEIGHT = 841.89;

export const imagesToPDF = async (
  files: File[],
  options: ImagesToPDFOptions = {}
): Promise<Uint8Array> => {
  const pdfDoc = await PDFDocument.create();

  for (const file of files) {
    const imageBytes = await file.arrayBuffer();
    let image;

    if (file.type === 'image/jpeg' || file.type === 'image/jpg') {
      image = await pdfDoc.embedJpg(imageBytes);
    } else if (file.type === 'image/png') {
      image = await pdfDoc.embedPng(imageBytes);
    } else {
      throw new Error(`Unsupported image type: ${file.type}`);
    }

    const { width, height } = image.scale(1);
    if (options.fitA4) {
      const page = pdfDoc.addPage([A4_PT_WIDTH, A4_PT_HEIGHT]);
      const scale = Math.min(A4_PT_WIDTH / width, A4_PT_HEIGHT / height);
      const drawW = width * scale;
      const drawH = height * scale;
      page.drawImage(image, {
        x: (A4_PT_WIDTH - drawW) / 2,
        y: (A4_PT_HEIGHT - drawH) / 2,
        width: drawW,
        height: drawH,
      });
    } else {
      const page = pdfDoc.addPage([width, height]);
      page.drawImage(image, {
        x: 0,
        y: 0,
        width,
        height,
      });
    }
  }

  return await pdfDoc.save();
};

export interface PDFImageExtract {
  pageNumber: number;
  blob: Blob;
  dataUrl: string;
}

export const extractImagesFromPDF = async (file: File): Promise<PDFImageExtract[]> => {
  const arrayBuffer = await file.arrayBuffer();

  const loadingTask = pdfjsLib.getDocument({ data: arrayBuffer });
  const pdf = await loadingTask.promise;
  const numPages = pdf.numPages;

  const extractedImages: PDFImageExtract[] = [];

  for (let i = 1; i <= numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 2.0 });

    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) continue;

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({
      canvasContext: context,
      viewport,
    } as Parameters<typeof page.render>[0]).promise;

    const blob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((b) => {
        if (b) resolve(b);
        else reject(new Error('Canvas to Blob failed'));
      }, 'image/png');
    });

    extractedImages.push({
      pageNumber: i,
      blob,
      dataUrl: canvas.toDataURL('image/png'),
    });
  }

  return extractedImages;
};

export interface RenderedPageThumb {
  pageIndex: number;
  thumbnailUrl: string;
}

/** Render lightweight page thumbnails from raw PDF bytes for drag-and-drop page organizing. */
export const renderPdfThumbnails = async (pdfBytes: Uint8Array): Promise<RenderedPageThumb[]> => {
  const copy = pdfBytes.slice();
  const loadingTask = pdfjsLib.getDocument({ data: copy });
  const pdf = await loadingTask.promise;
  const thumbs: RenderedPageThumb[] = [];

  for (let i = 1; i <= pdf.numPages; i++) {
    const page = await pdf.getPage(i);
    const viewport = page.getViewport({ scale: 0.65 });
    const canvas = document.createElement('canvas');
    const context = canvas.getContext('2d');
    if (!context) continue;

    canvas.height = viewport.height;
    canvas.width = viewport.width;

    await page.render({
      canvasContext: context,
      viewport,
    } as Parameters<typeof page.render>[0]).promise;

    thumbs.push({
      pageIndex: i - 1,
      thumbnailUrl: canvas.toDataURL('image/jpeg', 0.85),
    });
  }

  return thumbs;
};

export interface PageSourceRef {
  sourceBytes: Uint8Array;
  sourcePageIndex: number;
}

/** Assemble a new PDF document from an ordered list of source PDF pages. */
export const buildPdfFromPages = async (pages: PageSourceRef[]): Promise<Uint8Array> => {
  const outPdf = await PDFDocument.create();
  const loadedDocs = new Map<Uint8Array, PDFDocument>();

  for (const item of pages) {
    let srcDoc = loadedDocs.get(item.sourceBytes);
    if (!srcDoc) {
      srcDoc = await PDFDocument.load(item.sourceBytes);
      loadedDocs.set(item.sourceBytes, srcDoc);
    }
    const [copied] = await outPdf.copyPages(srcDoc, [item.sourcePageIndex]);
    outPdf.addPage(copied);
  }

  return await outPdf.save();
};
