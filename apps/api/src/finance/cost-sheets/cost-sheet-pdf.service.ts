import { Injectable } from '@nestjs/common';
import PDFDocument from 'pdfkit';
import {
  formatCurrencyAmount,
  formatDualDate,
  type CostSheet,
  type CostSheetLine,
} from '@betflow/shared';

const PAGE_MARGIN = 40;
const CONTENT_WIDTH = 515;

const COLORS = {
  primary: '#233b66',
  dark: '#0f172a',
  muted: '#475569',
  faint: '#94a3b8',
  accentBg: '#f8fafc',
  border: '#cbd5e1',
  warning: '#b26000',
};

@Injectable()
export class CostSheetPdfService {
  /**
   * Renders a branded cost sheet.
   *
   * Every statutory line prints its own legal citation. Proclamation No.
   * 1357/2024 bars real estate marketing material from carrying claims that
   * cannot be verified, and a cost sheet handed to a buyer is marketing
   * material, so each figure states the law it comes from and the sheet is
   * labelled an indicative estimate rather than a tax invoice.
   */
  async generate(sheet: CostSheet): Promise<Buffer> {
    return new Promise((resolve, reject) => {
      const doc = new PDFDocument({
        size: 'A4',
        margin: PAGE_MARGIN,
        info: {
          Title: `Cost_Sheet_Unit_${sheet.unitNumber}`,
          Author: 'BetFlow CRM',
          Subject: `Indicative cost sheet — Unit ${sheet.unitNumber}`,
        },
      });

      const buffers: Buffer[] = [];
      doc.on('data', (chunk) => buffers.push(chunk));
      doc.on('end', () => resolve(Buffer.concat(buffers)));
      doc.on('error', reject);

      const money = (value: number) =>
        formatCurrencyAmount(value, sheet.currency);

      this.header(doc, sheet);
      let y = this.unitBlock(doc, sheet, 150);
      y = this.chargesTable(doc, sheet, y, money);
      y = this.totalBlock(doc, sheet, y, money);

      if (sheet.paymentSchedule.length > 0) {
        y = this.scheduleTable(doc, sheet, y, money);
      }

      if (sheet.unconfirmedCodes.length > 0) {
        y = this.unconfirmedNotice(doc, sheet, y);
      }

      this.footer(doc, sheet, y);
      doc.end();
    });
  }

  private header(doc: PDFKit.PDFDocument, sheet: CostSheet) {
    doc.rect(PAGE_MARGIN, PAGE_MARGIN, CONTENT_WIDTH, 60).fill(COLORS.primary);

    doc
      .fillColor('#ffffff')
      .fontSize(16)
      .font('Helvetica-Bold')
      .text('BETFLOW REAL ESTATE', PAGE_MARGIN + 15, PAGE_MARGIN + 14);

    doc
      .fontSize(9)
      .font('Helvetica')
      .fillColor('#c7d2e8')
      .text(
        'Addis Ababa, Ethiopia  |  Indicative Cost Sheet',
        PAGE_MARGIN + 15,
        PAGE_MARGIN + 36,
      );

    doc
      .fillColor('#ffffff')
      .fontSize(13)
      .font('Helvetica-Bold')
      .text(`Unit ${sheet.unitNumber}`, PAGE_MARGIN, PAGE_MARGIN + 18, {
        width: CONTENT_WIDTH - 15,
        align: 'right',
      });

    doc
      .fillColor(COLORS.dark)
      .fontSize(12)
      .font('Helvetica-Bold')
      .text('PROPERTY COST SHEET', PAGE_MARGIN, PAGE_MARGIN + 78, {
        width: CONTENT_WIDTH,
        align: 'center',
      });

    doc
      .fontSize(8.5)
      .font('Helvetica-Oblique')
      .fillColor(COLORS.muted)
      .text(
        'Indicative estimate for discussion. Not a tax invoice or a demand for payment.',
        PAGE_MARGIN,
        PAGE_MARGIN + 95,
        { width: CONTENT_WIDTH, align: 'center' },
      );
  }

  private unitBlock(
    doc: PDFKit.PDFDocument,
    sheet: CostSheet,
    y: number,
  ): number {
    const rows: Array<[string, string]> = [
      ['Project', sheet.projectName],
      ['Building', sheet.buildingName],
      ['Floor', sheet.floorName],
      ['Unit type', sheet.unitType],
      ['Area', sheet.areaSqm ? `${sheet.areaSqm} m²` : '—'],
    ];

    doc
      .rect(PAGE_MARGIN, y, CONTENT_WIDTH, 18 + rows.length * 14)
      .fill(COLORS.accentBg);

    doc
      .fillColor(COLORS.dark)
      .fontSize(9)
      .font('Helvetica-Bold')
      .text('PROPERTY', PAGE_MARGIN + 10, y + 6);

    let rowY = y + 20;
    for (const [label, value] of rows) {
      doc
        .fontSize(8.5)
        .font('Helvetica')
        .fillColor(COLORS.muted)
        .text(label, PAGE_MARGIN + 10, rowY, { width: 110 });
      doc
        .font('Helvetica-Bold')
        .fillColor(COLORS.dark)
        .text(value, PAGE_MARGIN + 125, rowY, { width: 370 });
      rowY += 14;
    }

    return rowY + 12;
  }

