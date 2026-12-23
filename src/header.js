// Top of the public pages: West Bengal emblem and IIT Kharagpur logo on the left, the institute's name,
// then a deep-blue band for the Government of West Bengal. Edit it here only.
if (!document.body.classList.contains('adm')) {
  const strip = document.createElement('div');
  strip.className = 'ident';
  strip.innerHTML = '<div class="wrap">'
    + '<img src="/assets/wb-emblem.png" alt="Emblem of the Government of West Bengal" width="50" height="78">'
    + '<img src="/assets/iitkgp-logo.png" alt="Indian Institute of Technology Kharagpur logo" width="106" height="112">'
    + '<div class="names"><b data-i18n="inst.iit">Indian Institute of Technology Kharagpur</b>'
    + '<span class="school" data-i18n="inst.school">Jyoti Chatterjee School of Digital Engineering, Applied AI and ML</span></div></div>';
  const gov = document.createElement('p');
  gov.className = 'gov';
  gov.dataset.i18n = 'inst.gov';
  gov.textContent = 'In collaboration with the Government of West Bengal';
  document.body.prepend(strip, gov);
}
