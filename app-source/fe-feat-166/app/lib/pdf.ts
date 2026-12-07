export function printPdfBlob(blob: Blob) {
  const blobUrl = URL.createObjectURL(blob);
  const iframe = document.createElement("iframe");

  iframe.style.display = "none";
  iframe.src = blobUrl;

  document.body.appendChild(iframe);

  const cleanup = () => {
    URL.revokeObjectURL(blobUrl);
    if (document.body.contains(iframe)) {
      document.body.removeChild(iframe);
    }
  };
  iframe.onerror = () => {
    cleanup();
  };
  iframe.onload = () => {
    iframe.contentWindow?.focus();
    iframe.contentWindow?.print();

    setTimeout(cleanup, 60_000);
  };
}