  private chargesTable(
    doc: PDFKit.PDFDocument,
    sheet: CostSheet,
    startY: number,
    money: (v: number) => string,
  ): number {
    let y = startY;

    doc
      .fillColor(COLORS.dark)
      .fontSize(9)
      .font('Helvetica-Bold')
      .text('PRICE & STATUTORY CHARGES', PAGE_MARGIN, y);
    y += 16;

    // Header row
    doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, 16).fill(COLORS.primary);
    doc
      .fillColor('#ffffff')
      .fontSize(8)
      .font('Helvetica-Bold')
      .text('DESCRIPTION', PAGE_MARGIN + 8, y + 5, { width: 240 })
      .text('RATE', PAGE_MARGIN + 255, y + 5, { width: 50 })
      .text('AMOUNT', PAGE_MARGIN + 310, y + 5, {
        width: 195,
        align: 'right',
      });
    y += 16;

    // Unit price
    y = this.chargeRow(
      doc,
      y,
      'Unit price',
      '',
      money(sheet.unitPrice),
      null,
      false,
    );

    for (const line of sheet.buyerLines) {
      y = this.chargeRow(
        doc,
        y,
        line.label,
        this.rateText(line),
        line.kind === 'EXEMPT' ? 'Exempt' : money(line.amount),
        line.legalBasis,
        line.unconfirmed,
      );
    }

