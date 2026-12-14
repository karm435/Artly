// Builds the support address in the browser so it never appears in the page source,
// where address-harvesting crawlers look for it. Without JavaScript the spelled-out text stays.
document.querySelectorAll('a.email').forEach(link => {
  const flip = text => text.split('').reverse().join('');
  const address = `${flip(link.dataset.u)}@${flip(link.dataset.d)}`;
  link.href = `mailto:${address}`;
  link.textContent = address;
});
