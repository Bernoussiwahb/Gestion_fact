// ============================================
// src/services/exportService.js
// Exports bureautiques sans dependance externe.
// ============================================

const escapeHtml = (value) =>
  String(value ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');

const formatDate = (value) => {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('fr-FR');
};

const downloadBlob = (content, filename, type) => {
  const blob = new Blob([content], { type });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
};

export const exportFacturesExcel = (factures = [], clients = [], devise = 'MAD') => {
  const clientById = new Map(clients.map((client) => [client.id, client]));
  const rows = factures.map((facture) => {
    const client = clientById.get(facture.client_id) || {};
    return [
      facture.numero,
      facture.client_nom || client.nom,
      client.email,
      formatDate(facture.date_creation),
      formatDate(facture.date_depot),
      formatDate(facture.date_encaissement),
      facture.type_virement,
      facture.statut,
      facture.total_ht,
      facture.montant_tva,
      facture.total_ttc,
      devise,
    ];
  });

  const headers = [
    'Numero',
    'Client',
    'Email',
    'Date creation',
    'Date depot',
    'Date encaissement',
    'Type virement',
    'Statut',
    'Total HT',
    'TVA',
    'Total TTC',
    'Devise',
  ];

  const tableRows = [headers, ...rows]
    .map((row) => `<tr>${row.map((cell) => `<td>${escapeHtml(cell)}</td>`).join('')}</tr>`)
    .join('');

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <style>
      table { border-collapse: collapse; font-family: Arial, sans-serif; font-size: 12px; }
      td { border: 1px solid #999; padding: 6px 8px; }
      tr:first-child td { font-weight: bold; background: #e8eef8; }
    </style>
  </head>
  <body>
    <table>${tableRows}</table>
  </body>
</html>`;

  const stamp = new Date().toISOString().slice(0, 10);
  downloadBlob(html, `factures_${stamp}.xls`, 'application/vnd.ms-excel;charset=utf-8');
};

export default {
  exportFacturesExcel,
};