    return y + 4;
  }

  private chargeRow(
    doc: PDFKit.PDFDocument,
    y: number,
    label: string,
    rate: string,
    amount: string,
    legalBasis: string | null,
    unconfirmed: boolean,
  ): number {
    const height = legalBasis ? 24 : 16;

    doc
      .moveTo(PAGE_MARGIN, y + height)
      .lineTo(PAGE_MARGIN + CONTENT_WIDTH, y + height)
      .strokeColor(COLORS.border)
      .lineWidth(0.4)
      .stroke();

    doc
      .fillColor(unconfirmed ? COLORS.warning : COLORS.dark)
      .fontSize(8.5)
      .font('Helvetica')
      .text(label, PAGE_MARGIN + 8, y + 4, { width: 240 });

    doc
      .fillColor(COLORS.muted)
      .text(rate, PAGE_MARGIN + 255, y + 4, { width: 50 });

    doc
      .fillColor(unconfirmed ? COLORS.warning : COLORS.dark)
      .font('Helvetica-Bold')
      .text(amount, PAGE_MARGIN + 310, y + 4, {
        width: 195,
        align: 'right',
      });

    if (legalBasis) {
      doc
        .fontSize(6.5)
        .font('Helvetica-Oblique')
        .fillColor(COLORS.faint)
        .text(legalBasis, PAGE_MARGIN + 8, y + 15, { width: 480 });
    }

    return y + height;
  }

  private rateText(line: CostSheetLine): string {
    if (line.kind === 'EXEMPT') return '—';
    if (line.ratePercent !== null) return `${line.ratePercent}%`;
    return 'Fixed';
  }

  private totalBlock(
    doc: PDFKit.PDFDocument,
    sheet: CostSheet,
    startY: number,
    money: (v: number) => string,
  ): number {
    let y = startY + 6;

    doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, 26).fill(COLORS.primary);
    doc
      .fillColor('#ffffff')
      .fontSize(10)
      .font('Helvetica-Bold')
      .text('TOTAL PAYABLE BY BUYER', PAGE_MARGIN + 10, y + 8, { width: 280 })
      .text(money(sheet.totalPayableByBuyer), PAGE_MARGIN + 300, y + 8, {
        width: 205,
        align: 'right',
      });
    y += 34;

    if (sheet.sellerLines.length > 0) {
      doc
        .fillColor(COLORS.muted)
        .fontSize(8)
        .font('Helvetica-Bold')
        .text('Borne by the seller (not included above)', PAGE_MARGIN, y);
      y += 12;

      for (const line of sheet.sellerLines) {
        doc
          .fontSize(7.5)
          .font('Helvetica')
          .fillColor(COLORS.muted)
          .text(`${line.label} — ${line.legalBasis}`, PAGE_MARGIN + 8, y, {
            width: 400,
          });
        doc
          .font('Helvetica-Bold')
          .text(money(line.amount), PAGE_MARGIN + 410, y, {
            width: 95,
            align: 'right',
          });
        y += 12;
      }
      y += 6;
    }

    return y;
  }

  private scheduleTable(
    doc: PDFKit.PDFDocument,
    sheet: CostSheet,
    startY: number,
    money: (v: number) => string,
  ): number {
    let y = startY + 4;

    if (y > 650) {
      doc.addPage();
      y = PAGE_MARGIN;
    }

    doc
      .fillColor(COLORS.dark)
      .fontSize(9)
      .font('Helvetica-Bold')
      .text('PROPOSED PAYMENT SCHEDULE', PAGE_MARGIN, y);
    y += 16;

    doc.rect(PAGE_MARGIN, y, CONTENT_WIDTH, 16).fill(COLORS.primary);
    doc
      .fillColor('#ffffff')
      .fontSize(8)
      .font('Helvetica-Bold')
      .text('#', PAGE_MARGIN + 8, y + 5, { width: 20 })
      .text('MILESTONE', PAGE_MARGIN + 32, y + 5, { width: 215 })
      .text('DUE', PAGE_MARGIN + 252, y + 5, { width: 120 })
      .text('AMOUNT', PAGE_MARGIN + 376, y + 5, {
        width: 129,
        align: 'right',
      });
    y += 16;

    for (const row of sheet.paymentSchedule) {
      if (y > 760) {
        doc.addPage();
        y = PAGE_MARGIN;
      }

      doc
        .moveTo(PAGE_MARGIN, y + 15)
        .lineTo(PAGE_MARGIN + CONTENT_WIDTH, y + 15)
        .strokeColor(COLORS.border)
        .lineWidth(0.4)
        .stroke();

      doc
        .fillColor(COLORS.dark)
        .fontSize(8)
        .font('Helvetica')
        .text(String(row.installmentNumber), PAGE_MARGIN + 8, y + 4, {
          width: 20,
        })
        .text(row.label, PAGE_MARGIN + 32, y + 4, { width: 215 })
        // Dual Gregorian/Ethiopian date, matching the rest of the product.
        .text(formatDualDate(new Date(row.dueDate)), PAGE_MARGIN + 252, y + 4, {
          width: 120,
        })
        .font('Helvetica-Bold')
        .text(money(row.amount), PAGE_MARGIN + 376, y + 4, {
          width: 129,
          align: 'right',
        });

      y += 15;
    }

    return y + 8;
  }

  private unconfirmedNotice(
    doc: PDFKit.PDFDocument,
    sheet: CostSheet,
    startY: number,
  ): number {
    let y = startY + 4;

    if (y > 700) {
      doc.addPage();
      y = PAGE_MARGIN;
    }

    const height = 34;
    doc
      .rect(PAGE_MARGIN, y, CONTENT_WIDTH, height)
      .fillAndStroke('#fff7ed', COLORS.warning);

    doc
      .fillColor(COLORS.warning)
      .fontSize(8)
      .font('Helvetica-Bold')
      .text('Rates awaiting confirmation', PAGE_MARGIN + 10, y + 6);

    doc
      .fontSize(7.5)
      .font('Helvetica')
      .text(
        `The following charges are shown at zero because their rate has not been confirmed for this city administration: ${sheet.unconfirmedCodes.join(', ')}. The total above therefore excludes them.`,
        PAGE_MARGIN + 10,
        y + 18,
        { width: CONTENT_WIDTH - 20 },
      );

    return y + height + 8;
  }

  private footer(doc: PDFKit.PDFDocument, sheet: CostSheet, startY: number) {
    let y = startY + 6;

    if (y > 740) {
      doc.addPage();
      y = PAGE_MARGIN;
    }

    doc
      .moveTo(PAGE_MARGIN, y)
      .lineTo(PAGE_MARGIN + CONTENT_WIDTH, y)
      .strokeColor(COLORS.border)
      .lineWidth(0.6)
      .stroke();

    const issued = new Date(sheet.issuedAt);

    doc
      .fillColor(COLORS.muted)
      .fontSize(7.5)
      .font('Helvetica')
      .text(
        `Issued by ${sheet.issuedByName} on ${formatDualDate(issued)}`,
        PAGE_MARGIN,
        y + 6,
        { width: 300 },
      );

    doc
      .fillColor(COLORS.faint)
      .fontSize(6.5)
      .text(
        'Figures are indicative and subject to confirmation by the finance department and to the statutory rates in force on the date of transfer. Amounts shown in ' +
          `${sheet.currency}.`,
        PAGE_MARGIN,
        y + 20,
        { width: CONTENT_WIDTH },
      );
  }
}
