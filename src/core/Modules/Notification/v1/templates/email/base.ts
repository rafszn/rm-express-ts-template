export function baseLayout(body: string): string {
  return `<!doctype html>
<html>
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Platform</title>
  </head>
  <body style="margin:0;padding:24px;background:#f5f5f5;font-family:Arial,sans-serif;color:#111">
    <main style="max-width:600px;margin:0 auto;background:#fff;border-radius:8px;padding:32px">
      ${body}
      <p style="color:#888;font-size:12px">Best regards,<br /><strong>Platform Team</strong></p>
    </main>
  </body>
</html>`;
}

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => {
    switch (character) {
      case "&":
        return "&amp;";
      case "<":
        return "&lt;";
      case ">":
        return "&gt;";
      case '"':
        return "&quot;";
      case "'":
        return "&#39;";
      default:
        return character;
    }
  });
}
