import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';
import type { Business, Customer, Invoice, InvoiceTemplateId, PaymentRecord } from '../types/models';
import { formatDateShort, formatPlainAmount } from './formatters';

function hexToRgb(hex?: string): [number, number, number] {
  const clean = (hex || '#14243A').replace('#', '');
  if (clean.length !== 6) return [20, 36, 58];
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  if ([r, g, b].some(Number.isNaN)) return [20, 36, 58];
  return [r, g, b];
}

export function downloadInvoicePdf(invoice: Invoice, business: Business): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const pageWidth = doc.internal.pageSize.getWidth();
  const template: InvoiceTemplateId = invoice.templateId || business.invoiceTemplate || 'modern';
  const [r, g, b] = hexToRgb(business.invoiceColor || '#14243A');
  const margin = 44;
  const currency = business.currency || 'INR';

  // Template header chrome
  if (template === 'corporate') {
    doc.setFillColor(r, g, b);
    doc.rect(0, 0, pageWidth, 118, 'F');
  } else if (template === 'modern') {
    doc.setFillColor(r, g, b);
    doc.rect(0, 0, pageWidth, 10, 'F');
  } else if (template === 'freelancer') {
    doc.setFillColor(18, 168, 120);
    doc.rect(0, 0, 10, doc.internal.pageSize.getHeight(), 'F');
  } else if (template === 'gst_detailed') {
    doc.setDrawColor(r, g, b);
    doc.setLineWidth(1.5);
    doc.rect(24, 24, pageWidth - 48, doc.internal.pageSize.getHeight() - 48);
  }

  const isDarkHeader = template === 'corporate';
  let topY = isDarkHeader ? 42 : 48;

  if (business.logoDataUrl && business.logoDataUrl.startsWith('data:image/')) {
    try {
      const fmt = business.logoDataUrl.includes('png') ? 'PNG' : 'JPEG';
      doc.addImage(business.logoDataUrl, fmt, margin, topY - 12, 42, 42);
    } catch {
      // Ignore invalid logo rendering
    }
  }

  const businessX = business.logoDataUrl ? margin + 54 : margin;
  doc.setTextColor(isDarkHeader ? 255 : 20, isDarkHeader ? 255 : 36, isDarkHeader ? 255 : 58);
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(template === 'minimal' ? 16 : 18);
  doc.text(business.name || 'BillMate AI Business', businessX, topY);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(isDarkHeader ? 226 : 100, isDarkHeader ? 232 : 116, isDarkHeader ? 240 : 139);
  const bizLines = [
    business.address,
    business.state,
    business.gstin ? `GSTIN: ${business.gstin}` : '',
    [business.email, business.phone].filter(Boolean).join(' · '),
  ].filter(Boolean) as string[];
  bizLines.forEach((line, idx) => {
    doc.text(line, businessX, topY + 15 + idx * 12.5);
  });

  const headingLabel =
    invoice.status === 'cancelled'
      ? 'CANCELLED'
      : template === 'freelancer'
      ? 'INVOICE'
      : 'TAX INVOICE';

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(template === 'minimal' ? 18 : 22);
  if (invoice.status === 'cancelled') doc.setTextColor(228, 88, 88);
  else if (isDarkHeader) doc.setTextColor(255, 255, 255);
  else doc.setTextColor(r, g, b);
  doc.text(headingLabel, pageWidth - margin, topY, { align: 'right' });

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(isDarkHeader ? 241 : 23, isDarkHeader ? 245 : 36, isDarkHeader ? 249 : 55);
  doc.text(`Invoice #: ${invoice.invoiceNumber}`, pageWidth - margin, topY + 18, { align: 'right' });
  doc.text(`Issued: ${formatDateShort(invoice.issueDate)}`, pageWidth - margin, topY + 32, { align: 'right' });
  doc.text(`Due: ${formatDateShort(invoice.dueDate)}`, pageWidth - margin, topY + 46, { align: 'right' });
  doc.text(`Status: ${invoice.status.replace('_', ' ').toUpperCase()}`, pageWidth - margin, topY + 60, { align: 'right' });

  const dividerY = isDarkHeader ? 136 : 146;
  if (!isDarkHeader && template !== 'minimal') {
    doc.setDrawColor(226, 232, 240);
    doc.setLineWidth(0.75);
    doc.line(margin, dividerY, pageWidth - margin, dividerY);
  }

  let billTop = dividerY + 20;
  if (invoice.status === 'cancelled' && (invoice.cancelReason || invoice.creditNoteNumber)) {
    doc.setFillColor(254, 242, 242);
    doc.rect(margin, billTop - 10, pageWidth - margin * 2, 28, 'F');
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(185, 28, 28);
    const note = [
      invoice.creditNoteNumber ? `Credit Note: ${invoice.creditNoteNumber}` : '',
      invoice.cancelReason ? `Reason: ${invoice.cancelReason}` : '',
    ]
      .filter(Boolean)
      .join('  |  ');
    doc.text(note, margin + 10, billTop + 8);
    billTop += 34;
  }

  // Bill To block
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(9);
  doc.setTextColor(113, 128, 150);
  doc.text('BILL TO', margin, billTop);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(12);
  doc.setTextColor(23, 36, 55);
  doc.text(invoice.customerName, margin, billTop + 16);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(9.5);
  doc.setTextColor(71, 85, 105);
  const custLines = [
    invoice.customerAddress,
    invoice.customerState,
    invoice.customerGstin ? `GSTIN: ${invoice.customerGstin}` : '',
    [invoice.customerEmail, invoice.customerPhone].filter(Boolean).join(' · '),
  ].filter(Boolean) as string[];
  custLines.forEach((line, idx) => {
    doc.text(line, margin, billTop + 31 + idx * 13);
  });

  const showHsn = template === 'gst_detailed' || invoice.items.some((it) => Boolean(it.hsnSac));
  const headRow = showHsn
    ? [['Description', 'HSN/SAC', 'Qty', `Price (${currency})`, 'Disc %', 'GST %', `Amount (${currency})`]]
    : [['Description', 'Qty', `Unit Price (${currency})`, 'Disc %', 'GST %', `Amount (${currency})`]];

  const bodyRows = invoice.items.map((item) => {
    const base = [
      item.description,
      String(item.quantity),
      formatPlainAmount(item.unitPricePaise),
      item.discountPercent ? `${item.discountPercent}%` : '—',
      invoice.taxMode === 'none' ? '0%' : `${item.taxRatePercent}%`,
      formatPlainAmount(item.lineTotalPaise),
    ];
    if (showHsn) base.splice(1, 0, item.hsnSac || '—');
    return base;
  });

  const tableStartY = billTop + 46 + Math.max(custLines.length, 2) * 13;
  autoTable(doc, {
    startY: tableStartY,
    margin: { left: margin, right: margin },
    head: headRow,
    body: bodyRows,
    theme: template === 'minimal' ? 'plain' : 'striped',
    headStyles: {
      fillColor: template === 'minimal' ? [241, 245, 249] : [r, g, b],
      textColor: template === 'minimal' ? [20, 36, 58] : [255, 255, 255],
      fontStyle: 'bold',
      fontSize: 8.5,
    },
    bodyStyles: {
      fontSize: 8.5,
      textColor: [23, 36, 55],
    },
    columnStyles: showHsn
      ? {
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
          6: { halign: 'right' },
        }
      : {
          1: { halign: 'right' },
          2: { halign: 'right' },
          3: { halign: 'right' },
          4: { halign: 'right' },
          5: { halign: 'right' },
        },
  });

  const finalY =
    ((doc as unknown as { lastAutoTable?: { finalY: number } }).lastAutoTable?.finalY || tableStartY + 120) + 20;
  const totalsX = pageWidth - margin - 215;

  const drawTotalRow = (label: string, val: string, y: number, bold = false) => {
    doc.setFont('helvetica', bold ? 'bold' : 'normal');
    doc.setFontSize(bold ? 11 : 9.5);
    doc.setTextColor(bold ? r : 71, bold ? g : 85, bold ? b : 105);
    doc.text(label, totalsX, y);
    doc.text(val, pageWidth - margin, y, { align: 'right' });
  };

  let curY = finalY;
  drawTotalRow('Subtotal', `${currency} ${formatPlainAmount(invoice.subtotalPaise)}`, curY);
  curY += 15;
  if (invoice.discountPaise > 0) {
    drawTotalRow('Discount', `- ${currency} ${formatPlainAmount(invoice.discountPaise)}`, curY);
    curY += 15;
  }
  if (invoice.taxMode === 'intra') {
    drawTotalRow('CGST', `${currency} ${formatPlainAmount(invoice.cgstPaise)}`, curY);
    curY += 15;
    drawTotalRow('SGST', `${currency} ${formatPlainAmount(invoice.sgstPaise)}`, curY);
    curY += 15;
  } else if (invoice.taxMode === 'inter') {
    drawTotalRow('IGST', `${currency} ${formatPlainAmount(invoice.igstPaise)}`, curY);
    curY += 15;
  }
  if ((invoice.shippingChargesPaise || 0) > 0) {
    drawTotalRow('Shipping', `${currency} ${formatPlainAmount(invoice.shippingChargesPaise || 0)}`, curY);
    curY += 15;
  }
  if ((invoice.additionalChargesPaise || 0) > 0) {
    drawTotalRow('Additional Charges', `${currency} ${formatPlainAmount(invoice.additionalChargesPaise || 0)}`, curY);
    curY += 15;
  }

  doc.setDrawColor(226, 232, 240);
  doc.line(totalsX, curY - 5, pageWidth - margin, curY - 5);
  curY += 10;
  drawTotalRow('Grand Total', `${currency} ${formatPlainAmount(invoice.grandTotalPaise)}`, curY, true);
  curY += 17;
  drawTotalRow('Amount Paid', `${currency} ${formatPlainAmount(invoice.amountPaidPaise)}`, curY);
  curY += 15;
  drawTotalRow('Balance Due', `${currency} ${formatPlainAmount(invoice.balanceDuePaise)}`, curY, true);

  let noteY = finalY;
  if (invoice.bankDetails || business.bankName || business.upiId) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(113, 128, 150);
    doc.text('PAYMENT DETAILS', margin, noteY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(51, 65, 85);
    const details =
      invoice.bankDetails ||
      [
        business.bankName ? `Bank: ${business.bankName}` : '',
        business.accountNumber ? `A/C: ${business.accountNumber}` : '',
        business.ifscCode ? `IFSC: ${business.ifscCode}` : '',
        business.upiId ? `UPI: ${business.upiId}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    const wrapped = doc.splitTextToSize(details, 255);
    doc.text(wrapped, margin, noteY + 14);
    noteY += 22 + wrapped.length * 11;
  }

  if (invoice.notes || invoice.paymentTerms) {
    doc.setFont('helvetica', 'bold');
    doc.setFontSize(9);
    doc.setTextColor(113, 128, 150);
    doc.text('NOTES & TERMS', margin, noteY);
    doc.setFont('helvetica', 'normal');
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    const text = [invoice.notes, invoice.paymentTerms].filter(Boolean).join('\n');
    const wrapped = doc.splitTextToSize(text, 255);
    doc.text(wrapped, margin, noteY + 14);
  }

  const pageHeight = doc.internal.pageSize.getHeight();
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(8.5);
  doc.setTextColor(148, 163, 184);
  doc.text(
    business.invoiceFooter || 'Generated with BillMate AI — Invoices. Payments. Business under control.',
    pageWidth / 2,
    pageHeight - 30,
    { align: 'center' }
  );

  doc.save(`${invoice.invoiceNumber.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function downloadCustomerStatementPdf(
  customer: Customer,
  business: Business,
  invoices: Invoice[],
  payments: PaymentRecord[]
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  const margin = 44;
  const pageWidth = doc.internal.pageSize.getWidth();
  const currency = business.currency || 'INR';

  doc.setFillColor(20, 36, 58);
  doc.rect(0, 0, pageWidth, 8, 'F');

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 36, 58);
  doc.text('CUSTOMER ACCOUNT STATEMENT', margin, 48);

  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(71, 85, 105);
  doc.text(`From: ${business.name}${business.gstin ? ` (${business.gstin})` : ''}`, margin, 68);
  doc.text(`Customer: ${customer.name}${customer.companyName ? ` — ${customer.companyName}` : ''}`, margin, 83);
  if (customer.gstin) doc.text(`Customer GSTIN: ${customer.gstin}`, margin, 98);

  const custInvoices = invoices
    .filter((i) => i.customerId === customer.id || i.customerName.toLowerCase() === customer.name.toLowerCase())
    .filter((i) => i.status !== 'cancelled' && i.status !== 'draft')
    .sort((a, b) => a.issueDate.localeCompare(b.issueDate));

  const custPayments = payments
    .filter((p) => p.status !== 'refunded' && p.status !== 'failed')
    .filter((p) => p.customerId === customer.id || p.customerName.toLowerCase() === customer.name.toLowerCase());

  const totalBilled = custInvoices.reduce((s, i) => s + i.grandTotalPaise, 0);
  const totalPaid = custPayments.reduce((s, p) => s + p.amountPaise, 0);
  const balanceDue = Math.max(0, totalBilled - totalPaid);

  doc.setFont('helvetica', 'bold');
  doc.setFontSize(10);
  doc.text(
    `Total Billed: ${currency} ${formatPlainAmount(totalBilled)}   |   Paid: ${currency} ${formatPlainAmount(totalPaid)}   |   Balance Due: ${currency} ${formatPlainAmount(balanceDue)}`,
    margin,
    122
  );

  const rows: Array<string[]> = [];
  for (const inv of custInvoices) {
    rows.push([
      formatDateShort(inv.issueDate),
      `Invoice ${inv.invoiceNumber}`,
      inv.status.replace('_', ' ').toUpperCase(),
      formatPlainAmount(inv.grandTotalPaise),
      '—',
    ]);
  }
  for (const pay of custPayments) {
    rows.push([
      formatDateShort(pay.paymentDate),
      `Payment (${pay.method.replace('_', ' ')}) ${pay.reference || pay.invoiceNumber}`,
      pay.status.toUpperCase(),
      '—',
      formatPlainAmount(pay.amountPaise),
    ]);
  }

  autoTable(doc, {
    startY: 140,
    margin: { left: margin, right: margin },
    head: [['Date', 'Particulars', 'Status', `Debit (${currency})`, `Credit (${currency})`]],
    body: rows,
    headStyles: { fillColor: [20, 36, 58], fontSize: 9 },
    bodyStyles: { fontSize: 8.5 },
    columnStyles: { 3: { halign: 'right' }, 4: { halign: 'right' } },
  });

  doc.save(`statement_${customer.name.replace(/[^a-zA-Z0-9_-]/g, '_')}.pdf`);
}

export function downloadReportPdf(
  title: string,
  subtitle: string,
  headers: string[],
  rows: Array<Array<string | number>>,
  filename: string
): void {
  const doc = new jsPDF({ unit: 'pt', format: 'a4' });
  doc.setFillColor(20, 36, 58);
  doc.rect(0, 0, doc.internal.pageSize.getWidth(), 8, 'F');
  doc.setFont('helvetica', 'bold');
  doc.setFontSize(18);
  doc.setTextColor(20, 36, 58);
  doc.text(title, 40, 48);
  doc.setFont('helvetica', 'normal');
  doc.setFontSize(10);
  doc.setTextColor(100, 116, 139);
  doc.text(subtitle, 40, 66);

  autoTable(doc, {
    startY: 88,
    margin: { left: 40, right: 40 },
    head: [headers],
    body: rows.map((r) => r.map(String)),
    headStyles: { fillColor: [20, 36, 58], fontSize: 9 },
    bodyStyles: { fontSize: 9 },
  });

  doc.save(filename);
}
