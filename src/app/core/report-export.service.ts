import { DOCUMENT } from '@angular/common';
import { Injectable, inject } from '@angular/core';
import { Document, PageOrientation, Packer, Paragraph, Table, TableCell, TableRow, TextRun, WidthType } from 'docx';
import { saveAs } from 'file-saver';
import type {
  ContentText,
  TCreatedPdf,
  TDocumentDefinitions,
  TFontDictionary,
  TVirtualFileSystem,
} from 'pdfmake/interfaces';

interface PdfMakeApi {
  addFonts(fonts: TFontDictionary): void;
  addVirtualFileSystem(vfs: TVirtualFileSystem): void;
  createPdf(definition: TDocumentDefinitions): TCreatedPdf;
}

export type ReportOrientation = 'portrait' | 'landscape';

export interface WordReport {
  title: string;
  subtitle?: string;
  paragraphs?: string[];
  headers?: string[];
  rows?: string[][];
  signatory?: string[];
  orientation?: ReportOrientation;
}

@Injectable({ providedIn: 'root' })
export class ReportExportService {
  private readonly document = inject(DOCUMENT);
  private readonly browserWindow = this.document.defaultView;
  private fontSetup: Promise<PdfMakeApi> | null = null;

  pdfText(
    value: string,
    style: { bold?: boolean; fontSize?: number; alignment?: 'left' | 'center' | 'right' } = {},
  ): ContentText {
    const parts = value.match(
      /(?:\p{Script_Extensions=Devanagari}|\u200c|\u200d|₹)+|(?:(?!\p{Script_Extensions=Devanagari}|\u200c|\u200d|₹)[\s\S])+/gu,
    ) ?? [value];
    return {
      text: parts.map((text) => ({
        text,
        font: /(?:\p{Script_Extensions=Devanagari}|\u200c|\u200d|₹)/u.test(text) ? 'NotoDevanagari' : 'Roboto',
      })),
      ...style,
    };
  }

  async downloadPdf(definition: TDocumentDefinitions, filename: string): Promise<void> {
    const pdfMake = await this.ensurePdfFonts();
    pdfMake.createPdf(definition).download(this.withExtension(filename, '.pdf'));
  }

  async downloadWord(report: WordReport, filename: string): Promise<void> {
    const children: (Paragraph | Table)[] = [
      new Paragraph({
        heading: 'Title',
        children: [new TextRun({ text: report.title, bold: true, font: 'Noto Sans Devanagari' })],
      }),
    ];

    if (report.subtitle) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: report.subtitle, font: 'Noto Sans Devanagari' })],
        }),
      );
    }

    for (const paragraph of report.paragraphs ?? []) {
      children.push(
        new Paragraph({
          children: [new TextRun({ text: paragraph, font: 'Noto Sans Devanagari' })],
        }),
      );
    }

    if (report.headers?.length) {
      const rows = [
        report.headers,
        ...(report.rows ?? []).map((row) => report.headers!.map((_, index) => row[index] ?? '—')),
      ];
      children.push(
        new Table({
          width: { size: 100, type: WidthType.PERCENTAGE },
          rows: rows.map(
            (row, rowIndex) =>
              new TableRow({
                tableHeader: rowIndex === 0,
                children: row.map(
                  (cell) =>
                    new TableCell({
                      children: [
                        new Paragraph({
                          children: [
                            new TextRun({
                              text: cell,
                              bold: rowIndex === 0,
                              font: 'Noto Sans Devanagari',
                            }),
                          ],
                        }),
                      ],
                    }),
                ),
              }),
          ),
        }),
      );
    }

    if (report.signatory?.length) {
      children.push(
        new Paragraph({
          spacing: { before: 600 },
          alignment: 'right',
          children: report.signatory.map(
            (line, index) =>
              new TextRun({
                text: line,
                bold: index === 0,
                break: index > 0 ? 1 : undefined,
                font: 'Noto Sans Devanagari',
              }),
          ),
        }),
      );
    }

    const orientation = report.orientation === 'landscape' ? PageOrientation.LANDSCAPE : PageOrientation.PORTRAIT;
    const wordDocument = new Document({
      styles: {
        default: {
          document: {
            run: { font: 'Noto Sans Devanagari', size: 20 },
          },
        },
      },
      sections: [
        {
          properties: {
            page: {
              size: { width: 16838, height: 11906, orientation },
              margin: { top: 720, right: 720, bottom: 720, left: 720 },
            },
          },
          children,
        },
      ],
    });

    saveAs(await Packer.toBlob(wordDocument), this.withExtension(filename, '.docx'));
  }

  private async ensurePdfFonts(): Promise<PdfMakeApi> {
    this.fontSetup ??= this.loadPdfFonts();
    return this.fontSetup;
  }

  private async loadPdfFonts(): Promise<PdfMakeApi> {
    if (!this.browserWindow) {
      throw new Error('PDF तयार करण्यासाठी browser उपलब्ध नाही.');
    }

    const [pdfModule, fontModule] = await Promise.all([
      import('pdfmake/build/pdfmake'),
      import('pdfmake/build/vfs_fonts'),
    ]);
    const pdfMakeCandidate: unknown = 'default' in pdfModule ? pdfModule.default : pdfModule;
    if (!this.isPdfMakeApi(pdfMakeCandidate)) {
      throw new Error('PDF तयार करण्यासाठी pdfmake API उपलब्ध नाही.');
    }
    const pdfMake: PdfMakeApi = pdfMakeCandidate;
    const regularFile = 'noto-sans-devanagari-devanagari-400-normal.woff';
    const boldFile = 'noto-sans-devanagari-devanagari-700-normal.woff';
    const files = await Promise.all(
      [regularFile, boldFile].map(async (filename) => {
        const url = new URL(`assets/fonts/${filename}`, this.document.baseURI);
        const response = await this.browserWindow!.fetch(url);
        if (!response.ok) {
          throw new Error(`PDF साठी Noto Sans Devanagari font लोड झाला नाही: ${filename}`);
        }

        const bytes = new Uint8Array(await response.arrayBuffer());
        let binary = '';
        for (let offset = 0; offset < bytes.length; offset += 0x8000) {
          binary += String.fromCharCode(...bytes.subarray(offset, offset + 0x8000));
        }
        return [filename, this.browserWindow!.btoa(binary)] as const;
      }),
    );

    const defaultFonts = 'default' in fontModule ? fontModule.default : fontModule;
    pdfMake.addVirtualFileSystem({
      ...defaultFonts,
      ...Object.fromEntries(files),
    });
    pdfMake.addFonts({
      NotoDevanagari: {
        normal: regularFile,
        bold: boldFile,
      },
    });
    return pdfMake;
  }

  private isPdfMakeApi(candidate: unknown): candidate is PdfMakeApi {
    return (
      typeof candidate === 'object' &&
      candidate !== null &&
      'addFonts' in candidate &&
      typeof candidate.addFonts === 'function' &&
      'addVirtualFileSystem' in candidate &&
      typeof candidate.addVirtualFileSystem === 'function' &&
      'createPdf' in candidate &&
      typeof candidate.createPdf === 'function'
    );
  }

  private withExtension(filename: string, extension: '.pdf' | '.docx'): string {
    const baseName = filename.replace(/\.(pdf|docx)$/i, '');
    return `${baseName}${extension}`;
  }
}
