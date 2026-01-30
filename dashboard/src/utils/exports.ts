import { formatDateTime, getSlaInfo, getSlaMinutes } from './formatters';

export const toCsvCell = (value: unknown) => {
  const raw = `${value ?? ''}`;
  const trimmed = raw.trimStart();
  const safeValue = /^[=+\-@]/.test(trimmed) ? `'${raw}` : raw;
  const escaped = safeValue.replace(/\"/g, '\"\"');
  return /[\",\n]/.test(escaped) ? `"${escaped}"` : escaped;
};

const htmlEscape = (value: any) => `${value ?? ''}`.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

export const exportAlertsCsv = (sortedAlerts: any[], maskValue: (v: string) => string, t: any, onAuditExport?: any) => {
  const header = ['id', 'type', 'severity', 'status', 'score', 'hostname', 'device', 'user', 'assignedTo', 'createdAt', 'slaMinutes', 'slaStatus', 'occurrenceCount', 'lastOccurrenceAt'];
  const rows = sortedAlerts.map((alert: any) => {
    const slaInfo = getSlaInfo(alert, t);
    const hostname = maskValue(alert.hostname);
    const deviceName = maskValue(alert.device?.hostname);
    const userName = maskValue(alert.device?.user);
    return [
      alert.id,
      alert.type,
      alert.severity,
      alert.status,
      alert.score ?? '',
      hostname,
      deviceName,
      userName,
      alert.assignedTo || '',
      alert.createdAt || '',
      alert.slaMinutes ?? getSlaMinutes(alert.severity),
      slaInfo.label,
      alert.occurrenceCount - 1,
      alert.lastOccurrenceAt ? formatDateTime(alert.lastOccurrenceAt) : ''
    ].map(toCsvCell).join(',');
  });

  const csv = [header.map(toCsvCell).join(','), ...rows].join('\n');
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = `secureguard-alerts-${Date.now()}.csv`;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
  if (onAuditExport) onAuditExport('alert_export_csv', `count=${sortedAlerts.length}`);
};

export const exportAlertsPdf = (sortedAlerts: any[], maskValue: (v: string) => string, t: any, onAuditExport?: any) => {
  const rows = sortedAlerts.map((alert: any) => {
    const slaInfo = getSlaInfo(alert, t);
    const hostname = maskValue(alert.hostname);
    const deviceName = maskValue(alert.device?.hostname);
    const userName = maskValue(alert.device?.user);
    const cells = [
      alert.id,
      alert.type,
      alert.severity,
      alert.status,
      alert.score ?? '',
      hostname,
      deviceName,
      userName,
      alert.assignedTo || '',
      alert.createdAt || '',
      alert.slaMinutes ?? getSlaMinutes(alert.severity),
      slaInfo.label,
      alert.occurrenceCount - 1,
      alert.lastOccurrenceAt ? formatDateTime(alert.lastOccurrenceAt) : ''
    ].map(htmlEscape).map((value) => `<td>${value}</td>`).join('');
    return `<tr>${cells}</tr>`;
  }).join('');

  const html = `<!doctype html>
<html>
  <head>
    <meta charset="utf-8" />
    <title>${t('triageTitle')}</title>
    <style>
      body { font-family: Arial, sans-serif; margin: 24px; color: #0f172a; }
      h1 { font-size: 18px; margin-bottom: 12px; }
      table { width: 100%; border-collapse: collapse; font-size: 12px; }
      th, td { border: 1px solid #e2e8f0; padding: 6px 8px; text-align: left; }
      th { background: #f1f5f9; }
    </style>
  </head>
  <body>
    <h1>${t('triageTitle')}</h1>
    <table>
      <thead>
        <tr>
          <th>ID</th>
          <th>Tipo</th>
          <th>Severidad</th>
          <th>Estado</th>
          <th>Score</th>
          <th>Host</th>
          <th>Equipo</th>
          <th>Usuario</th>
          <th>${t('assigned')}</th>
          <th>Creado</th>
          <th>SLA</th>
          <th>${t('slaLabel')}</th>
          <th>${t('occurrences')}</th>
          <th>${t('lastOccurrence')}</th>
        </tr>
      </thead>
      <tbody>
        ${rows}
      </tbody>
    </table>
  </body>
</html>`;

  const printWindow = window.open('', '_blank');
  if (!printWindow) return;
  printWindow.document.write(html);
  printWindow.document.close();
  printWindow.focus();
  printWindow.print();
  if (onAuditExport) onAuditExport('alert_export_pdf', `count=${sortedAlerts.length}`);
};
