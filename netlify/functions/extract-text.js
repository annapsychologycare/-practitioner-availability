const pdfParse = require('pdf-parse');
const mammoth = require('mammoth');
const headers = {
  'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'Content-Type', 'Access-Control-Allow-Methods': 'POST, OPTIONS',
  'Cache-Control': 'no-store',
};
const reply = (statusCode, payload) => ({ statusCode, headers, body: JSON.stringify(payload) });

exports.handler = async (event) => {
  if (event.httpMethod === 'OPTIONS') {
    return {
      statusCode: 200,
      headers: {
        'Access-Control-Allow-Origin': '*',
        'Access-Control-Allow-Headers': 'Content-Type',
        'Access-Control-Allow-Methods': 'POST, OPTIONS',
      },
      body: '',
    };
  }

  if (event.httpMethod !== 'POST') {
    return reply(405, { error: 'Method not allowed' });
  }

  try {
    const { fileBase64, fileType } = JSON.parse(event.body || '{}');
    if (!fileBase64 || !fileType) {
      return reply(400, { error: 'Please select a PDF, DOCX or TXT document.' });
    }

    const buffer = Buffer.from(fileBase64, 'base64');
    if (buffer.length > 4 * 1024 * 1024) return reply(413, { error: 'Please use a file smaller than 4 MB, or paste the text instead.' });

    if (fileType === 'pdf') {
      const data = await pdfParse(buffer);
      if (!data.text?.trim()) return reply(422, { error: 'No readable text was found. This may be a scanned PDF; please paste its text or upload a text-based PDF or DOCX.' });
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ text: data.text }),
      };
    } else if (fileType === 'docx') {
      const result = await mammoth.extractRawText({ buffer });
      if (!result.value?.trim()) return reply(422, { error: 'No readable text was found in this document. Please paste its text instead.' });
      return {
        statusCode: 200,
        headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
        body: JSON.stringify({ text: result.value }),
      };
    } else {
      return reply(400, { error: 'Please upload a PDF, DOCX or TXT file. Older .doc files must be saved as .docx first.' });
    }
  } catch (err) {
    return {
      statusCode: 500,
      headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': '*' },
      body: JSON.stringify({ error: err.message || 'Extraction failed' }),
    };
  }
};
