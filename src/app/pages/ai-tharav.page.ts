import { Component, computed, effect, inject, signal } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { IonButton, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { documentTextOutline, downloadOutline, sparklesOutline } from 'ionicons/icons';
import type { Content, ContentText, TDocumentDefinitions } from 'pdfmake/interfaces';

import { GpStoreService } from '../core/gp-store.service';
import { ReportExportService } from '../core/report-export.service';
import { SupabaseService } from '../services/supabase.service';

@Component({
  selector: 'app-ai-tharav-page',
  standalone: true,
  templateUrl: './ai-tharav.page.html',
  styleUrl: './ai-tharav.page.scss',
  imports: [FormsModule, IonButton, IonContent, IonIcon],
})
export class AiTharavPage {
  private readonly store = inject(GpStoreService);
  private readonly exporter = inject(ReportExportService);
  private readonly supabase = inject(SupabaseService);

  readonly meetingType = signal<'मासिक सभा' | 'ग्रामसभा' | 'विशेष सभा'>('ग्रामसभा');
  readonly meetingDate = signal(this.currentDate());
  readonly resolutionNumber = signal('');
  readonly applicationText = signal('');
  readonly attachmentName = signal('');
  readonly attachment = signal<{ name: string; mimeType: string; base64: string } | null>(null);
  readonly draft = signal('');
  readonly statusMessage = signal('');
  readonly isGenerating = signal(false);
  readonly isSaving = signal(false);
  readonly canGenerate = computed(() => Boolean(this.store.scope()));

  constructor() {
    addIcons({ documentTextOutline, downloadOutline, sparklesOutline });
    effect(() => this.store.scope());
  }

  async selectAttachment(event: Event): Promise<void> {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file) {
      return;
    }
    if (!file.type.startsWith('image/') && file.type !== 'application/pdf') {
      this.statusMessage.set('फक्त फोटो किंवा PDF फाईल निवडा.');
      return;
    }
    if (file.size > 8 * 1024 * 1024) {
      this.statusMessage.set('फाईल ८ MB पेक्षा कमी असावी.');
      return;
    }

    try {
      const base64 = await this.readFile(file);
      this.attachment.set({ name: file.name, mimeType: file.type, base64 });
      this.attachmentName.set(file.name);
      this.statusMessage.set('फाईल तयार आहे. ऑनलाइन AI मसुद्यात OCR साठी पाठवली जाईल.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'फाईल वाचता आली नाही.');
    }
  }

  async generateDraft(): Promise<void> {
    const scope = this.store.scope();
    if (!scope) {
      this.statusMessage.set('AI मसुद्यासाठी आधी ग्रामपंचायत scope निवडा.');
      return;
    }
    if (!this.meetingDate() || (!this.applicationText().trim() && !this.attachment())) {
      this.statusMessage.set('बैठकीची तारीख आणि अर्जाचा मजकूर किंवा फोटो/PDF द्या.');
      return;
    }

    this.isGenerating.set(true);
    this.statusMessage.set('');
    try {
      if (!this.store.isOnline()) {
        throw new Error('इंटरनेट उपलब्ध नाही; ऑफलाइन नमुना वापरला.');
      }

      const { data, error } = await this.supabase.client.functions.invoke('draft-resolution', {
        body: {
          gram_panchayat_id: scope.gram_panchayat_id,
          subdomain: scope.subdomain,
          meeting_type: this.meetingType(),
          meeting_date: this.meetingDate(),
          resolution_number: this.resolutionNumber().trim() || null,
          application_text: this.applicationText().trim(),
          attachment: this.attachment(),
        },
      });
      if (error) {
        throw new Error(`AI सेवा उपलब्ध नाही: ${error.message}`);
      }

      const response = this.readDraftResponse(data);
      this.draft.set(response.draft);
      if (response.extractedText) {
        this.applicationText.set(response.extractedText);
      }
      this.statusMessage.set('AI मसुदा तयार झाला. मजकूर तपासून आवश्यक ते बदल करा.');
    } catch (error) {
      this.draft.set(this.offlineTemplate());
      const reason = error instanceof Error ? error.message : 'AI मसुदा तयार करता आला नाही.';
      this.statusMessage.set(`${reason} ऑफलाइन मराठी नमुना संपादनासाठी तयार आहे; अपलोड फाईलचे OCR झालेले नाही.`);
    } finally {
      this.isGenerating.set(false);
    }
  }

  async saveDraft(): Promise<void> {
    const body = this.draft().trim();
    if (!body) {
      this.statusMessage.set('जतन करण्यापूर्वी ठरावाचा मजकूर तयार करा.');
      return;
    }
    this.isSaving.set(true);
    this.statusMessage.set('');
    try {
      await this.store.addRecord({
        collection: 'resolutions',
        data: {
          title: `${this.meetingType()} ठराव`,
          resolutionNumber: this.resolutionNumber().trim() || undefined,
          date: this.meetingDate(),
          body,
        },
      });
      this.statusMessage.set('ठरावाचा मसुदा या डिव्हाइसवर जतन झाला.');
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'ठराव जतन करता आला नाही.');
    } finally {
      this.isSaving.set(false);
    }
  }

  async downloadPdf(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadPdf(this.buildPdf(), `tharav-${this.meetingDate()}`);
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'PDF तयार करता आला नाही.');
    }
  }

  async downloadWord(): Promise<void> {
    this.statusMessage.set('');
    try {
      await this.exporter.downloadWord(
        {
          title: `${this.meetingType()} ठराव`,
          subtitle: `दिनांक: ${this.meetingDate()} · ठराव क्रमांक: ${this.resolutionNumber().trim() || '—'}`,
          paragraphs: this.resolutionSections(),
          orientation: 'portrait',
        },
        `tharav-${this.meetingDate()}`,
      );
    } catch (error) {
      this.statusMessage.set(error instanceof Error ? error.message : 'Word दस्तऐवज तयार करता आला नाही.');
    }
  }

  private readDraftResponse(data: unknown): { draft: string; extractedText: string | null } {
    if (typeof data !== 'object' || data === null || !('draft' in data) || typeof data.draft !== 'string') {
      throw new Error('AI सेवा अपेक्षित ठराव मजकूर परत करत नाही.');
    }
    const extractedText =
      'extracted_text' in data && typeof data.extracted_text === 'string' ? data.extracted_text : null;
    return { draft: data.draft, extractedText };
  }

  private offlineTemplate(): string {
    const source = this.applicationText().trim() || '[अर्ज / विषयाचा तपशील येथे लिहा]';
    const number = this.resolutionNumber().trim() || '[ठराव क्रमांक]';
    return [
      `ग्रामपंचायत सभा: ${this.meetingType()}`,
      `दिनांक: ${this.meetingDate()}`,
      `ठराव क्रमांक: ${number}`,
      '',
      'सूचना:',
      source,
      '',
      'चर्चा:',
      'सभेमध्ये वरील विषयावर चर्चा करण्यात आली. संबंधित माहिती व कागदपत्रांचा विचार करून निर्णय घेण्यात आला.',
      '',
      'ठराव:',
      'सभेच्या निर्णयानुसार, वरील विषयासंबंधी लागू नियम व उपलब्ध तरतुदींच्या अधीन राहून आवश्यक कार्यवाही करण्याचे ठरविण्यात आले.',
      '',
      'टीप: हा ऑफलाइन नमुना आहे. अधिकृत वापरापूर्वी तथ्ये, नियम आणि मंजुरी तपासून संपादित करा.',
    ].join('\n');
  }

  private resolutionSections(): string[] {
    const value = this.draft().trim();
    if (!value) {
      return ['मसुदा तयार केलेला नाही.'];
    }
    return value.split(/\n{2,}/).filter(Boolean);
  }

  private currentDate(): string {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  }

  private async readFile(file: File): Promise<string> {
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () =>
        typeof reader.result === 'string' ? resolve(reader.result) : reject(new Error('फाईल डेटा वाचता आला नाही.'));
      reader.onerror = () => reject(reader.error ?? new Error('फाईल वाचता आली नाही.'));
      reader.readAsDataURL(file);
    });
    const separator = dataUrl.indexOf(',');
    if (separator < 0) {
      throw new Error('फाईलचा डेटा योग्य स्वरूपात नाही.');
    }
    return dataUrl.slice(separator + 1);
  }

  private buildPdf(): TDocumentDefinitions {
    const text = (value: string, bold = false): ContentText => this.exporter.pdfText(value, { bold, fontSize: 11 });
    const content: Content[] = [
      {
        ...this.exporter.pdfText(`${this.meetingType()} ठराव`, { bold: true, fontSize: 16, alignment: 'center' }),
        margin: [0, 0, 0, 10],
      },
      {
        ...this.exporter.pdfText(
          `दिनांक: ${this.meetingDate()} · ठराव क्रमांक: ${this.resolutionNumber().trim() || '—'}`,
          { alignment: 'center', fontSize: 10 },
        ),
        margin: [0, 0, 0, 18],
      },
    ];
    for (const paragraph of this.resolutionSections()) {
      const sectionHeader = /^(सूचना:|चर्चा:|ठराव:)/u.test(paragraph);
      content.push({ ...text(paragraph, sectionHeader), margin: [0, sectionHeader ? 10 : 3, 0, 3], lineHeight: 1.4 });
    }
    return {
      pageSize: 'A4',
      pageOrientation: 'portrait',
      pageMargins: [52, 48, 52, 48],
      defaultStyle: { font: 'Roboto', fontSize: 11 },
      content,
    };
  }
}
