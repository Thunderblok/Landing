// Keep an address usable when the visitor has no mailto handler.
document.querySelectorAll('[data-copy-email]').forEach(button => {
  button.addEventListener('click', async () => {
    const address = button.dataset.copyEmail;
    const status = button.parentElement.querySelector('.copy-status');
    try {
      await navigator.clipboard.writeText(address);
      if (status) status.textContent = 'Copied';
    } catch {
      // The selectable address remains available on restricted browser contexts.
      if (status) status.textContent = 'Select the address to copy';
    }
  });
});
