/**
 * বাংলা চর্চা — Multi-Sheet Excel Export Helper (UTF-8 SpreadsheetML .xls)
 * কোনো এক্সটারনাল CDN ছাড়াই ব্রাউজার থেকেই ইউনিকোড বাংলাসহ এক্সেল ফাইল ডাউনলোড করে।
 */
window.BC_XLSX = (function () {
  function escXml(s) {
    return String(s === undefined || s === null ? '' : s)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function downloadWorkbook(filename, sheets) {
    var xml =
      '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<?mso-application progid="Excel.Sheet"?>\n' +
      '<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"\n' +
      ' xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">\n';

    sheets.forEach(function (sh) {
      var safeName = String(sh.name || 'Sheet').replace(/[\\\/\?\*\[\]:]/g, '').slice(0, 31);
      xml += '<Worksheet ss:Name="' + escXml(safeName) + '"><Table>\n';
      (sh.rows || []).forEach(function (row) {
        xml += '<Row>';
        row.forEach(function (cell) {
          var isNum = typeof cell === 'number' && !isNaN(cell);
          xml += '<Cell><Data ss:Type="' + (isNum ? 'Number' : 'String') + '">' + escXml(cell) + '</Data></Cell>';
        });
        xml += '</Row>\n';
      });
      xml += '</Table></Worksheet>\n';
    });
    xml += '</Workbook>';

    var blob = new Blob(['\ufeff' + xml], { type: 'application/vnd.ms-excel;charset=utf-8' });
    var a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = filename.endsWith('.xls') ? filename : (filename + '.xls');
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      URL.revokeObjectURL(a.href);
      a.remove();
    }, 500);
  }

  return { downloadWorkbook: downloadWorkbook };
})();
